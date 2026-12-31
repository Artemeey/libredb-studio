/**
 * The driver error contract: what one database driver states about the errors it raises, for `mapDatabaseError` in
 * `src/lib/db/map-database-error.ts` to classify them.
 *
 * A row is keyed by the driver's own error fields and words, never by a type id: several providers share a driver,
 * and the classification reads the fields whichever provider handed the error over. Each row is declared beside the
 * provider that owns the driver and imports nothing that raises an error class, so the shared module builds the
 * classes from what a row answers. Every member is optional: a driver with nothing to say for one step leaves it out.
 * Each answer maps to one error kind of `PROVIDER_ERROR_KINDS` (CONTRACT.md, "9. Errors").
 */
/**
 * What a server's refusal of the caller is: `privilege`, a privilege the credential lacks, answered 403, or
 * `credential`, the credential itself refused, answered 401.
 */
export type AccessRefusal = "privilege" | "credential";
/** The code fields the installed drivers put on their errors, each unknown until a row reads it. */
export type DriverErrorFields = Error & {
  readonly code?: unknown;
  readonly codeName?: unknown;
  readonly sqlState?: unknown;
  readonly sqlstate?: unknown;
  readonly errno?: unknown;
  readonly number?: unknown;
  readonly errorNum?: unknown;
  readonly sqlcode?: unknown;
  readonly errcode?: unknown;
};
/** What a row decides of an error late in the mapping, after the generic timeout words. */
export type LateDriverClassification = {
  readonly kind: "connection";
  readonly message: string;
} | {
  readonly kind: "query";
  readonly message: string;
  readonly keepsPosition: boolean;
};
/** One driver's row. `message` is always the error's message lower-cased, read once by the shared mapping. */
export interface DriverErrorClassifier {
  /** The driver's package name, which identifies the row and nothing else. */
  readonly driver: string;
  /** A refusal of the driver's own configuration, as the whole message a configuration error carries, or null. */
  readonly configRefusal?: (message: string, error: Error) => string | null;
  /** Whether the message says the login cannot open the database it names. */
  readonly missingDatabase?: (message: string) => boolean;
  /** Words of a refused credential, read only in an error that carries no code, beside the generic ones. */
  readonly credentialWords?: readonly string[];
  /** The access refusal the driver's code fields name, or undefined when they name none. */
  readonly accessRefusal?: (fields: DriverErrorFields) => AccessRefusal | undefined;
  /** Whether the error carries a code field of this driver at all, so its words are not read. */
  readonly carriesCode?: (fields: DriverErrorFields) => boolean;
  /** Whether the code fields say the statement is NOT at fault, decided before any SQLSTATE is read. */
  readonly notStatementFault?: (fields: DriverErrorFields) => boolean;
  /** Whether the code fields say the statement is at fault, or undefined when they say nothing of it. */
  readonly statementFault?: (fields: DriverErrorFields) => boolean | undefined;
  /** Whether the message is the engine's own report of a time budget that elapsed, kept as the engine wrote it. */
  readonly timeout?: (message: string) => boolean;
  /** Whether the error is the driver's report of a cancelled statement. */
  readonly cancelled?: (message: string, fields: DriverErrorFields) => boolean;
  /** A classification read from the message after the generic timeout words, or undefined for none. */
  readonly late?: (message: string, error: Error) => LateDriverClassification | undefined;
}
/**
 * Every kind, in the order of Studio's error classes (src/lib/db/errors.ts), and `internal` for any other thrown
 * value.
 */
export declare const ERROR_KINDS: readonly ["database", "config", "unknown-provider", "provider-unavailable", "package-engine-unsupported", "not-offered", "connection", "transaction-lost", "authentication", "permission", "pool-exhausted", "query", "offset-unsupported", "studio-offset-refusal", "studio-object-model-refusal", "refused-before-send", "read-allowance-exceeded", "row-budget-refusal", "byte-budget-refusal", "time-budget-refusal", "cut-value-refusal", "serialised-result-refusal", "studio-row-budget-refusal", "studio-byte-budget-refusal", "studio-time-budget-refusal", "timeout", "studio-timeout-refusal", "cancelled", "execution-profile", "studio-profile-refusal", "provider-text-withheld", "internal"];
export type ErrorKind = (typeof ERROR_KINDS)[number];
/**
 * The kinds a provider raises, in `ERROR_KINDS` order: each is the kind of an error class provider code constructs.
 * A provider's own class takes the kind of its nearest contract class.
 */
