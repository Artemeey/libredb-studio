// src/sql/migration-ddl.ts
/**
* The vocabulary of Studio's shared migration DDL functions, `SHARED_MIGRATION_DDL_FUNCTIONS`, the values Studio
* fills into a declined change's line, `MIGRATION_DECLINE_FILLS`, and those it
* fills into the line of a dropped default a column restatement cannot remove, `MIGRATION_REMOVAL_FILLS`. The
* functions themselves are Studio's: the schema diff writes a migration from the engine's catalog entry, so the SDK
* carries only their names. At the slots of `PACKAGE_MIGRATION_DDL_SLOTS` a package's engine may name a function of its
* own instead, which Studio calls on its server through the package's function table, handed the parts
* `MigrationColumn` and `MigrationIndex` state; the migration of such an engine is written by Studio's server.
* The module imports nothing.
*/
/**
* The vocabulary of Studio's shared migration DDL functions: for each function slot of an engine declaration's
* `migrationDdl`, the names of the functions Studio holds for every engine alike, which a declaration names at that slot
* and Studio binds with no engine. A package's engine names only these, or states a declined change, but at the slots
* of `PACKAGE_MIGRATION_DDL_SLOTS`, where it may also name a function of its own; the validator refuses any other name
* by its slot.
*
* Each slot is keyed by its own name, a slot under `createTable` by `createTable` and its member's name in camel case
* (`createTablePrimaryKey`, `createTableForeignKey`, `createTableRefusal`). A slot Studio holds no shared function for
* lists none, so the vocabulary is total over the slots. Every name the migration writes is quoted by the engine's
* declared `sqlWriting.quoteIdentifier` before a function reads it. What each name writes:
*
* - `createTablePrimaryKeyStandard`: the line `,  PRIMARY KEY (<columns>)` inside the column list.
* - `createTableForeignKeyStandard`: the `addForeignKeyStandard` statement after the CREATE TABLE;
*   `createTableForeignKeyInside`: the line `,  FOREIGN KEY (<column>) REFERENCES <references>` inside the column list,
*   for an engine that declares a foreign key only in CREATE TABLE.
* - `columnDefStandard`: `<column> <type>`, then ` NOT NULL` for a column that takes no null and ` DEFAULT <value>`
*   for one with a default.
* - `createIndexStandard`: `CREATE [UNIQUE ]INDEX <name> ON <table> (<columns>);`;
*   `dropIndexStandard`: `DROP INDEX IF EXISTS <qualified name>;`; `dropIndexBare`: `DROP INDEX <qualified name>;`,
*   for an engine whose grammar takes no IF EXISTS there.
* - `addForeignKeyStandard`: `ALTER TABLE <table> ADD CONSTRAINT <constraint> FOREIGN KEY (<column>) REFERENCES
*   <references>;`; `dropForeignKeyStandard`: `ALTER TABLE <table> DROP CONSTRAINT IF EXISTS <constraint>;`;
*   `dropForeignKeyBare`: `ALTER TABLE <table> DROP CONSTRAINT <constraint>;`.
* - `addColumnStandard`: `ALTER TABLE <table> ADD COLUMN <definition>;`;
*   `dropColumnStandard`: `ALTER TABLE <table> DROP COLUMN <column>;`.
* - `modifyColumnStandard`: one `ALTER TABLE <table> ALTER COLUMN <column> ...;` per facet that changed, its type
*   (`TYPE`), its nullability (`SET` or `DROP NOT NULL`) and its default (`SET DEFAULT` or `DROP DEFAULT`).
* - `dropTableStandard`: `DROP TABLE IF EXISTS <table>;`; `dropTableBare`: `DROP TABLE <table>;`.
*
* A frozen record of frozen lists, so no importer changes it for another and `includes` never answers an inherited
* member such as `toString`.
*/
const SHARED_MIGRATION_DDL_FUNCTIONS = Object.freeze({
	createTablePrimaryKey: Object.freeze(["createTablePrimaryKeyStandard"]),
	createTableForeignKey: Object.freeze(["createTableForeignKeyInside", "createTableForeignKeyStandard"]),
	createTableRefusal: Object.freeze([]),
	columnDef: Object.freeze(["columnDefStandard"]),
	createIndex: Object.freeze(["createIndexStandard"]),
	dropIndex: Object.freeze(["dropIndexStandard", "dropIndexBare"]),
	addForeignKey: Object.freeze(["addForeignKeyStandard"]),
	dropForeignKey: Object.freeze(["dropForeignKeyStandard", "dropForeignKeyBare"]),
	addColumn: Object.freeze(["addColumnStandard"]),
	dropColumn: Object.freeze(["dropColumnStandard"]),
	modifyColumn: Object.freeze(["modifyColumnStandard"]),
	dropTable: Object.freeze(["dropTableStandard", "dropTableBare"])
});
/**
* The migration DDL slots at which a package's engine may name a function of its own besides a shared one or a
* declined change: a column's definition, an index's and a foreign key's drop, and a column added, dropped or changed.
* Studio calls such a function on its server only, through the package's function table (its slots under
* `/migrationDdl` in the SDK's `FUNCTION_TABLE_SLOTS`), since the browser never runs package code, so the migration of
* such an engine is written by Studio's server. A name at one of these slots that is a shared name at it binds the
* shared function; any other name is the package's own, which its function table exports, and may not equal a shared
* name of another slot. Each function is handed what Studio's own function at the slot is handed, every name already
* quoted by the engine's `sqlWriting.quoteIdentifier`:
*
* - `columnDef(column, quotedName)`: the column's definition, `<name> <type> ...`, from a `MigrationColumn` and its
*   quoted name.
* - `dropIndex(index, table)`: the index's drop statement, from a `MigrationIndex` and the quoted table.
* - `dropForeignKey(constraint, table)`: the foreign key's drop statement, from its quoted constraint and table.
* - `addColumn(definition, table)`: the statement adding the column `definition`, the engine's `columnDef` answer.
* - `dropColumn(column, quotedName, table)`: the column's drop statement.
* - `modifyColumn(column, quotedName, table)`: the statements changing the column, a list of one or more.
*
* Frozen.
*/
const PACKAGE_MIGRATION_DDL_SLOTS = Object.freeze([
	"columnDef",
	"dropIndex",
	"dropForeignKey",
	"addColumn",
	"dropColumn",
	"modifyColumn"
]);
/**
* The values Studio fills into a declined change's line, by the slot the change stands at: every slot of `migrationDdl`
* but `columnDef`, which writes a fragment of the column list and never a line of its own. A line holds a brace only in
* a fill, `{name}`, and names only its slot's fills; Studio replaces each fill in one pass, each value with every line
* break made a space, so the line stays one line whatever a name the schema read holds.
*
* - `createTableRefusal`: `table`, the refused table as the migration quotes it.
* - `addForeignKey`: `column`, the foreign key's column as the migration quotes it.
* - `dropColumn`, `dropConstrainedColumn` and `modifyColumn`: `name`, the column's name as the schema read it, unquoted.
* - Every other slot: none.
*
* Frozen whole, each list included.
*/
const MIGRATION_DECLINE_FILLS = Object.freeze({
	createTablePrimaryKey: Object.freeze([]),
	createTableForeignKey: Object.freeze([]),
	createTableRefusal: Object.freeze(["table"]),
	createIndex: Object.freeze([]),
	dropIndex: Object.freeze([]),
	addForeignKey: Object.freeze(["column"]),
	dropForeignKey: Object.freeze([]),
	addColumn: Object.freeze([]),
	dropColumn: Object.freeze(["name"]),
	dropConstrainedColumn: Object.freeze(["name"]),
	modifyColumn: Object.freeze(["name"]),
	dropTable: Object.freeze([])
});
/**
* The values Studio fills into the line a column restatement writes for a dropped default whose kind it does not remove
* (`modifyColumn.restate.removeDroppedDefault.otherKind`), each with every line break made a space:
*
* - `kind`: the dropped default's kind, an own-clause kind its text starts with, or `DEFAULT`.
* - `name`: the column's name as the schema read it, unquoted.
*
* Frozen.
*/
const MIGRATION_REMOVAL_FILLS = Object.freeze(["kind", "name"]);

