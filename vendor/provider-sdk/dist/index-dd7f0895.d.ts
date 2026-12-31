import { ConfirmCodeForm, SqlGrammar } from "./grammar-8a42cebe.js";
import { GrammarFacts } from "./manifest-types.generated-3e8c6b11.js";
/**
 * The canonical text of a JSON value: the value as JSON with no white space, every object's members in ascending
 * code-unit order and every list in its own order, so two declarations stating the same facts in another member order
 * have one text and any changed fact another. The grammar compiler (./grammar-facts.ts) compares a declared fact with
 * the reading its absence has by it, and the SDK's digest module (../manifest/digests.ts) hashes it for the grant
 * register's SQL grammar and statement language data digests.
 *
 * Pure: it imports nothing, so a module the browser loads may read it; the digests, which hash with node:crypto, are
 * server-only (Studio's tests/unit/db/grammar-digest-boundary.test.ts).
 */
/**
 * The canonical text of `value`, a `subject` such as a grammar, which the refusal names.
 *
 * @throws {Error} Naming the subject and the type, for a value that is no JSON value: `undefined`, a function, a
 * symbol, a bigint or a number that is not finite, anywhere in the value.
 */
export declare function canonicalJsonText(value: unknown, subject: string): string;
/**
 * The type each column of a result was DECLARED with, in the spelling the engine's own catalog uses, keyed by column
 * name. A provider package answers one column's declared type as `Column.type` of `@libredb/provider-sdk/calls`;
 * `DeclaredColumnTypes` is the same types for a whole result.
 *
 * Reading a driver's answer into a declared type is the provider's own: a type OID or a protocol type code is one
 * engine's wire, so its table stays with that engine. This module holds only the engine-neutral collector the readers
 * share. No value is touched here: a `numeric` stays the string the driver returned, and this only adds the
 * declaration.
 */
/**
 * A result's declared column types, keyed by column name, in the spelling the engine's own
 * catalog uses. `columnTypes` is absent, never empty, when no column declared a type.
 */
export interface DeclaredColumnTypes {
  columnTypes?: Record<string, string>;
}
/**
 * Collects the declared types of one result, dropping the columns that declared none.
 *
 * Returns a spreadable object rather than a map, because the convention is to omit
 * `columnTypes` ENTIRELY when it would be empty, so a consumer can decide from the
 * field's presence alone. A provider maps its driver's answer to pairs of a column name
 * and its declared type, and spreads what this returns into its result.
 *
 * `Object.fromEntries` rather than assignment into a literal: a column name is
 * arbitrary SQL output, and `columnTypes["__proto__"] = t` on an object literal
 * REPLACES the prototype instead of adding a property (measured in bun 1.3.14), which
 * would leave the key absent for every consumer that asks with `Object.hasOwn`.
 */
export declare function declaredColumnTypes(pairs: Iterable<readonly [string, string | undefined]>): DeclaredColumnTypes;
/** A word (identifier or keyword) and where it ends. */
export interface SqlWord {
  /**
   * The word, upper-cased so callers can compare without re-normalising. The
   * input's own spelling stays reachable by slicing up to `end`.
   */
  text: string;
  /** Index one past its last character. */
  end: number;
}
/**
 * The word at `index`, or `null` when one does not start there.
 *
 * A word runs over the shared identifier alphabet, plus `$` after the first
 * character: one dialect allows it anywhere inside an identifier and another after
 * the first character. It stays out of the START position so a dollar-quoted string
 * is still read as the literal it is.
 */
export declare function readSqlWord(sql: string, index: number): SqlWord | null;
/** Where a word the statement's code contains begins and ends. */
export interface CodeWord {
  start: number;
  end: number;
}
/**
 * Where `word` appears in this statement's CODE at or after `from`, or `null`.
 *
 * Whole words only - `UPDATED` and `xUPDATE` are not `UPDATE` - and `word` may be
 * written in any case.
 *
 * An undeterminable literal or comment (`spans.ts` reports one as reaching the end
 * of the input) therefore hides whatever follows it, which for a caller asking "does
 * this statement write?" is the unhelpful direction. It is left where `spans.ts`
 * decided it: the two dialect readings of `'\'` put the end of the string in
 * different places, the text is a syntax error under one of them, and guessing here
 * would answer for words inside a literal under the other. Pinned by a test in
 * `sdk/tests/sql/words.test.ts`.
 *
 * So a caller that must not be silent about such text asks about it separately
 * rather than reading this reader's `null` as "the word is not there": the
 * confirmation gate calls `hasUnterminatedSpan` and prompts on it (#297). This
 * reader's answer stays what it is - where the word was FOUND - because the readers
 * that walk a statement to rewrite it need exactly that.
 *
 * WHICH runs are not code is the dialect's answer for one character: a write
 * written after a `#` is commented out under `hash: "comment"` and the statement's
 * own code in a dialect that reads `#` as code, and the safety predicate above this
 * reader has to prompt in the second case and not the first (#292). Omitting `grammar` keeps the reading a
 * dialect-less call always had.
 */
export declare function findCodeWord(sql: string, word: string, from?: number, grammar?: SqlGrammar): CodeWord | null;
/** What `indexCodeWords` collects in its one walk. Every word and prefix is upper-cased, as `readSqlWord` reports one. */
export interface CodeWordQuery {
  /** The words whose every code occurrence the index lists. */
  readonly words: ReadonlySet<string>;
  /** The prefixes the index tells whether some code word starts with. */
  readonly prefixes: readonly string[];
  /** Whether the index lists the closed quoted identifiers too, for a reader of quoted names called as functions. */
  readonly quotedIdentifiers: boolean;
}
/** The answers of one walk to a `CodeWordQuery`. Asking it about anything the query did not name throws. */
export interface CodeWordIndex {
  /**
   * Where `word` appears in the code at or after `from`, or `null`: what `findCodeWord(sql, word, from, grammar)`
   * answers, for a `from` that is 0 or the end of a code word this index found. Those are positions the walk stands on;
   * from any other one `findCodeWord` walks differently, so a caller holding such a position asks `findCodeWord`.
   */
  find(word: string, from?: number): CodeWord | null;
  /** Every code occurrence of `word`, in text order. */
  occurrences(word: string): readonly CodeWord[];
  /** Whether some code word starts with `prefix`. */
  startsWith(prefix: string): boolean;
  /** Every closed quoted identifier the walk crossed, its quotes included, in text order. */
  quotedIdentifiers(): readonly CodeWord[];
}
/**
 * The code words of `sql` that `query` names, read in one walk, for a reader with many questions about one text.
 *
 * The walk is `findCodeWord`'s from the start of the text, so the occurrences of a word are, in order, exactly what
 * `findCodeWord` finds for it from 0 and then from the end of each occurrence, and the quoted identifiers are the ones a
 * reader walking the same way crosses. A reader that asked `findCodeWord` once per word walked the text once per word:
 * the confirmation gate asks about some sixty words of one text in one dialect, and a 1,000,000-unit text cost it more
 * than a second.
 */
