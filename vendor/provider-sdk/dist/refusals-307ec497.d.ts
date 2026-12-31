import { AgentRecommendationCard, AgentRequestRefusal } from "./manifest-types.generated-3e8c6b11.js";
import { AgentCardCheck, AgentCardValues } from "./functions-f802fd36.js";
/**
 * Why a candidate is not a card's values, by its path: a key its level does not state (`card-field-unstated`, the
 * path naming the key); a required leaf or a group not written (`card-field-missing`); a leaf that is no text
 * (`card-field-not-text`); a text that is blank or past its length, or a label that is no DNS label
 * (`card-field-not-value`); a text holding a refused code unit (`card-field-character`); a group, or the card itself
 * at the empty path, that is no plain record (`card-group-not-record`); and a stated member behind an accessor, whose
 * getter is never called (`card-field-accessor`). Frozen.
 */
export declare const AGENT_CARD_VALUE_RULES: readonly ["card-field-unstated", "card-field-missing", "card-field-not-text", "card-field-not-value", "card-field-character", "card-group-not-record", "card-field-accessor"];
/** A rule a candidate's value is refused by. */
export type AgentCardValueRule = (typeof AGENT_CARD_VALUE_RULES)[number];
/** One refusal of a candidate: its rule, and the path it is at, names joined by dots, empty for the card itself. */
export interface AgentCardValueRefusal {
  readonly rule: AgentCardValueRule;
  readonly path: string;
}
/** What the reader of a card's values answers: the values read, or every refusal of the candidate. */
export type AgentCardValuesRead = {
  readonly kind: "read";
  readonly values: AgentCardValues;
} | {
  readonly kind: "refused";
  readonly refusals: readonly AgentCardValueRefusal[];
};
/** A refusal of a candidate in one sentence, naming its path and never a value; the testing kit and the host say it. */
export declare function agentCardValueSentence(refusal: AgentCardValueRefusal): string;
/**
 * Reads `candidate`, what was written for the fields of `card`, by the fields the card states: answers Studio's
 * deep-frozen copy holding the stated members alone, an optional leaf not written left out and a group written empty
 * read as an empty record, or every refusal of it in the order its levels are read (`AGENT_CARD_VALUE_RULES`). Each
 * member is read as an own data property, so no getter is called, and a refusal names a path and never a value.
 *
 * @throws {Error} Where a text leaf states no `maxLength`, as `fieldValueFault` does: a host defect.
 */
export declare function readAgentCardValues(card: Pick<AgentRecommendationCard, "change" | "fields">, candidate: unknown): AgentCardValuesRead;
/**
 * The arguments Studio hands a card's check: one argument, a deep-frozen copy of `values`, what the reader of a card's
 * values read, so the check reads the card's own fields and nothing else and a write into what it was handed fails. A
 * package's own test calls it to hand its check what Studio hands.
 */
export declare function agentCardArguments(values: AgentCardValues): readonly [values: AgentCardValues];
/** The path of every leaf `card` states, its names from the top joined by dots, in the order the card states them. */
export declare function agentCardLeafPaths(card: Pick<AgentRecommendationCard, "fields">): readonly string[];
/** One refusal of a card as Studio answers it: the declared refusal of its code, and the leaf path where one is named. */
export interface DeclaredCardRefusal {
  readonly refusal: AgentRequestRefusal;
  readonly field?: string;
}
/** A card check as Studio reads it: accepted, or refused by declared refusals. */
export type DeclaredCardCheck = {
  readonly accepted: true;
} | {
  readonly accepted: false;
  readonly refusals: readonly DeclaredCardRefusal[];
};
/**
 * Reads `check`, a card check already held to its slot's form (`checkFunctionAnswer`), against `card`: each refusal's
 * code one the card declares it answers (`checkRefusals.answered`, never the generic `failed` one) and each field the
 * path of a leaf the card states (`agentCardLeafPaths`). Answers the check with each refusal's declared row, or the
 * first way it is not one: `undeclared-refusal` or `undeclared-field`.
 */
export declare function declaredCardCheck(card: Pick<AgentRecommendationCard, "fields" | "checkRefusals">, check: AgentCardCheck): DeclaredCardCheck | "undeclared-refusal" | "undeclared-field";
/**
 * What the host refuses of a call or of its answer, of a Test Connection check's answer, and of an agent reading's
 * request and answer.
 *
 * One vocabulary for every such refusal, each naming its rule and a JSON Pointer rooted at the thing it names, stated
 * beside each rule. No refusal and no sentence carries a value of a request, a refinement or a row: a sentence names
 * the rule, the quoted pointer, the field or key, and for a budget or a range the limit and the measured size where it is known, which are counts. Mapping a refusal onto Studio's error classes is
 * the host core's.
 */