// src/sql/sql-writing.ts
/**
* Studio's shared SQL writing functions: their vocabulary, `SHARED_SQL_WRITING_FUNCTIONS`, and below it one function
* under each name the vocabulary lists, with `binaryText`, the byte text the binary literal forms cut their hex from.
* Studio's SQL writing function table binds each by its name for every engine whose declaration names it, and a
* provider package imports the same functions from `@libredb/provider-sdk/sql`, so the two write one text for one SDK
* version: a package bundles its own copy of the SDK.
* The module imports nothing.
*/
/**
* The vocabulary of Studio's shared SQL writing functions: for each function
* slot of an engine declaration's `sqlWriting`, the names of the functions Studio holds for every engine alike, which
* a declaration names at that slot and Studio binds with no engine. A package's engine names only these, but at the
* slots of `PACKAGE_SQL_WRITING_SLOTS`, where it may also name a function of its own; admission refuses any other name
* by its slot.
*
* Each slot is keyed by the slot's own name, a slot under `inlineEdit` or `export` by its member's name and
* `export.createTableKey.clause` as `createTableKeyClause`. A slot Studio holds no shared function for lists none, so
* the vocabulary is total over the slots. What each name writes:
*
* - `escapeLiteral`: `literalStandard`, the text in single quotes, a quote doubled and a backslash ordinary;
*   `literalUnicode`, the same with an `N` prefix; `literalDoubleAndBackslash`, a quote doubled and a backslash
*   doubled; `literalBackslash`, a quote and a backslash each escaped with a backslash.
* - `unescapeLiteral`: `unquoteStandard`, `unquoteUnicode`, `unquoteDoubleAndBackslash` and `unquoteBackslash`, each
*   reading back the literal its `escapeLiteral` counterpart writes, or none where the text is not exactly one literal.
* - `quoteIdentifier`: `identifierDoubleQuoted`, the SQL standard's double quotes, a quote doubled;
*   `identifierBacktickDoubled`, backticks, a backtick doubled; `identifierBacktickBackslash`, backticks, a backtick
*   and a backslash each escaped with a backslash; `identifierBracket`, square brackets, a closing bracket doubled.
* - `placeholder`: `placeholderDollar` (`$1`), `placeholderQuestion` (`?`), `placeholderColon` (`:1`) and
*   `placeholderAtP` (`@p1`).
* - `binaryLiteral`: `binaryStandardHex` (`X'0102'`), `binaryZeroX` (`0x0102`), `binaryBinaryHex` (`BX'0102'`),
*   `binaryPgBytea` (`'\x0102'::bytea`), `binaryHexToRaw` (`HEXTORAW('0102')`), `binaryUnhex` (`unhex('0102')`) and
*   `binaryTextBackslash`, the `\x0102` text as a literal quoted as `literalBackslash` quotes it.
*
* A frozen record of frozen lists, so no importer changes it for another and `includes` never answers an inherited
* member such as `toString`.
*/
const SHARED_SQL_WRITING_FUNCTIONS = Object.freeze({
	escapeLiteral: Object.freeze([
		"literalBackslash",
		"literalDoubleAndBackslash",
		"literalStandard",
		"literalUnicode"
	]),
	unescapeLiteral: Object.freeze([
		"unquoteBackslash",
		"unquoteDoubleAndBackslash",
		"unquoteStandard",
		"unquoteUnicode"
	]),
	quoteIdentifier: Object.freeze([
		"identifierBacktickBackslash",
		"identifierBacktickDoubled",
		"identifierBracket",
		"identifierDoubleQuoted"
	]),
	placeholder: Object.freeze([
		"placeholderAtP",
		"placeholderColon",
		"placeholderDollar",
		"placeholderQuestion"
	]),
	boundEdit: Object.freeze([]),
	binaryLiteral: Object.freeze([
		"binaryBinaryHex",
		"binaryHexToRaw",
		"binaryPgBytea",
		"binaryStandardHex",
		"binaryTextBackslash",
		"binaryUnhex",
		"binaryZeroX"
	]),
	declareFromSample: Object.freeze([]),
	typedLiteral: Object.freeze([]),
	createTableKeyClause: Object.freeze([])
});
/**
* The SQL writing slots at which a package's engine may name a function of its own besides a shared one: the typed
* literal and the type read from a sample of the result export's SQL forms, the bound edit of the inline edit, and the
* key clause of the result export's CREATE TABLE (`export.createTableKey.clause`).
* Studio calls such a function on its server only, through the package's function table (its slots under
* `/sqlWriting` in the SDK's `FUNCTION_TABLE_SLOTS`), since the browser never runs package code: the result export's
* SQL forms and the inline edit's bound values of such an engine are written by Studio's server. A name at one of these
* slots that is a shared name at it binds the shared function; any other name is the package's own, which its function
* table exports, and may not equal a shared name of another slot. Frozen.
*/
const PACKAGE_SQL_WRITING_SLOTS = Object.freeze([
	"typedLiteral",
	"declareFromSample",
	"boundEdit",
	"createTableKeyClause"
]);
const literalStandard = (text) => `'${text.replace(/'/g, "''")}'`;
const literalUnicode = (text) => `N${literalStandard(text)}`;
const literalDoubleAndBackslash = (text) => `'${text.replace(/\\/g, "\\\\").replace(/'/g, "''")}'`;
const literalBackslash = (text) => `'${text.replace(/\\/g, "\\\\").replace(/'/g, "\\'")}'`;
/**
* What a backslash escape decodes to in the dialects that have them.
*
* `\%` and `\_` are the documented exceptions: the engine keeps BOTH characters, because the
* pair exists for `LIKE` and not for the string. Anything not named here decodes to the
* escaped character itself.
*/
const BACKSLASH_ESCAPES = {
	"0": "\0",
	b: "\b",
	n: "\n",
	r: "\r",
	t: "	",
	Z: "",
	"\\": "\\",
	"'": "'",
	"\"": "\"",
	"%": "\\%",
	_: "\\_"
};
/**
* The value inside a single-quoted literal, or `undefined` when `literal` is not exactly one.
*
* The `undefined` answer is half the contract, not an error path. A catalog that reports a
* default as the expression AS WRITTEN hands its reader string literals and bare
* expressions through the same column, so "is this one literal" is the question the caller
* needs answered, and the answer has to come from the grammar. A literal that CLOSES before
* the end of the text is not one literal: `'a' = 'b'` is an expression, and stripping its
* outer quotes would produce `a' = 'b`, a value nobody wrote.
*
* One left-to-right scan rather than a chain of replaces. The writers have to order their
* two escapes, for the reason written above them; a scanner has no second pass to order.
*/
function readQuoted(literal, grammar) {
	const body = grammar.nPrefix && literal.startsWith("N") ? literal.slice(1) : literal;
	if (body.length < 2 || !body.startsWith("'")) return void 0;
	let value = "";
	let at = 1;
	while (at < body.length) {
		const char = body[at];
		if (char === "'") {
			if (grammar.doubles && body[at + 1] === "'") {
				value += "'";
				at += 2;
				continue;
			}
			return at === body.length - 1 ? value : void 0;
		}
		if (grammar.backslashes && char === "\\" && at + 1 < body.length) {
			const escaped = body[at + 1];
			value += BACKSLASH_ESCAPES[escaped] ?? escaped;
			at += 2;
			continue;
		}
		value += char;
		at += 1;
	}
}
const unquoteStandard = (literal) => readQuoted(literal, {
	nPrefix: false,
	doubles: true,
	backslashes: false
});
const unquoteUnicode = (literal) => readQuoted(literal, {
	nPrefix: true,
	doubles: true,
	backslashes: false
});
const unquoteDoubleAndBackslash = (literal) => readQuoted(literal, {
	nPrefix: false,
	doubles: true,
	backslashes: true
});
const unquoteBackslash = (literal) => readQuoted(literal, {
	nPrefix: false,
	doubles: false,
	backslashes: true
});
const identifierDoubleQuoted = (name) => `"${name.replace(/"/g, "\"\"")}"`;
const identifierBacktickDoubled = (name) => `\`${name.replace(/`/g, "``")}\``;
const identifierBacktickBackslash = (name) => `\`${name.replace(/\\/g, "\\\\").replace(/`/g, "\\`")}\``;
const identifierBracket = (name) => `[${name.replace(/]/g, "]]")}]`;
const placeholderDollar = (position) => `$${position}`;
const placeholderQuestion = () => "?";
const placeholderColon = (position) => `:${position}`;
const placeholderAtP = (position) => `@p${position}`;
/**
* Every byte of `bytes` as hex. What the detail sheet and the exported file write.
*
* The text is lowercase hex behind `\x`: the escape form a `bytea` column's own
* output uses, so it is recognisable on sight and can be pasted back into a
* statement. Base64 is shorter and neither.
*/
function binaryText(bytes) {
	let hex = "";
	for (const byte of bytes) hex += byte.toString(16).padStart(2, "0");
	return `\\x${hex}`;
}
/** The hex digits of `bytes`, without the `\x` prefix. */
function hexDigits(bytes) {
	return binaryText(bytes).slice(2);
}
/** `X'0102'`, the SQL standard's binary string literal. */
const binaryStandardHex = (bytes) => `X'${hexDigits(bytes)}'`;
/** `0x0102`, for the dialects that reject `X'...'`. */
const binaryZeroX = (bytes) => `0x${hexDigits(bytes)}`;
/**
* `BX'0102'`, the binary string literal of a dialect that parses `X'...'` too, but as a
* CHARACTER string (FOR BIT DATA), which a `BLOB` or a `VARBINARY` column refuses.
*/
const binaryBinaryHex = (bytes) => `BX'${hexDigits(bytes)}'`;
/**
* `'\x0102'::bytea`, for a dialect whose `X'...'` is a BIT STRING, not bytea, with no cast
* between the two (measured; the engine's package states the readings). The hex-input form
* is what remains, and it is written as a PLAIN literal rather than `E'\\x...'` because it
* survives the setting that decides whether a backslash escapes in an ordinary literal, in
* both of its positions.
*/
const binaryPgBytea = (bytes) => `'${binaryText(bytes)}'::bytea`;
/**
* `HEXTORAW('0102')`, for a dialect that parses neither of the two literal forms (measured;
* the engine's package states the refusal), so the conversion function is the literal.
* `HEXTORAW('')` is NULL, which is also what that engine stores for a zero-length RAW, so the
* empty case needs no special spelling.
*/
const binaryHexToRaw = (bytes) => `HEXTORAW('${hexDigits(bytes)}')`;
/** `unhex('0102')`, for the same reason as `binaryHexToRaw`, for a dialect whose byte container is a string type. */
const binaryUnhex = (bytes) => `unhex('${hexDigits(bytes)}')`;
/**
* The `\x...` text quoted as a string, for a dialect with no binary value at all. SQL++ is
* JSON, and JSON has no byte type; the least-wrong option is the same `\x...` text every
* other surface shows, so a reader can at least decode it by hand. Quoted with
* `literalBackslash`, the escape both engines on this form use.
*/
const binaryTextBackslash = (bytes) => literalBackslash(binaryText(bytes));

export { MIGRATION_DECLINE_FILLS, MIGRATION_REMOVAL_FILLS, PACKAGE_MIGRATION_DDL_SLOTS, PACKAGE_SQL_WRITING_SLOTS, SHARED_MIGRATION_DDL_FUNCTIONS, SHARED_SQL_WRITING_FUNCTIONS, binaryBinaryHex, binaryHexToRaw, binaryPgBytea, binaryStandardHex, binaryText, binaryTextBackslash, binaryUnhex, binaryZeroX, identifierBacktickBackslash, identifierBacktickDoubled, identifierBracket, identifierDoubleQuoted, literalBackslash, literalDoubleAndBackslash, literalStandard, literalUnicode, placeholderAtP, placeholderColon, placeholderDollar, placeholderQuestion, unquoteBackslash, unquoteDoubleAndBackslash, unquoteStandard, unquoteUnicode };