export declare function indexCodeWords(sql: string, query: CodeWordQuery, grammar?: SqlGrammar): CodeWordIndex;
/**
 * Keyword sequences as one tree of their words, each upper-cased as `readSqlWord` reports a word. A sequence ends at a
 * node that `ends`, or, for a form of `confirmFormsWhen`, at a node whose `whens` hold the code word that has to follow
 * it for the form to ask.
 */
export interface FormTree {
  readonly ends: boolean;
  readonly whens: readonly string[];
  readonly next: ReadonlyMap<string, FormTree>;
}
/** A `confirmCodeForms` entry that is neither a word sequence nor a quoted name called as a function. */
type CodeForm = Exclude<ConfirmCodeForm, readonly string[] | {
  readonly quotedCall: string;
}>;
/**
 * A grammar's forms, compiled: its word sequences as trees, the names of its quoted calls lower-cased as one set, its
 * other code forms with each word upper-cased as it is compared, and the query that finds them all.
 */
export interface ConfirmForms {
  /** `confirmForms` and `confirmFormsWhen`, the forms that ask where they operate a statement, as one tree. */
  readonly operating: FormTree;
  /** `confirmExemptForms`, as one tree. */
  readonly exempt: FormTree;
  /** The word sequences of `confirmCodeForms`, as one tree. */
  readonly codeSequences: FormTree;
  readonly quotedCalls: ReadonlySet<string>;
  readonly codeForms: readonly CodeForm[];
  /** The code words, prefixes and quoted names every form of the grammar is found by, for `indexCodeWords`. */
  readonly query: CodeWordQuery;
}
/** `grammar`'s forms compiled into one record, built anew at each call: every list in it is its own. */
export declare function compileConfirmForms(grammar: SqlGrammar): ConfirmForms;
/**
 * Whether a form of `tree` operates at the code word `first` that ends at `end`: its other words follow, and a
 * `confirmFormsWhen` form's `when` word is in the code after `end`. That word is looked for with `findCodeWord`, from
 * `end` itself, which can be a position the walk of `indexCodeWords` does not stand on: the end of a keyword read past
 * a `#` comment the dialect does not have.
 */
export declare function formOperates(tree: FormTree, first: string, text: string, end: number, grammar: SqlGrammar): boolean;
/**
 * Whether a form of `tree` appears anywhere in the code of `text`, read from `code`, which has to know every first word
 * of `tree` and every `when` word: the form's other words follow a code occurrence of its first word, and a
 * `confirmFormsWhen` form's `when` word is in the code after that occurrence.
 *
 * Only a `confirmFormsWhen` form's first occurrence is asked about its `when` word: every later occurrence ends further
 * along the same walk, so a `when` word missing after the first is missing after them too.
 */
export declare function formInCode(tree: FormTree, text: string, grammar: SqlGrammar, code: CodeWordIndex): boolean;
/**
 * Whether any of `grammar`'s `confirmCodeForms` appears in the code of `text`; a grammar without them has none. `forms`
 * is `grammar`'s compiled forms and `code` the text's code words as `indexCodeWords` read them for a query that holds
 * `forms.query`, which a caller that already holds them passes rather than have them built again.
 */
export declare function hasConfirmCodeForm(text: string, grammar: SqlGrammar, forms?: ConfirmForms, code?: CodeWordIndex): boolean;
/**
 * The grammar `facts` declare, in their member order: each fact at the reading its absence has left out, the script
 * and the clauses read by `scriptOf` and `clausesOf`, completion words with both lists (`completionWordsOf`), and every
 * other fact as declared; a fact the declaration leaves out is left out. The grammar is frozen through every list and
 * record it holds, each a fresh copy (`frozenFact`), so it shares nothing writable with `facts`. The facts are `GrammarFacts`, one
 * member per member of `SqlGrammar`, so the record built here is a `SqlGrammar`.
 *
 * @throws {SyntaxError} From the `RegExp` constructor, for a trailing limit clause whose source and flags do not
 * compile; the manifest validator refuses such a clause before a package's facts reach here.
 */