/** Every rule a call refusal can name. */
export declare const CALL_REFUSAL_RULES: readonly ["request-field-not-honoured", "request-scope-not-offered", "request-transaction-not-offered", "request-scope-in-transaction", "request-read-only-not-opened", "request-read-only-missing", "request-operation-not-offered", "request-field-empty", "request-placement-not-offered", "request-preview-not-offered", "request-panel-not-offered", "request-limit-out-of-range", "request-level-not-stated", "request-kind-not-stated", "request-source-not-stated", "request-edit-not-stated", "request-content-not-stated", "request-content-version-not-stated", "request-content-value-refused", "request-upload-not-stated", "request-upload-parts-not-stated", "request-upload-value-refused", "request-path-not-admitted", "request-cursor-unreadable", "request-key-scan-level-not-stated", "request-key-scan-database-not-stated", "request-reading-not-stated", "request-input-key-not-stated", "request-input-value-refused", "request-input-character-refused", "request-reading-session-not-read-only", "facet-not-offered", "refinement-key-unknown", "refinement-unreadable", "refinement-widens", "batch-malformed", "batch-over-rows", "batch-over-bytes", "row-not-positional", "row-over-page", "batch-empty-not-done", "call-deadline-passed", "call-signal-aborted", "transaction-answer-unreadable", "execute-answer-unreadable", "close-answer-unreadable", "tree-answer-unreadable", "source-answer-unreadable", "panel-answer-unreadable", "pool-stats-answer-unreadable", "health-answer-unreadable", "maintenance-run-answer-unreadable", "maintenance-preview-answer-unreadable", "cancel-answer-unreadable", "end-scope-answer-unreadable", "metadata-only-answer-unreadable", "key-scan-answer-unreadable", "edit-answer-unreadable", "content-answer-unreadable", "upload-answer-unreadable", "upload-write-answer-unreadable", "upload-begin-answer-unreadable", "open-answer-unreadable", "test-connection-answer-unreadable", "agent-reading-answer-unreadable"];
export type CallRefusalRule = (typeof CALL_REFUSAL_RULES)[number];
/** One way a call, or what it answered, is refused. */
export interface CallRefusal {
  readonly rule: CallRefusalRule;
  /** A JSON Pointer into the thing the rule names; the empty string is that thing itself. */
  readonly pointer: string;
  /**
   * The request field, for a field not honoured, sent empty, out of range or not what its request takes, the facet's call name, for a facet not
   * offered, or the key, for a key a refinement, a transaction answer, an execute answer's warning, a result's close, a tree answer, a
   * source answer, a monitoring panel, pool statistics, health, maintenance run, maintenance preview, cancel or end of
   * scope answer, a key scan page, an object edit answer, an object content or upload answer, a Test Connection check answer, an agent reading answer, or a
   * maintenance run's row cannot have, or the input key, for an agent reading request's input key no field states, or
   * the declared column, for a metadata-only answer's cell.
   */
  readonly name?: string;
  /** For a budget, a range of an object's content or an upload's size, what was asked for: a count of rows or of bytes. */
  readonly limit?: number;
  /** For a budget, a range or an upload's size, what was measured, in the same unit as `limit`. */
  readonly size?: number;
}
/** The key of a call refusal's record: one symbol in the global registry, whichever copy of the SDK asks for it. */
export declare const CALL_REFUSAL_KEY: unique symbol;
/**
 * The record a `CallRefusalError` carries under `CALL_REFUSAL_KEY`: its refusals, each a fresh plain object with only
 * the members it states, the record, the list and each refusal frozen. A refused call's cause stays the error's own
 * `cause`.
 */
export interface CallRefusalRecord {
  readonly refusals: readonly CallRefusal[];
}
/**
 * The record `value` carries under `CALL_REFUSAL_KEY`, read fresh and frozen, or null for a value that carries none:
 * no object, or an object without that own property, whatever its name. Only own data properties are read, so no
 * getter runs; a host that may be handed a proxy refuses it before this call, since a proxy's traps run on any read.
 *
 * @throws {TypeError} Naming the member, never its value or a key the record holds, for a record behind an accessor,
 * a record that is not a plain object or holds a member other than `refusals`, refusals that are no array, and a
 * refusal that is missing, behind an accessor, not a plain object, holds a member other than `rule`, `pointer`,
 * `name`, `limit` and `size`, or whose `rule` is not one of `CALL_REFUSAL_RULES`, whose `pointer` is not a string,
 * whose `name` is stated and not a string, or whose `limit` or `size` is stated and not a number.
 */
export declare function callRefusalRecord(value: unknown): CallRefusalRecord | null;
/**
 * Thrown with every refusal of one call, its message their sentences. A call refused because its signal aborted
 * carries the signal's reason as `options.cause`, never in a refusal or the message.
 *
 * Each instance carries its `CallRefusalRecord` under `CALL_REFUSAL_KEY`, an own property that is not enumerable,
 * writable or configurable, so a host reads it with `callRefusalRecord` whichever copy of the SDK threw it.
 *
 * @throws {TypeError} As `callRefusalRecord` refuses a record, for a refusal that is not one.
 */
export declare class CallRefusalError extends Error {
  readonly refusals: readonly CallRefusal[];
  readonly [CALL_REFUSAL_KEY]: CallRefusalRecord;
  constructor(refusals: readonly CallRefusal[], options?: ErrorOptions);
}
/**
 * A refusal in one sentence for people, naming where it is, quoted as a JSON string, and the field or key it names,
 * so the sentence stays one line; never a value of the request or the refinement.
 */
export declare function callRefusalSentence(refusal: CallRefusal): string;