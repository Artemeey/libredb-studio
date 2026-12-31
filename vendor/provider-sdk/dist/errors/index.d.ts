/**
 * The error record's contract (CONTRACT.md, "9. Errors"): the closed fields a failed call answers beside its
 * words, the vocabulary and pattern of each, the kinds a provider may raise, and the driver error row contract.
 *
 * Studio's core reads its error classes into a record (src/lib/db/error-record.ts); this module states what a record
 * may hold, so a provider, a host and a reader of an answer share one vocabulary, and gives a provider package the one
 * way it raises a kind, `providerError`, whose record core reads in that module (`packageErrorKind`).
 */
import { AccessRefusal, CORE_ERROR_KINDS, CoreErrorKind, DriverErrorClassifier, DriverErrorFields, ENGINE_CODE_PATTERN, ERROR_KINDS, EXECUTE_OUTCOMES, ErrorKind, ErrorRecord, ExecuteOutcome, FIX_STATEMENT_MAX_CHARS, LateDriverClassification, PROVIDER_ERROR_KEY, PROVIDER_ERROR_KINDS, PROVIDER_ERROR_POSITION_KEY, PROVIDER_NOT_SENT_KINDS, PROVIDER_PROFILE_DENY_CODES, ProviderErrorDetails, ProviderErrorKind, ProviderErrorRecord, ProviderProfileDenyCode, SESSION_STATES, SQLSTATE_PATTERN, SessionState, isFixStatement, isStatementPosition, providerError } from "../index-4f6fe94a.js";
export { type AccessRefusal, CORE_ERROR_KINDS, CoreErrorKind, type DriverErrorClassifier, type DriverErrorFields, ENGINE_CODE_PATTERN, ERROR_KINDS, EXECUTE_OUTCOMES, ErrorKind, ErrorRecord, ExecuteOutcome, FIX_STATEMENT_MAX_CHARS, type LateDriverClassification, PROVIDER_ERROR_KEY, PROVIDER_ERROR_KINDS, PROVIDER_ERROR_POSITION_KEY, PROVIDER_NOT_SENT_KINDS, PROVIDER_PROFILE_DENY_CODES, ProviderErrorDetails, ProviderErrorKind, ProviderErrorRecord, ProviderProfileDenyCode, SESSION_STATES, SQLSTATE_PATTERN, SessionState, isFixStatement, isStatementPosition, providerError };