export declare function grammarFromFacts(facts: GrammarFacts): SqlGrammar;
/** Where a statement's leading keyword is, and what it is. */
export interface LeadingKeyword {
  /**
   * The keyword, upper-cased so callers can compare without re-normalising.
   * The input's own spelling stays reachable by slicing with the offsets below.
   */
  keyword: string;
  /** Index of the keyword's first character in the input. */
  start: number;
  /** Index one past its last character, so `sql.slice(start, end)` is the keyword as written. */
  end: number;
}
/**
 * The keyword this statement leads with, or `null` when it leads with none -
 * empty, whitespace only, comments only, an unterminated comment, or anything
 * that does not open with a word (a parenthesised SELECT, a bare expression, a
 * literal).
 *
 * A comment is not a statement, so a comment on its own answers `null` rather
 * than reaching past itself for a keyword that is not there.
 *
 * `grammar` is the dialect's reading of the characters the engines disagree about;
 * omitting it means no dialect was named and applies the compatibility default.
 * It matters here because where a comment ENDS is one of those disagreements: a
 * dialect that nests block comments keeps reading past the `*\/` a flat reading
 * stops at, so the word a flat reading reports can be one the operator commented
 * out - and this reader is what the confirmation gate and the query limiter type a
 * statement by (#300).
 *
 * The trivia scan is `readSqlSpan`'s, so this reader and the ones that walk the
 * rest of the statement cannot disagree about a comment. It used to be a regex
 * whose own trivia grammar was hard-coded, and the SHAPE of that pattern was
 * load-bearing: each of its three alternatives sat inside a `*` quantifier, so any
 * way of matching the same text twice was a way for a NON-matching input to
 * backtrack. All three were measured on its predecessors in
 * the query prefix reader (`./select-prefix.ts`), with a tail that never reaches a keyword:
 *
 * - No leading `\s*` beside a `\s` alternative - two ways to match one run of
 *   spaces. Quadratic: 958ms on 20k leading spaces.
 * - Both line-comment forms anchored to a newline OR end-of-input. Without that
 *   tail `[^\n]*` could give characters back and let a later iteration match `--`
 *   again, so a run of bare dashes partitioned exponentially: 634ms on a
 *   FORTY-NINE character input, found by CodeQL (`js/redos`) after the other two
 *   were fixed.
 * - A TEMPERED block-comment body (`[^*]|\*(?!\/)`) rather than a lazy
 *   `[\s\S]*?\*\/`, which inside a `*` quantifier could run past the first `*\/`
 *   and swallow several comments: 852ms on a 4 KB run of `/**\/`.
 *
 * None of that risk transfers to a scanner: it advances one span or one character
 * at a time and cannot backtrack at all. The reasoning is kept because it is why
 * the replacement may not be a regex again, and `leading-keyword.test.ts` keeps
 * its bounded-time guard on both readings - the flat one and the nesting one,
 * whose depth count is the new thing that could have made this quadratic.
 */
export declare function readLeadingKeyword(sql: string, grammar?: SqlGrammar): LeadingKeyword | null;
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
export declare const SHARED_MIGRATION_DDL_FUNCTIONS: Readonly<{
  createTablePrimaryKey: readonly ["createTablePrimaryKeyStandard"];
  createTableForeignKey: readonly ["createTableForeignKeyInside", "createTableForeignKeyStandard"];
  createTableRefusal: readonly [];
  columnDef: readonly ["columnDefStandard"];
  createIndex: readonly ["createIndexStandard"];
  dropIndex: readonly ["dropIndexStandard", "dropIndexBare"];
  addForeignKey: readonly ["addForeignKeyStandard"];
  dropForeignKey: readonly ["dropForeignKeyStandard", "dropForeignKeyBare"];
  addColumn: readonly ["addColumnStandard"];
  dropColumn: readonly ["dropColumnStandard"];
  modifyColumn: readonly ["modifyColumnStandard"];
  dropTable: readonly ["dropTableStandard", "dropTableBare"];
}>;
/** A function slot of `migrationDdl`, by the key `SHARED_MIGRATION_DDL_FUNCTIONS` states it under. */
export type MigrationDdlSlot = keyof typeof SHARED_MIGRATION_DDL_FUNCTIONS;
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
export declare const PACKAGE_MIGRATION_DDL_SLOTS: readonly ["columnDef", "dropIndex", "dropForeignKey", "addColumn", "dropColumn", "modifyColumn"];
/** A slot of `migrationDdl` at which a package's engine may name a function of its own. */
export type PackageMigrationDdlSlot = (typeof PACKAGE_MIGRATION_DDL_SLOTS)[number];
/**
 * One column of a schema diff as a package's migration function is handed it: whether it was added, removed or
 * modified, its name as the schema read it, unquoted, its type, nullability, default and primary key flag on the source
 * side and on the target side where the diff states them, the SQL text of the target default where the reading carried
 * one, and the names of the facets that changed. A frozen copy of Studio's own.
 */
export interface MigrationColumn {
  readonly action: "added" | "removed" | "modified";
  readonly columnName: string;
  readonly sourceType?: string;
  readonly targetType?: string;
  readonly sourceNullable?: boolean;
  readonly targetNullable?: boolean;
  readonly sourceDefault?: string;
  readonly targetDefault?: string;
  readonly targetDefaultSql?: string;
  readonly sourceIsPrimary?: boolean;
  readonly targetIsPrimary?: boolean;
  readonly changes: readonly string[];
}
/**
 * One index as a package's migration function is handed it: its quoted name, its quoted name in the table's container,
 * whether it is unique and its quoted columns. A frozen copy of Studio's own.
 */
export interface MigrationIndex {
  readonly name: string;
  readonly qualifiedName: string;
  readonly unique: boolean;
  readonly columns: readonly string[];
}
/** The names of Studio's shared migration DDL functions at slot `S`; `never` for a slot that lists none. */
export type SharedMigrationDdlFunction<S extends MigrationDdlSlot> = (typeof SHARED_MIGRATION_DDL_FUNCTIONS)[S][number];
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
export declare const MIGRATION_DECLINE_FILLS: Readonly<{
  createTablePrimaryKey: readonly [];
  createTableForeignKey: readonly [];
  createTableRefusal: readonly ["table"];
  createIndex: readonly [];
  dropIndex: readonly [];
  addForeignKey: readonly ["column"];
  dropForeignKey: readonly [];
  addColumn: readonly [];
  dropColumn: readonly ["name"];
  dropConstrainedColumn: readonly ["name"];
  modifyColumn: readonly ["name"];
  dropTable: readonly [];
}>;
/** A slot of `migrationDdl` that may state a declined change. */
export type MigrationDeclineSlot = keyof typeof MIGRATION_DECLINE_FILLS;
/** The fills a declined change at slot `S` may name; `never` for a slot that takes none. */
export type MigrationDeclineFill<S extends MigrationDeclineSlot> = (typeof MIGRATION_DECLINE_FILLS)[S][number];
/**
 * The values Studio fills into the line a column restatement writes for a dropped default whose kind it does not remove
 * (`modifyColumn.restate.removeDroppedDefault.otherKind`), each with every line break made a space:
 *
 * - `kind`: the dropped default's kind, an own-clause kind its text starts with, or `DEFAULT`.
 * - `name`: the column's name as the schema read it, unquoted.
 *
 * Frozen.
 */