export declare const PROVIDER_ERROR_KINDS: readonly ["database", "config", "connection", "transaction-lost", "authentication", "permission", "pool-exhausted", "query", "offset-unsupported", "refused-before-send", "row-budget-refusal", "byte-budget-refusal", "time-budget-refusal", "cut-value-refusal", "serialised-result-refusal", "timeout", "cancelled", "execution-profile"];
export type ProviderErrorKind = (typeof PROVIDER_ERROR_KINDS)[number];
/** The kinds only Studio's core raises, in `ERROR_KINDS` order, each with the reason no provider raises it. */
export declare const CORE_ERROR_KINDS: readonly ["unknown-provider", "provider-unavailable", "package-engine-unsupported", "not-offered", "studio-offset-refusal", "studio-object-model-refusal", "read-allowance-exceeded", "studio-row-budget-refusal", "studio-byte-budget-refusal", "studio-time-budget-refusal", "studio-timeout-refusal", "studio-profile-refusal", "provider-text-withheld", "internal"];
export type CoreErrorKind = (typeof CORE_ERROR_KINDS)[number];
/** Whether the statement may have reached the database: `not-sent` when it cannot have, `unknown` otherwise. */
export declare const EXECUTE_OUTCOMES: readonly ["not-sent", "unknown"];
export type ExecuteOutcome = (typeof EXECUTE_OUTCOMES)[number];
/** Whether the session is in a transaction, an aborted one included, not in one, or unknown. */
export declare const SESSION_STATES: readonly ["in-transaction", "not-in-transaction", "unknown"];
export type SessionState = (typeof SESSION_STATES)[number];
/**
 * The record: `kind` and `code` always, and the optional `sqlState`, `engineCode`, `outcome` and `sessionState`, each
 * in its vocabulary or pattern. It holds no text of the error. `Code` is the host's code vocabulary.
 */
export interface ErrorRecord<Code extends string = string> {
  readonly kind: ErrorKind;
  readonly code: Code;
  readonly sqlState?: string;
  readonly engineCode?: string;
  readonly outcome?: ExecuteOutcome;
  readonly sessionState?: SessionState;
}
/** A SQLSTATE: five digits or upper-case letters, with a digit, so a system code such as `EPIPE` is not read as one. */
export declare const SQLSTATE_PATTERN: RegExp;
/**
 * An engine's own code: a number, a signed number, a prefixed or a named code (`1146`, `-204`, `ORA-00942`,
 * `NamespaceNotFound`).
 */
export declare const ENGINE_CODE_PATTERN: RegExp;
/** The key of a provider error's record: one symbol in the global registry, whichever copy of the SDK asks for it. */
export declare const PROVIDER_ERROR_KEY: unique symbol;
/**
 * The key of the position a `query` or `refused-before-send` error states, an own property beside the record and never
 * a member of it: a host released before the position reads a record that holds a member it does not know as an
 * internal failure of the package, so a member would turn every statement error a newer package places into one on that
 * host.
 */
export declare const PROVIDER_ERROR_POSITION_KEY: unique symbol;
/**
 * The provider kinds a package may claim not-sent for: a statement it refused before sending it, and a
 * call on a held transaction whose session it found ended before it sent anything. `offset-unsupported` is not among
 * them, since Studio answers it as not sent for every package, so a package raises it only before it sends a request of
 * the statement.
 */
