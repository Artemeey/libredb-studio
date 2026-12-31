// src/errors/index.ts
/**
* Every kind, in the order of Studio's error classes (src/lib/db/errors.ts), and `internal` for any other thrown
* value.
*/
const ERROR_KINDS = [
	"database",
	"config",
	"unknown-provider",
	"provider-unavailable",
	"package-engine-unsupported",
	"not-offered",
	"connection",
	"transaction-lost",
	"authentication",
	"permission",
	"pool-exhausted",
	"query",
	"offset-unsupported",
	"studio-offset-refusal",
	"studio-object-model-refusal",
	"refused-before-send",
	"read-allowance-exceeded",
	"row-budget-refusal",
	"byte-budget-refusal",
	"time-budget-refusal",
	"cut-value-refusal",
	"serialised-result-refusal",
	"studio-row-budget-refusal",
	"studio-byte-budget-refusal",
	"studio-time-budget-refusal",
	"timeout",
	"studio-timeout-refusal",
	"cancelled",
	"execution-profile",
	"studio-profile-refusal",
	"provider-text-withheld",
	"internal"
];
/**
* The kinds a provider raises, in `ERROR_KINDS` order: each is the kind of an error class provider code constructs.
* A provider's own class takes the kind of its nearest contract class.
*/
const PROVIDER_ERROR_KINDS = [
	"database",
	"config",
	"connection",
	"transaction-lost",
	"authentication",
	"permission",
	"pool-exhausted",
	"query",
	"offset-unsupported",
	"refused-before-send",
	"row-budget-refusal",
	"byte-budget-refusal",
	"time-budget-refusal",
	"cut-value-refusal",
	"serialised-result-refusal",
	"timeout",
	"cancelled",
	"execution-profile"
];
/** The kinds only Studio's core raises, in `ERROR_KINDS` order, each with the reason no provider raises it. */
const CORE_ERROR_KINDS = [
	/** Raised from a connection's type before any provider is built, so no provider exists to raise it. */
	"unknown-provider",
	/** Raised from a connection's type whose provider package was refused at boot, so no provider exists to raise it. */
	"provider-unavailable",
	/**
	* Raised from a connection's type an admitted provider package serves, on a request the host does not serve for such
	* an engine yet, before the package's provider is called.
	*/
	"package-engine-unsupported",
	/**
	* Core refuses a facet member from the engine's declaration before build and from the provider's declared
	* capabilities after connect: a provider declares what it offers, and never discovers a feature by being called.
	*/
	"not-offered",
	/**
	* Studio's refusal, raised by the legacy bridge before the provider's read path is called, of an offset the
	* provider's prepare did not apply; a provider raises `offset-unsupported`.
	*/
	"studio-offset-refusal",
	/**
	* Studio's refusal, before any call, of a tree request naming a level or a kind the session's object model does not
	* state; a provider is never sent such a request.
	*/
	"studio-object-model-refusal",
	/**
	* The read allowance is core's budget across an agent run, and core's allowance object raises this refusal: a
	* provider charges the allowance it is handed and lets the refusal pass unchanged, but never constructs one.
	*/
	"read-allowance-exceeded",
	/** Core's refusal of a provider's answer, in Studio's voice; a provider raises `row-budget-refusal`. */
	"studio-row-budget-refusal",
	/** Core's refusal of a provider's answer, in Studio's voice; a provider raises `byte-budget-refusal`. */
	"studio-byte-budget-refusal",
	/** Core's refusal of a provider's answer, in Studio's voice; a provider raises `time-budget-refusal`. */
	"studio-time-budget-refusal",
	/** A time limit Studio's own read set; a provider raises `timeout`. */
	"studio-timeout-refusal",
	/** An execution profile refusal Studio's own code wrote; a provider raises `execution-profile`. */
	"studio-profile-refusal",
	/** Core's replacement for an error whose text held a credential of the connection, built only by core's scrub. */
	"provider-text-withheld",
	/** No class: core's reading of a thrown value that is no contract error, so a provider never raises it on purpose. */
	"internal"
];
/** Whether the statement may have reached the database: `not-sent` when it cannot have, `unknown` otherwise. */
const EXECUTE_OUTCOMES = ["not-sent", "unknown"];
/** Whether the session is in a transaction, an aborted one included, not in one, or unknown. */
const SESSION_STATES = [
	"in-transaction",
	"not-in-transaction",
	"unknown"
];
/** A SQLSTATE: five digits or upper-case letters, with a digit, so a system code such as `EPIPE` is not read as one. */
const SQLSTATE_PATTERN = /^(?=[A-Z]*\d)[0-9A-Z]{5}$/;
/**
* An engine's own code: a number, a signed number, a prefixed or a named code (`1146`, `-204`, `ORA-00942`,
* `NamespaceNotFound`).
*/
const ENGINE_CODE_PATTERN = /^[A-Za-z0-9_.:-]{1,64}$/;
/** The key of a provider error's record: one symbol in the global registry, whichever copy of the SDK asks for it. */
const PROVIDER_ERROR_KEY = Symbol.for("libredb.provider-error");
/**
* The key of the position a `query` or `refused-before-send` error states, an own property beside the record and never
* a member of it: a host released before the position reads a record that holds a member it does not know as an
* internal failure of the package, so a member would turn every statement error a newer package places into one on that
* host.
*/
const PROVIDER_ERROR_POSITION_KEY = Symbol.for("libredb.provider-error-position");
/**
* The provider kinds a package may claim not-sent for: a statement it refused before sending it, and a
* call on a held transaction whose session it found ended before it sent anything. `offset-unsupported` is not among
* them, since Studio answers it as not sent for every package, so a package raises it only before it sends a request of
* the statement.
*/
const PROVIDER_NOT_SENT_KINDS = ["transaction-lost", "refused-before-send"];
/**
* Why a provider refused an execution profile, as a package states it on an `execution-profile` error's record: the
* provider-facing subset of Studio's deny codes, in the order Studio's own type states them. Studio answers a stated
* code as its execution profile refusal of that code, so an agent run's reason and repair sentence follow it, and a
* refusal that states none as one whose provider implements no read-only statement path. The codes only Studio's own
* code writes (an engine not on Studio's review record, a provider with no read-only path, a credential or seed
* check) are not in the set.
*/
const PROVIDER_PROFILE_DENY_CODES = Object.freeze([
	/** The target, a database or a mode the connection names, cannot be held read-only by the provider. */
	"PROFILE_UNSUPPORTED_TARGET",
	/** The principal the profile would run as holds privileges no read-only boundary can contain, such as a write. */
	"PROFILE_PRIVILEGES_TOO_BROAD",
	/** The principal the profile would run as lacks a privilege the read-only boundary itself needs. */
	"PROFILE_PRIVILEGES_TOO_NARROW",
	/** The server does not enforce authorization, so no principal on it is held read-only. */
	"PROFILE_SERVER_UNENFORCED"
]);
/** The longest fix statement a package may state, in UTF-16 code units. */
const FIX_STATEMENT_MAX_CHARS = 4096;
/**
* A character a fix statement may not hold: a control character other than a line feed, a format character (a
* bidirectional override among them) and a line or paragraph separator, so the statement drawn for the person to copy
* is the statement they read.
*/
const FIX_STATEMENT_REFUSED_CHARACTER = /(?!\n)[\p{Cc}\p{Cf}\p{Zl}\p{Zp}]/u;
/**
* Whether `value` is a fix statement a package may state on an `authentication` error: a string of 1 to
* `FIX_STATEMENT_MAX_CHARS` code units holding no control character but a line feed, no format character and no line
* or paragraph separator. Studio's core reads a package's record with the same rule.
*/
function isFixStatement(value) {
	return typeof value === "string" && value.length > 0 && value.length <= 4096 && !FIX_STATEMENT_REFUSED_CHARACTER.test(value);
}
/**
* Whether `value` is a position a package may state on a `query` or `refused-before-send` error: a whole number from 1
* a double holds exactly. A host reads a package's position with the same rule.
*/
function isStatementPosition(value) {
	return Number.isSafeInteger(value) && value >= 1;
}
const DETAIL_MEMBERS = [
	"message",
	"outcome",
	"engineCode",
	"sqlState",
	"reasonCode",
	"fixStatement",
	"position"
];
/** A refusal of `providerError`'s input naming `member`, never its value. */
function refused(member, rule) {
	return /* @__PURE__ */ new TypeError(`providerError's ${member} ${rule}.`);
}
/** Whether `value` is a plain object: its prototype `Object.prototype` or null, and no array. */
function isPlainObject(value) {
	if (typeof value !== "object" || value === null) return false;
	const prototype = Object.getPrototypeOf(value);
	return prototype === Object.prototype || prototype === null;
}
/**
* An `Error` of `details.message` carrying the frozen record of `kind` and the members `details` states, under
* `PROVIDER_ERROR_KEY` as an own property that is not enumerable, writable or configurable, and a stated position the
* same way under `PROVIDER_ERROR_POSITION_KEY`.
*
* @throws {TypeError} Naming the member, never its value or a key the caller chose, for a kind outside
* `PROVIDER_ERROR_KINDS`, details that are not a plain object or hold a member the record does not define, a message
* that is no string, an outcome other than `not-sent` or on a kind outside `PROVIDER_NOT_SENT_KINDS`, an engine code
* outside `ENGINE_CODE_PATTERN`, a SQLSTATE outside `SQLSTATE_PATTERN`, a reason code outside
* `PROVIDER_PROFILE_DENY_CODES` or on a kind other than `execution-profile`, a fix statement `isFixStatement` refuses
* or on a kind other than `authentication`, and a position `isStatementPosition` refuses or on a kind other than `query`
* and `refused-before-send`.
*/
function providerError(kind, details) {
	if (!PROVIDER_ERROR_KINDS.includes(kind)) throw refused("kind", "is not one of PROVIDER_ERROR_KINDS");
	if (!isPlainObject(details)) throw refused("details", "is not a plain object");
	if (Reflect.ownKeys(details).some((key) => typeof key !== "string" || !DETAIL_MEMBERS.includes(key))) throw refused("details", "hold a member other than message, outcome, engineCode, sqlState, reasonCode, fixStatement and position");
	const { message, outcome, engineCode, sqlState, reasonCode, fixStatement, position } = details;
	if (typeof message !== "string") throw refused("message", "is not a string");
	if (outcome !== void 0) {
		if (outcome !== "not-sent") throw refused("outcome", "is not not-sent");
		if (!PROVIDER_NOT_SENT_KINDS.includes(kind)) throw refused("outcome", "is not-sent on a kind outside PROVIDER_NOT_SENT_KINDS");
	}
	if (engineCode !== void 0 && !(typeof engineCode === "string" && ENGINE_CODE_PATTERN.test(engineCode))) throw refused("engineCode", "does not match ENGINE_CODE_PATTERN");
	if (sqlState !== void 0 && !(typeof sqlState === "string" && SQLSTATE_PATTERN.test(sqlState))) throw refused("sqlState", "does not match SQLSTATE_PATTERN");
	if (reasonCode !== void 0) {
		if (!PROVIDER_PROFILE_DENY_CODES.includes(reasonCode)) throw refused("reasonCode", "is not one of PROVIDER_PROFILE_DENY_CODES");
		if (kind !== "execution-profile") throw refused("reasonCode", "is stated on a kind other than execution-profile");
	}
	if (fixStatement !== void 0) {
		if (!isFixStatement(fixStatement)) throw refused("fixStatement", `is not a string of 1 to ${FIX_STATEMENT_MAX_CHARS} characters free of control characters but a line feed, format characters and line or paragraph separators`);
		if (kind !== "authentication") throw refused("fixStatement", "is stated on a kind other than authentication");
	}
	if (position !== void 0) {
		if (!isStatementPosition(position)) throw refused("position", "is not a safe whole number from 1");
		if (kind !== "query" && kind !== "refused-before-send") throw refused("position", "is stated on a kind other than query and refused-before-send");
	}
	const record = Object.freeze({
		kind,
		...outcome === void 0 ? {} : { outcome },
		...engineCode === void 0 ? {} : { engineCode },
		...sqlState === void 0 ? {} : { sqlState },
		...reasonCode === void 0 ? {} : { reasonCode },
		...fixStatement === void 0 ? {} : { fixStatement }
	});
	const error = new Error(message);
	const fixed = {
		enumerable: false,
		writable: false,
		configurable: false
	};
	Object.defineProperty(error, PROVIDER_ERROR_KEY, {
		...fixed,
		value: record
	});
	if (position !== void 0) Object.defineProperty(error, PROVIDER_ERROR_POSITION_KEY, {
		...fixed,
		value: position
	});
	return error;
}

export { CORE_ERROR_KINDS, ENGINE_CODE_PATTERN, ERROR_KINDS, EXECUTE_OUTCOMES, FIX_STATEMENT_MAX_CHARS, PROVIDER_ERROR_KEY, PROVIDER_ERROR_KINDS, PROVIDER_ERROR_POSITION_KEY, PROVIDER_NOT_SENT_KINDS, PROVIDER_PROFILE_DENY_CODES, SESSION_STATES, SQLSTATE_PATTERN, isFixStatement, isStatementPosition, providerError };