export declare const MIGRATION_REMOVAL_FILLS: readonly ["kind", "name"];
/** A fill the line of an unremovable dropped default may name. */
export type MigrationRemovalFill = (typeof MIGRATION_REMOVAL_FILLS)[number];
/**
 * How a walk steps over code that is no span.
 *
 * - `characters` - one character at a time: how `operative-keyword.ts` crosses a CTE body or a column list, and how
 *   `confirm-forms.ts` crosses the run of a computed call.
 * - `words` - a word (`readSqlWord`) at once, and any other character alone: how `operative-keyword.ts` crosses a run
 *   inside a CTE element that is an expression.
 *
 * The two disagree where a word holds a `$$`: the first walk reads a dollar-quoted run there and the second reads the
 * word whole, so each has its own answers.
 */
export type RunWalk = "characters" | "words";
export declare class ParenthesisedRuns {
  private readonly sql;
  private readonly grammar;
  private readonly walk;
  /**
   * For each index a walk stood on, where the walk from it at depth 0 first meets a `)` it did not open: the index past
   * it, or -1 when the text ends first or a span on the way never closes. Until that is found, the entry points to the
   * next index the walk stood on (`pointerTo`), whose answer it shares.
   */
  private closes;
  constructor(sql: string, grammar: SqlGrammar, walk: RunWalk);
  /**
   * The index past the `)` that closes the run opening at `open`, a `(` the walk reads as code, or -1 when the run
   * never closes: the text ends first, or a span inside the run never closes.
   */
  closeOf(open: number): number;
  private closeFrom;
  /** The answer at an index a walk stood on, following its pointers and pointing every index on the way at it. */
  private answerAt;
}
/**
 * Where the parenthesised runs of one text close, for each of the two walks a CTE list is read with, remembered across
 * the lists a caller reads of that text (`readOperativeKeywordAt`). A reader handed none crosses every run it meets.
 */
export interface CteListRuns {
  readonly characters: ParenthesisedRuns;
  readonly words: ParenthesisedRuns;
}
/** A `CteListRuns` for `sql` read under `grammar`, which nothing has walked yet. */
export declare function cteListRuns(sql: string, grammar: SqlGrammar): CteListRuns;
/**
 * The keyword that operates this statement, or `null` when there is none to read.
 *
 * `null` covers both "no statement here" (empty, whitespace, comments only) and
 * "the statement's shape cannot be determined" - an unclosed CTE body, a CTE list
 * in which no element can be read, an unterminated comment or literal, or a `WITH`
 * with nothing after its list. Both answer `null` on purpose: callers use this to
 * decide whether to REWRITE a statement, and the two ways of being wrong are not
 * equally bad. Declining to bound a statement costs an over-large read the user can
 * re-run; bounding one that writes commits part of it. So input this reader cannot
 * cross is not reported as a read.
 *
 * Two known shapes are WELL FORMED and still answer not-`SELECT`, so they lose a
 * bound. Both are reads, so the cost is an over-large result set and neither can
 * bound a write; each is pinned by a test so the gap is a decision rather than a
 * surprise:
 *
 * - A recursive CTE's optional `SEARCH` / `CYCLE` clause sits between the list and
 *   the operative statement, and this reader stops at the first word after the
 *   list, so it reports `SEARCH` there.
 * - An expression element whose head reads as a NAME and whose alias is one of
 *   the inlining hints (`WITH col AS materialized SELECT …`): the hint
 *   commits the element to the standard shape, which then wants a body. Accepting
 *   the hint as an alias instead is what would let `WITH t AS NOT LAZY (…)` report
 *   `LAZY` as the operative keyword, so the trade goes this way on purpose.
 *
 * Three more go the OTHER way, and are recorded here precisely because they are the
 * direction this function otherwise promises to avoid - each is pinned by a test:
 *
 * - Any element the standard read DECLINES - a head that is not a name, or an `AS`
 *   with no body after it - is re-read as an expression, and that read ends at the
 *   first `AS <name>` at paren depth 0 however far away it is. So
 *   `WITH 2 INSERT INTO users AS u SELECT 1` and
 *   `WITH x AS DELETE, foo AS (SELECT 1) SELECT 1` both answer `SELECT`. Reading an
 *   expression means knowing where it ends only by its `AS`, so this is the price of
 *   reading the shape at all. No dialect here accepts such text - a CTE element is a
 *   name or an expression, and neither is a statement - so the cost is a bound
 *   appended to text the server rejects either way, not a partially committed write.
 * - The alternate quoting form (`q'{…}'`) is a literal only under a grammar that
 *   states `alternateQuoting`, which one dialect here does (#292). Under any other -
 *   including the compatibility default - the body is walked as code, so a `)` or a
 *   keyword written inside one moves the reading. That is the honest answer there: no
 *   other dialect spells a literal that way, so those characters really are a name
 *   followed by an ordinary string - which is also how that dialect itself reads a
 *   name that merely ends in the tag's letters (`freq'x'`).
 * - A line comment of a dialect whose grammar states `hash: "comment"`, whose first
 *   character makes another dialect's operator (`#-`, `#>`), is code to a reader that
 *   was given NO dialect, so a paren inside such a comment can end a CTE body early.
 *   That is now only the dialect-less reading: pass the first grammar and the comment
 *   is a comment, pass the second and the operator is an operator (#292). Every caller
 *   in Studio passes one.
 */
export declare function readOperativeKeyword(sql: string, grammar?: SqlGrammar): LeadingKeyword | null;
/**
 * The keyword `readOperativeKeyword(sql.slice(start), grammar)` answers, for a caller that asks it of many statements
 * nested in one text: the confirmation gate asks it of every CTE body that opens with `WITH`.
 *
 * The leading keyword is read on the slice, as there. The CTE list after a `WITH` is read where it stands instead, with
 * `runs` (`cteListRuns(sql, grammar)`) remembering where every parenthesised run it crossed closes, so the lists of
 * statements nested in each other cross each run once between them rather than once each. Read in place, the list
 * reads the same: every index it reads lies past the four letters of `WITH`, and the readers look back two characters
 * at most, so no reading reaches the text before `start`. Only the keyword is answered, since the two readings count
 * their offsets from different places.
 */