export declare const PROVIDER_NOT_SENT_KINDS: readonly ["transaction-lost", "refused-before-send"];
/**
 * Why a provider refused an execution profile, as a package states it on an `execution-profile` error's record: the
 * provider-facing subset of Studio's deny codes, in the order Studio's own type states them. Studio answers a stated
 * code as its execution profile refusal of that code, so an agent run's reason and repair sentence follow it, and a
 * refusal that states none as one whose provider implements no read-only statement path. The codes only Studio's own
 * code writes (an engine not on Studio's review record, a provider with no read-only path, a credential or seed
 * check) are not in the set.
 */
export declare const PROVIDER_PROFILE_DENY_CODES: readonly ["PROFILE_UNSUPPORTED_TARGET", "PROFILE_PRIVILEGES_TOO_BROAD", "PROFILE_PRIVILEGES_TOO_NARROW", "PROFILE_SERVER_UNENFORCED"];
export type ProviderProfileDenyCode = (typeof PROVIDER_PROFILE_DENY_CODES)[number];
/** The longest fix statement a package may state, in UTF-16 code units. */
export declare const FIX_STATEMENT_MAX_CHARS = 4096;
/**
 * Whether `value` is a fix statement a package may state on an `authentication` error: a string of 1 to
 * `FIX_STATEMENT_MAX_CHARS` code units holding no control character but a line feed, no format character and no line
 * or paragraph separator. Studio's core reads a package's record with the same rule.
 */
export declare function isFixStatement(value: unknown): value is string;
/**
 * Whether `value` is a position a package may state on a `query` or `refused-before-send` error: a whole number from 1
 * a double holds exactly. A host reads a package's position with the same rule.
 */
export declare function isStatementPosition(value: unknown): value is number;
/** What a package states of its error beside the kind: its words, the members the record may carry and its position. */
export interface ProviderErrorDetails {
  /** The error's message, which Studio's client receives only as the engine's register row grants. */
  readonly message: string;
  /** `not-sent`, only on a kind of `PROVIDER_NOT_SENT_KINDS`, when the statement cannot have reached the database. */
  readonly outcome?: "not-sent";
  /** The engine's own code for the error, matching `ENGINE_CODE_PATTERN`. */
  readonly engineCode?: string;
  /** The SQLSTATE the engine reported, matching `SQLSTATE_PATTERN`. */
  readonly sqlState?: string;
  /**
   * Why the provider refused an execution profile, one of `PROVIDER_PROFILE_DENY_CODES`, stated only on kind
   * `execution-profile`. Where it is absent, Studio answers the refusal as `PROFILE_UNSUPPORTED_BY_PROVIDER`.
   */
  readonly reasonCode?: ProviderProfileDenyCode;
  /**
   * A statement the person can copy and run to fix the refusal, such as the one that registers a refused key, stated
   * only on kind `authentication` and matching `isFixStatement`. Studio answers it beside the message where the
   * engine's register row grants the package's words, through core's scrub, and Test Connection draws it to copy.
   */
  readonly fixStatement?: string;
  /**
   * Where the engine, or the package that refused the statement before sending it, places the fault in the `statement`
   * the call was handed, stated only on kind `query` or `refused-before-send` and matching `isStatementPosition`. It
   * counts from 1 in UTF-16 code units, as a JavaScript string does, so `statement.slice(position - 1)` begins at the
   * fault, and it is one past the last unit where the statement ends too early. A package whose engine counts in
   * characters or in bytes converts the number first, and one that sent the engine another text, or cannot tell the
   * place, states none. A host answers it only as a place in the text its user wrote, and only where the engine's
   * register row grants the package's words.
   */
  readonly position?: number;
}
/** The record a provider error carries under `PROVIDER_ERROR_KEY`, frozen, each absent member left out. */
export interface ProviderErrorRecord {
  readonly kind: ProviderErrorKind;
  readonly outcome?: "not-sent";
  readonly engineCode?: string;
  readonly sqlState?: string;
  /** The stated deny code, only on kind `execution-profile`. */
  readonly reasonCode?: ProviderProfileDenyCode;
  /** The stated fix statement, only on kind `authentication`. */
  readonly fixStatement?: string;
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
export declare function providerError(kind: ProviderErrorKind, details: ProviderErrorDetails): Error;