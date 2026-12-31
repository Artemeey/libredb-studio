// src/agent/composed-sql.ts
/** Every reason a composer refuses a request, in the order `AgentComposedSqlDenyCode` states them. */
const AGENT_COMPOSED_SQL_DENY_CODES = Object.freeze([
	"UNSUPPORTED_DIALECT",
	"INVALID_SELECTOR",
	"SELECTOR_UNSUPPORTED_BY_DIALECT",
	"INVALID_STATEMENT"
]);
/**
* Raised when no statement can honestly be composed. Studio maps it to a typed tool outcome; it is never surfaced as a
* database failure, because no database was reached. A package bundles its own copy of the SDK, so Studio reads a
* thrown value by its own data property `reasonCode`, never by its class.
*/
var AgentComposedSqlError = class AgentComposedSqlError extends Error {
	reasonCode;
	constructor(message, reasonCode) {
		super(message);
		this.reasonCode = reasonCode;
		this.name = "AgentComposedSqlError";
		Object.setPrototypeOf(this, AgentComposedSqlError.prototype);
	}
};
/**
* The widest identifier limit among the engines Studio serves (128 characters; others allow 63 or 64). A selector
* longer than any engine could name is not a narrowing request, and bounding it keeps a multi-megabyte string out of a
* composed statement.
*/
const MAX_CATALOG_SELECTOR_LENGTH = 128;
/**
* Validates one selector value and returns it trimmed: refused as `INVALID_SELECTOR` when blank, longer than
* `MAX_CATALOG_SELECTOR_LENGTH`, or carrying any backslash, since the statement guard reads a quoted literal with
* backslash escapes, so a trailing backslash would make the closing quote read as escaped. Any backslash is refused,
* not only a trailing one, so the rule's boundary does not depend on where in the name the character sits.
*
* @throws {AgentComposedSqlError} `INVALID_SELECTOR`, naming `field`.
*/
function assertSelector(value, field) {
	const trimmed = typeof value === "string" ? value.trim() : "";
	if (trimmed.length === 0) throw new AgentComposedSqlError(`catalog selector "${field}" must be a non-empty name`, "INVALID_SELECTOR");
	if (trimmed.length > 128) throw new AgentComposedSqlError(`catalog selector "${field}" is longer than ${128} characters`, "INVALID_SELECTOR");
	if (trimmed.includes("\\")) throw new AgentComposedSqlError(`catalog selector "${field}" carries a backslash, which no dialect-less reading of a quoted literal settles`, "INVALID_SELECTOR");
	return trimmed;
}
/**
* `AND <column> = <literal>`, the literal written by `quoteLiteral`, the literal writer the engine's SQL writing names,
* which Studio hands a package's composer; or nothing when the selector is absent.
*
* @throws {AgentComposedSqlError} `INVALID_SELECTOR` for a value `assertSelector` refuses.
*/
function equalsClause(column, value, field, quoteLiteral) {
	if (value === void 0) return "";
	return ` AND ${column} = ${quoteLiteral(assertSelector(value, field))}`;
}

export { AGENT_COMPOSED_SQL_DENY_CODES, AgentComposedSqlError, MAX_CATALOG_SELECTOR_LENGTH, assertSelector, equalsClause };