export declare function readOperativeKeywordAt(sql: string, start: number, grammar: SqlGrammar, runs: CteListRuns): string | null;
/**
 * The write keyword of the first CTE body that writes, or `null` when the statement
 * is not a `WITH`, its list cannot be read, or every body reads.
 *
 * `readOperativeKeyword` answers which statement runs AFTER the list, and a body
 * is not that statement - yet a dialect with data-modifying bodies runs one exactly
 * once and always to completion, however few of its rows the outer statement reads
 * (the engine's package cites its manual). So
 * `WITH d AS (DELETE … RETURNING *) SELECT * FROM d` is operated by a SELECT and
 * still deletes. The query limiter bounded it as a read, which made it pageable,
 * and every next page re-ran the DELETE in full. The limiter asks this reader as
 * well, and a statement that answers is not bounded.
 *
 * An unreadable list answers `null` here because `readOperativeKeyword` already
 * answers `null` for it, which the limiter never bounds.
 */
export declare function readCteBodyWrite(sql: string, grammar?: SqlGrammar): LeadingKeyword | null;
/**
 * The `INTO` through which a SELECT writes its rows instead of answering them, or `null` where the statement has none
 * or its dialect takes none (`SqlGrammar.selectInto`).
 *
 * `SELECT ... INTO copy FROM t` leads with `SELECT` and still writes, so a bound in it bounds the rows WRITTEN: a copy
 * of 5000 rows held the first page and was reported as done. A plan statement that executes what it plans writes the
 * copy. The query limiter and that plan's write screen ask this reader as well.
 *
 * It is asked of a text that leads with SELECT or WITH. The clause stands in a select list, that is between a `SELECT`
 * and its `FROM`, at the depth of that SELECT, since the main query of a CTE list may stand in parentheses. Where it
 * stands nowhere else, the statement's own `FROM` ends the search, so a batch that goes on without a `;` is read for its
 * first SELECT.
 */
export declare function readSelectInto(sql: string, grammar: SqlGrammar): LeadingKeyword | null;
/**
 * The keyword that operates the statement a grammar's executing keyword runs (`SqlGrammar.executingKeywords`), with
 * its offsets in `sql`, or `null` where there is none to read.
 *
 * `operative` is the statement's own operative keyword, `readOperativeKeyword(sql, grammar)`, which a caller that has
 * read it passes. The answer is `null` where the grammar states no executing keyword, where `operative` is `null`, or
 * where its keyword is none of the stated ones, compared upper-cased. Otherwise the text after the keyword is read:
 * whitespace and comments, then a run of settings, each `NAME = value` with whitespace and comments allowed around
 * the `=`, its value one word or number or one string or quoted span (`settingValueEnd`). A name with no `=` after it,
 * or no value after its `=`, ends the run before that name. What follows is read by `readOperativeKeyword`, so a CTE
 * list there is a preamble as anywhere, and its answer is the one given, its offsets moved into `sql`; nothing to read
 * after the keyword or its settings is `null`.
 *
 * Every keyword is answered as it is read: `ANALYZE TABLE t` answers `TABLE` and `ANALYZE SELECT 1` answers
 * `SELECT`, and the caller decides which of them asks. One level is read and no more, and the settings loop passes at
 * least one word each turn, so a run of any length is read in one pass with no recursion.
 */
export declare function readExecutedStatement(sql: string, grammar: SqlGrammar, operative?: LeadingKeyword | null): LeadingKeyword | null;
/**
 * Which keyword a statement leads with, ignoring whitespace and comments, or `null` when it leads with neither.
 *
 * The two are distinguished rather than collapsed into a boolean because a `WITH` can carry a statement that WRITES,
 * and whether that matters depends on whether the dialect's plan statement executes what it plans.
 */
export type SelectPrefix = "select" | "with";
/**
 * The keyword this statement leads with, or `null` if it leads with neither.
 *
 * `null` is the "not explainable" answer a plan reader turns into a declined plan. A comment on its own is `null`: a
 * comment is not a statement. So is any other leading keyword: `readLeadingKeyword` reports what it finds, and only
 * these two are explainable.
 *
 * `grammar` is optional because for most readers the reading cannot cost more than a refused plan, and omitting it
 * keeps the dialect-less reading. A reader whose plan statement EXECUTES what it plans must pass it: that path skips
 * the confirmation gate (a plan request is not a dangerous-query check), and where block comments NEST, a flat reading
 * of `/* a /* b *\/ SELECT 1 *\/ DELETE FROM users` classifies it as a `SELECT` and the plan really deletes the rows. A
 * reader may pass it for the honest classification alone, where its plan only describes (#300).
 */
export declare function classifySelectPrefix(sql: string, grammar?: SqlGrammar): SelectPrefix | null;
/**
 * Does this statement contain a writing keyword anywhere?
 *
 * For a dialect whose plan statement *executes* what it plans. A data-modifying CTE is a write wearing a `WITH`, so
 * planning one there performs it:
 *
 *     EXPLAIN (ANALYZE, ...)
 *       WITH t AS (INSERT INTO probe(id) VALUES (42) RETURNING id) SELECT * FROM t
 *
 *     -> the row is really inserted. 0 rows before, 1 row after "only explaining".
 *
 * So a `WITH` is only explainable there when nothing in it writes. This errs toward refusing:
 * `WITH t AS (SELECT 'insert') SELECT ...` is declined even though it is harmless, which costs a refused plan, while the
 * other direction would perform a write the user only asked to see. It cannot miss a real one where the dialect, as the
 * reader that calls it records, refuses a data-modifying CTE anywhere but the top level: there is then nowhere for such
 * a statement to hide behind a leading `SELECT`.
 *
 * That last point is why the guard is scoped to the `with` case in the caller rather than applied to every statement: a
 * statement leading with `SELECT` cannot carry one, so screening those too would only refuse a plan to queries that
 * merely mention a keyword: `SELECT 'insert'` is planned and must stay so. The write a `SELECT` does carry itself, its
 * own `INTO`, is `readSelectInto`'s to find (`./operative-keyword.ts`), and the caller asks it for both.
 */
export declare function hasDataModifyingStatement(sql: string): boolean;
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
export declare const SHARED_SQL_WRITING_FUNCTIONS: Readonly<{
  escapeLiteral: readonly ["literalBackslash", "literalDoubleAndBackslash", "literalStandard", "literalUnicode"];
  unescapeLiteral: readonly ["unquoteBackslash", "unquoteDoubleAndBackslash", "unquoteStandard", "unquoteUnicode"];
  quoteIdentifier: readonly ["identifierBacktickBackslash", "identifierBacktickDoubled", "identifierBracket", "identifierDoubleQuoted"];
  placeholder: readonly ["placeholderAtP", "placeholderColon", "placeholderDollar", "placeholderQuestion"];
  boundEdit: readonly [];
  binaryLiteral: readonly ["binaryBinaryHex", "binaryHexToRaw", "binaryPgBytea", "binaryStandardHex", "binaryTextBackslash", "binaryUnhex", "binaryZeroX"];
  declareFromSample: readonly [];
  typedLiteral: readonly [];
  createTableKeyClause: readonly [];
}>;
/** A function slot of `sqlWriting`, by the key `SHARED_SQL_WRITING_FUNCTIONS` states it under. */
export type SqlWritingSlot = keyof typeof SHARED_SQL_WRITING_FUNCTIONS;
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
export declare const PACKAGE_SQL_WRITING_SLOTS: readonly ["typedLiteral", "declareFromSample", "boundEdit", "createTableKeyClause"];
/** A slot of `sqlWriting` at which a package's engine may name a function of its own. */
export type PackageSqlWritingSlot = (typeof PACKAGE_SQL_WRITING_SLOTS)[number];
/** The names of Studio's shared SQL writing functions at slot `S`; `never` for a slot that lists none. */
export type SharedSqlWritingFunction<S extends SqlWritingSlot> = (typeof SHARED_SQL_WRITING_FUNCTIONS)[S][number];
export declare const literalStandard: (text: string) => string;
export declare const literalUnicode: (text: string) => string;
export declare const literalDoubleAndBackslash: (text: string) => string;
export declare const literalBackslash: (text: string) => string;
export declare const unquoteStandard: (literal: string) => string | undefined;
export declare const unquoteUnicode: (literal: string) => string | undefined;
export declare const unquoteDoubleAndBackslash: (literal: string) => string | undefined;
export declare const unquoteBackslash: (literal: string) => string | undefined;
export declare const identifierDoubleQuoted: (name: string) => string;
export declare const identifierBacktickDoubled: (name: string) => string;
export declare const identifierBacktickBackslash: (name: string) => string;
export declare const identifierBracket: (name: string) => string;
export declare const placeholderDollar: (position: number) => string;
export declare const placeholderQuestion: () => string;
export declare const placeholderColon: (position: number) => string;
export declare const placeholderAtP: (position: number) => string;
/**
 * Every byte of `bytes` as hex. What the detail sheet and the exported file write.
 *
 * The text is lowercase hex behind `\x`: the escape form a `bytea` column's own
 * output uses, so it is recognisable on sight and can be pasted back into a
 * statement. Base64 is shorter and neither.
 */
export declare function binaryText(bytes: Uint8Array): string;
/** `X'0102'`, the SQL standard's binary string literal. */
export declare const binaryStandardHex: (bytes: Uint8Array) => string;
/** `0x0102`, for the dialects that reject `X'...'`. */
export declare const binaryZeroX: (bytes: Uint8Array) => string;
/**
 * `BX'0102'`, the binary string literal of a dialect that parses `X'...'` too, but as a
 * CHARACTER string (FOR BIT DATA), which a `BLOB` or a `VARBINARY` column refuses.
 */
export declare const binaryBinaryHex: (bytes: Uint8Array) => string;
/**
 * `'\x0102'::bytea`, for a dialect whose `X'...'` is a BIT STRING, not bytea, with no cast
 * between the two (measured; the engine's package states the readings). The hex-input form
 * is what remains, and it is written as a PLAIN literal rather than `E'\\x...'` because it
 * survives the setting that decides whether a backslash escapes in an ordinary literal, in
 * both of its positions.
 */
export declare const binaryPgBytea: (bytes: Uint8Array) => string;
/**
 * `HEXTORAW('0102')`, for a dialect that parses neither of the two literal forms (measured;
 * the engine's package states the refusal), so the conversion function is the literal.
 * `HEXTORAW('')` is NULL, which is also what that engine stores for a zero-length RAW, so the
 * empty case needs no special spelling.
 */
export declare const binaryHexToRaw: (bytes: Uint8Array) => string;
/** `unhex('0102')`, for the same reason as `binaryHexToRaw`, for a dialect whose byte container is a string type. */
export declare const binaryUnhex: (bytes: Uint8Array) => string;
/**
 * The `\x...` text quoted as a string, for a dialect with no binary value at all. SQL++ is
 * JSON, and JSON has no byte type; the least-wrong option is the same `\x...` text every
 * other surface shows, so a reader can at least decode it by hand. Quoted with
 * `literalBackslash`, the escape both engines on this form use.
 */
export declare const binaryTextBackslash: (bytes: Uint8Array) => string;
/**
 * What kind of non-code run a span is.
 *
 * Callers care about the distinction in two ways: trivia (`whitespace`,
 * `line-comment`, `block-comment`) can be skipped between tokens, while the rest
 * are the statement's own text - a quoted identifier can BE a name, so a reader
 * that skipped it as trivia would misread `WITH "my cte" AS (…)`, and a
 * `subscript` sits in the middle of an expression, so a reader that took it for
 * trivia would place the statement's end before it.
 */
export type SqlSpanKind = "whitespace" | "line-comment" | "block-comment" | "string" | "quoted-identifier" | "dollar-string" | "subscript";
export interface SqlSpan {
  kind: SqlSpanKind;
  /** Index one past the span's last character, so `sql.slice(index, end)` is the span. */
  end: number;
  /**
   * Whether the span reached its closing delimiter.
   *
   * `false` means the input ended inside the span, and a caller that needs to
   * know what follows it cannot: there is no "what follows". Callers deciding
   * whether to REWRITE a statement must treat that as undeterminable rather than
   * guessing - see `operative-keyword.ts`, where the guess would be a bound
   * appended to a write.
   *
   * A line comment closed by the end of the input is `true`: nothing follows it for
   * a reader over this module to be wrong about, which is the question this flag
   * answers. It is not a claim that every SERVER accepts such a statement - one
   * shipped engine refuses a line comment the end of the text closes, measured, and
   * returns the rows for the same text plus a newline (its package states the
   * refusal). That is a fact about where a statement may END rather than about what
   * the run is, so a caller that appends to a statement holds it itself. The one
   * caller it cost, a legacy provider's row-limit rewrite, is gone: that engine's
   * package sends each statement as written.
   */
  terminated: boolean;
}
/**
 * The grammar facts the span reader reads, in `SqlGrammar`'s member order: the six every grammar states and the nine
 * it may leave out, whose absence is a reading of its own. `readSqlSpan` is typed over exactly these
 * (`SqlSpanGrammar`), so a fact it read outside the list would fail the typecheck.
 *
 * They are also the record a reader in another process is handed as data, since every one is a boolean or a string
 * and a whole grammar is not JSON (its trailing limit clauses are regular expressions): the VS Code Results webview
 * reads a result's order under them (`hasResultOrder` in src/lib/sql/result-order.ts) from the open answer of the connection
 * whose rows it shows.
 */
export declare const SPAN_GRAMMAR_FACTS: readonly ["hash", "bracket", "blockComment", "alternateQuoting", "doubleSlashComment", "backslashAlwaysEscapes", "tripleQuotedStrings", "backtickBackslashEscapes", "dollarTags", "doubleQuoteBackslashEscapes", "singleQuoteBackslashEscapes", "rawStrings", "hintsAreCode", "lineCommentBackslashContinues", "lineCommentEndsAtCarriageReturn"];
/** The facts of a grammar the span reader reads (`SPAN_GRAMMAR_FACTS`). */
export type SqlSpanGrammar = Pick<SqlGrammar, (typeof SPAN_GRAMMAR_FACTS)[number]>;
/**
 * The span facts `grammar` states, in `SPAN_GRAMMAR_FACTS`' order, each as stated, frozen: a fact `grammar` leaves out
 * stays out, since its absence is the reading the span reader gives it. The record survives JSON unchanged.
 */
export declare function spanGrammarOf(grammar: SqlGrammar): SqlSpanGrammar;
/**
 * The identifier alphabet, shared with `operative-keyword.ts` so the two readers
 * in one walk cannot disagree about what a name is.
 *
 * Deliberately not `\w`: an ASCII-only alphabet fails on ordinary localized names
 * (`WITH müşteri AS (SELECT 1) SELECT * FROM müşteri` is a plain read-only CTE),
 * and every name a reader cannot read costs its statement a bound. `$` is legal
 * inside identifiers in some dialects, or after the first character, but it
 * is left OUT of these classes because it also closes a dollar-quote tag; the
 * caller that wants it adds it.
 */
export declare const IDENTIFIER_START: RegExp;
export declare const IDENTIFIER_PART: RegExp;
/**
 * The trivia or literal run starting at `index`, or `null` when code starts there
 * (including when `index` is past the end of the input).
 *
 * Callers walk a statement by asking at every position: is this a span? If yes,
 * jump to `end`; if no, this character is the statement's own code.
 *
 * `grammar` is the dialect's reading of the characters the engines disagree about.
 * Omitting it is a real answer, not a missing one: it means "no dialect was
 * named", and the compatibility default applies.
 *
 * Pass the whole statement, not a suffix of it: the alternate-quote, raw-string and hint
 * branches look at the character BEFORE `index` to tell an opener from the tail of a name
 * or of a code `*\/`, so a slice that cuts a name in half can answer differently than the
 * same text in place. A PREFIX slice is safe, which is what the callers here take (`sql.slice(0, end)`).
 */
export declare function readSqlSpan(sql: string, index: number, grammar?: SqlSpanGrammar): SqlSpan | null;
/**
 * Whether this text carries a run that never closes - i.e. whether part of it is
 * text no reader over this module can resolve.
 *
 * Every OTHER reader here consumes `terminated: false` and then throws it away:
 * `statement-end.ts` refuses the cut, `words.ts` reports the word it could not see
 * as absent, `readSubscripted` above gives up on the bracket. Each is answering a
 * question where declining to act is the safe direction, because their mistake
 * would be a row bound appended to a write.
 *
 * The confirmation gate's costs run the other way - silence there is an
 * unconfirmed destructive statement, while asking costs a click - so it needs the
 * signal itself rather than a reader's response to it (#297). Hence a predicate
 * over spans rather than a fourth reader that re-derives it: an unterminated run
 * hides whatever is written INSIDE it, and the whole answer is whether one exists.
 *
 * A scanner for the same reason as the rest of this module: it advances one span
 * or one character at a time and cannot backtrack, so it stays linear on the
 * pasted-script sizes the execute path sees.
 */
export declare function hasUnterminatedSpan(sql: string, grammar?: SqlGrammar): boolean;
/**
 * Whether this text carries a line comment that holds a lone carriage return with code after it: a carriage return the
 * line feed right after it does not pair with, followed before the comment's line feed by anything but ASCII
 * whitespace. Only ASCII whitespace counts as nothing: measured, one shipped engine runs what follows a U+00A0 or
 * U+2028 (its package states the reading).
 *
 * Engines disagree about where such a comment ENDS. Some end it at the carriage return, so what follows is code they
 * run; others run it on to the line feed, so what follows is comment text. One connection type can reach servers from
 * both groups (a wire-compatible server reached through another engine's connection type ends it elsewhere than that
 * engine, as the engine's package states), so no grammar row can settle it, and the caller whose mistake would be a
 * write run unconfirmed or a bound written into a comment treats
 * the text as ambiguous instead.
 *
 * The comment is read as running on to the line feed whatever `grammar` declares, which is the reading under which it
 * can hold the carriage return at all. That makes the answer the same in both directions: where the grammar ends the
 * comment at the carriage return, the two readings part at this same character. Every other span is read
 * under `grammar`, so a carriage return inside a literal or a block comment is not counted. A `[` that opens a
 * subscript is code, as in `hasCodeCharacter`, so a comment inside the brackets is read too.
 */
export declare function hasLoneCarriageReturnInLineComment(sql: string, grammar?: SqlGrammar): boolean;
/**
 * Whether a character of `characters` stands at a code position of this text under `grammar`: outside every span
 * `readSqlSpan` reads there, with the contents of a subscript read as code. ASCII white space is itself a span, so it
 * is never such a character. `characters` is tested against one UTF-16 code unit at a time, and a global or sticky
 * class is refused, since its `test` would carry `lastIndex` from one character to the next.
 *
 * It is the question behind the provider refusals of a character the engine reads differently from Studio's readers,
 * such as a Unicode space the engine reads as a space where every reader here sees a code character: a provider
 * names the characters it measured and asks this.
 *
 * Under a row whose `[` opens a subscript, a `[` reads as code without a call to `readSqlSpan`, the one character the
 * walk does not hand it: `readSqlSpan` reads a subscript to the matching `]`, or to the end of the text when none
 * closes it, and stepping over that span would skip code, while stepping one character into it would read the rest of
 * the text again at each nested or unclosed `[`, quadratic in them. Under a row whose `[` opens a name, the name is a
 * span like any other quoted name.
 *
 * @throws {Error} When `characters` is global or sticky.
 */
export declare function hasCodeCharacter(sql: string, grammar: SqlGrammar, characters: RegExp): boolean;
export interface SplitStatement {
  sql: string;
  /** 0-based line number where this statement starts in the original text */
  startLine: number;
  /**
   * Where this statement's TRIMMED text sits in the original input, as a
   * `[start, end)` offset pair.
   *
   * Carried because a caller that has a CURSOR needs to know which statement it is
   * in, and a line number cannot answer that for a multi-statement line. The editor's
   * "run the statement I am in" reader used to answer it with `lastIndexOf(";")` -
   * no spans, no dialect, not even a string-literal check - so it is the third reader
   * of this question and the one whose answer is what actually gets SENT.
   */
  start: number;
  end: number;
}
/**
 * What ONE request to the engine carries: a statement, or for a dialect whose unit is
 * the batch (`script.unit`), every statement between two separator lines, sent whole.
 */
export interface ExecutionUnit extends SplitStatement {
  /** The statements inside the unit, in order. Exactly one unless the unit is a batch. */
  statements: SplitStatement[];
}
/**
 * The statements of `input`, read under `grammar`.
 *
 * A procedural body is one statement with its `;` inside it, and a separator line ends
 * the statement in progress without being part of any. This is the reading every caller
 * that asks about STATEMENTS wants; a caller that SENDS text wants
 * `splitExecutionUnits`, which differs only where the dialect's unit is the batch.
 */
export declare function splitStatements(input: string, grammar?: SqlGrammar): SplitStatement[];
/**
 * What the engine receives, one request per unit.
 *
 * The statements themselves, except where `grammar.script.unit` is `batch`: there every
 * statement between two separator lines travels as ONE request, the original text from
 * the first statement's start to the last one's end, inner `;` and all. That is what
 * keeps a batch dialect's variable and `#temp` table alive from one statement to the next
 * within a batch; across a separator line they are not, which the dialect's client tools
 * agree with for the variable and D92 records for the temp table.
 */
export declare function splitExecutionUnits(input: string, grammar?: SqlGrammar): ExecutionUnit[];
/**
 * Whether this unit is ONE module definition rather than a run of statements: its first
 * statement is `CREATE`, `ALTER` or `CREATE OR ALTER` of a procedure, function, trigger or
 * view. A batch dialect requires such a statement to be the first in its batch and reads
 * everything after it, to the end of the batch, as the module's body, so the `;`-statements
 * inside it are not statements the server runs.
 *
 * Every other multi-statement unit IS a run of statements sent together, and the callers
 * that ask treat it as one: the cursor runs only the statement it is in, and the route
 * bounds the last statement when it is a read.
 */
export declare function unitIsModuleBody(unit: ExecutionUnit, grammar?: SqlGrammar): boolean;
/**
 * What "run the statement the cursor is in" may send: each unit, except that a batch which
 * is a run of statements offers its statements one by one. A caret on a `SELECT` must never
 * send the `DELETE` written after it in the same batch; a caret anywhere in a procedure body
 * sends the whole `CREATE PROCEDURE`, which is the only statement that body belongs to.
 */
export declare function splitCursorTargets(input: string, grammar?: SqlGrammar): SplitStatement[];
/**
 * Whether the text has to be cut before the engine sees it, which is the question the
 * editor asks to choose between the single-statement route and the multi-statement one.
 *
 * More than one statement, or ONE statement with a separator line around it: `GO` and
 * `/` are refused by the engine (`Incorrect syntax near 'GO'`), so even a single
 * statement written with one has to reach the route that strips it.
 */
export declare function isMultiStatement(input: string, grammar?: SqlGrammar): boolean;
/**
 * How many statements the text holds, not counting a fragment of comments only.
 *
 * `splitStatements` keeps such a fragment, so `SELECT 1; -- note` splits in two. That
 * is the right answer for the multi-statement ROUTE, whose behaviour for it is settled
 * and left alone here, but the wrong one for a caller asking whether a text is one
 * statement: the explain path refuses more than one (#1311), and counting the note
 * refused a single SELECT the run itself accepts.
 */
export declare function countCodeStatements(input: string, grammar?: SqlGrammar): number;
export {};