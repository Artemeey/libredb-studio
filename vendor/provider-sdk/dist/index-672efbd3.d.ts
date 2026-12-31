import { CallRefusal } from "./refusals-307ec497.js";
import { AgentFacet, AgentReadingRequest, CallContext, CancelAnswer, Column, ConsoleFacet, ContentAnswerOf, ContentRequest, DeclaredAgentReadingAnswer, EditAnswerOf, EditRequest, EditUnit, EndScopeAnswer, EngineMaintenance, EnvReader, ExecuteAnswer, ExecuteRequest, HealthInfo, KeyScanAnswer, KeyScanRequest, MaintenanceFacet, MaintenancePreview, MaintenancePreviewRequest, MaintenanceRunAnswer, MaintenanceRunRequest, MonitoringFacet, MonitoringPanelAnswer, MonitoringPanelRequest, ObjectSourceDocument, ObjectsFacet, PoolStats, ProviderFunctions, ProviderImpl, ProviderModule, Refinement, ResultSource, RowBatch, SocketEgress, SourceEnd, SourceRequest, TestConnectionCheckAnswer, TestConnectionFacet, TransactionRequest, TreeAnswerOf, TreeRequest, UploadAnswerOf, UploadRequest, Warning } from "./functions-f802fd36.js";
import { ComposedAgentCuratedReading, ComposedCalls, ComposedObjectModel } from "./manifest/compose.js";
import { AgentCuratedReading, AgentReadingField, Calls, Caution, EngineDeclaration, KeyScanShape, MetadataOnlyOperation, MonitoringPanels } from "./manifest-types.generated-3e8c6b11.js";
/** Every rule a definition refusal can name. */
export declare const DEFINITION_REFUSAL_RULES: readonly ["module-not-a-record", "contract-not-served", "manifest-unreadable", "property-not-data", "impl-key-unknown", "impl-segment-not-a-record", "call-missing", "facet-undeclared", "facet-unimplemented", "engine-facet-call-not-offered", "functions-not-a-record", "functions-engine-unknown", "function-missing", "function-undeclared", "function-not-a-function"];
export type DefinitionRefusalRule = (typeof DEFINITION_REFUSAL_RULES)[number];
/** One way a value is not a provider module record. */
export interface DefinitionRefusal {
  readonly rule: DefinitionRefusalRule;
  /** A JSON Pointer into the record; the empty string is the record itself. */
  readonly pointer: string;
  /**
   * The key, for a record or implementation key the contract does not define, a record key that is missing, an
   * implementation segment that is not a record, an engine the function table names and the manifest does not declare,
   * or a name the table exports and the manifest does not state.
   */
  readonly key?: string;
  /** The call or facet, by its contract name, such as `console.cancel` or `objects.tree`. */
  readonly name?: string;
  /** The contract a record or manifest names, when it has the form `MAJOR.MINOR`. */
  readonly contract?: string;
}
/** Thrown by `defineProvider` with every refusal, its message their sentences. */
export declare class ProviderDefinitionError extends Error {
  readonly refusals: readonly DefinitionRefusal[];
  constructor(refusals: readonly DefinitionRefusal[]);
}
/**
 * Every way `value` is not a provider module record this SDK serves, in the order the record is read: its keys, the
 * two contracts, the manifest's calls, its engines' facets, the implementation, and the function table. A value that is
 * not a plain record of exactly its three keys and, optionally, `functions`, or one built against another contract, is
 * refused without reading further.
 *
 * Every key the check reads is read by its own property descriptor, so a getter is never called: an accessor is
 * refused as `property-not-data`, and nothing under it is read or refused. The check never throws for a value that is
 * not a Proxy.
 */
export declare function checkProviderModule(value: unknown): readonly DefinitionRefusal[];
/**
 * The record a package's entry default-exports, for the manifest it was built with, its implementation and, where the
 * package exports functions its manifest names at the function table's slots, its function table, keyed by engine id
 * and then by name; the record has `functions` exactly where `functions` is passed.
 *
 * The record is frozen. Its manifest is a deep-frozen `structuredClone` of the one passed, so freezing never touches
 * the package's own object, which an import may share; a manifest holding a value JSON cannot hold, such as a function,
 * makes the clone throw its `DataCloneError`. The implementation, its `console`, and its `objects`, `maintenance`,
 * `monitoring`, `testConnection` and `agent`, where it has them, are frozen in place, and so are the function table and
 * each engine's table in it, so the functions the check read are the ones the host calls.
 *
 * @throws {ProviderDefinitionError} With every refusal `checkProviderModule` answers, before anything is cloned or
 * frozen.
 */
export declare function defineProvider<Handle>(manifest: unknown, impl: ProviderImpl<Handle>, functions?: ProviderFunctions): ProviderModule;
/**
 * A refusal in one sentence for people, naming where it is and, for a key, which, each quoted as a JSON string so the
 * sentence stays one line; never a value of the manifest or the implementation.
 */
export declare function definitionRefusalSentence(refusal: DefinitionRefusal): string;
/**
 * Whether `value` is a statement timeout a host may hand an open (`OpenContext.statementTimeoutMs`): a whole number of
 * milliseconds from 1 to the longest delay a timer waits. The one check of that range: the testing kit's open context
 * frame refuses any other value, and Studio's host raises one as a host defect before a package's open is called, so
 * zero, a fraction or NaN never reaches a package.
 */
export declare function isStatementTimeout(value: unknown): value is number;
/** How long a cleanup call may take: a close, or the cancel a stopped wait sends. */
export declare const CLEANUP_DEADLINE_MS = 10000;
/**
 * How long the host waits for an open of an engine whose manifest leaves `connection.connectBudgetMs` out, and for
 * its Test connection, in milliseconds from the open's start. An engine
 * states its own budget there when its connect takes longer.
 */
export declare const DEFAULT_CONNECT_BUDGET_MS = 70000;
/**
 * The signal a host passes in a call's context: aborted at `deadline` with a DOMException named `TimeoutError`, or with
 * `caller`'s own reason when `caller` aborts first. A deadline already past answers a signal already aborted, and a
 * caller already aborted answers its reason.
 *
 * @throws {RangeError} For a deadline that is not a finite number, or one further ahead than a timer waits, both host
 * defects, before any signal is built.
 */
export declare function deadlineSignal(deadline: number, caller?: AbortSignal): AbortSignal;
/**
 * A cleanup call's own context: a deadline `CLEANUP_DEADLINE_MS` after now, a signal that aborts only at it, never one
 * that already aborted, and `env`, the reader of the call it cleans up after, by reference, with `socketEgress`, that
 * call's socket egress service, by reference where it is given, and `studioVersion`, that call's Studio version, where
 * it is given; a context without either carries none.
 */
export declare function cleanupContext(env: EnvReader, socketEgress?: SocketEgress, studioVersion?: string): CallContext;
/**
 * Why a call with the context `ctx` must not start: `call-deadline-passed` at `/deadline` when `Date.now()` has reached
 * the deadline, then `call-signal-aborted` at `/signal` when the signal has aborted; none when the call may start.
 *
 * @throws {RangeError} For a deadline that is not a finite number, a host defect.
 */
export declare function checkCallStart(ctx: Pick<CallContext, "deadline" | "signal">): readonly CallRefusal[];
/** What an answer the host stopped waiting for came to: its value, or its error, each by reference. */
export type LateOutcome<T> = {
  readonly kind: "answered";
  readonly value: T;
} | {
  readonly kind: "failed";
  readonly error: unknown;
};
/**
 * The host's wait on `answer`, a provider's answer, ended by `signal`.
 *
 * When `answer` settles first, the wait settles the same way, a rejection with the same error, and its listener on
 * `signal` is removed, so a long-lived signal gathers none. When `signal` aborts first, or had aborted already, the
 * wait rejects with the signal's reason at once, and `answer` keeps a handler for its value and for its error that
 * calls `late` once with its outcome, by reference. The host's `late` closes what a late answer handed over and logs a late
 * failure. A `late` that throws is a host defect, and its error is a detached rejection.
 */
export declare function awaitWithin<T>(answer: Promise<T>, signal: AbortSignal, late: (outcome: LateOutcome<T>) => void): Promise<T>;
/**
 * What a check answers of an answer: the answer itself, by reference, typed as the form the check read it as, where it
 * refuses nothing, and only its refusals, never the answer, where it refuses any.
 */
export type AnswerCheck<Answer> = {
  readonly kind: "read";
  readonly answer: Answer;
} | {
  readonly kind: "refused";
  readonly refusals: readonly CallRefusal[];
};
/**
 * The most items each list of an answer may hold, by the member that holds it: a list longer
 * than its bound is refused at the list before any of its items is read. A list of a database's containers, objects,
 * details or tables, or a maintenance run's rows, may hold 2^20 items, and every other list, one within an answer, an
 * object or a path, 2^16. A `describeMany` request that sends a `limit` bounds its `details` by that limit instead, and
 * a slow queries or active sessions panel request its list by its `limit`, which `checkMonitoringPanelRequest` holds
 * to at most the bound here, so their bounds here are a health answer's and the most a panel's limit may be.
 * An index's `columns`, of an object or of an index statistics row, takes the bound of `columns`, and the index
 * statistics panel's list the bound of `indexes`, and an object edit outcome's `lost` the bound of `consequences`.
 * An overview's `metrics` are cards a person reads at a glance, so at most 12.
 * A key scan page's `keys` is bounded by its request's count, and by `keys` here only under a shape whose count is a
 * hint. A foreign key's `referencedPath` names one object, of at most two container levels, the most an engine's
 * manifest declares (`containerLevels`), and its name, so it holds at most three segments.
 */
export declare const ANSWER_LIST_MAX: Readonly<{
  results: 65536;
  warnings: 65536;
  columns: 65536;
  containers: 1048576;
  path: 65536;
  referencedPath: 3;
  kinds: 65536;
  objects: 1048576;
  readRanges: 65536;
  indexes: 65536;
  foreignKeys: 65536;
  exclusionConstraints: 65536;
  details: 1048576;
  slowQueries: 65536;
  activeSessions: 65536;
  tables: 1048576;
  storage: 65536;
  rows: 1048576;
  fields: 65536;
  facts: 65536;
  provenLoss: 65536;
  steps: 65536;
  segments: 65536;
  arguments: 65536;
  trailing: 65536;
  session: 65536;
  consequences: 65536;
  keys: 65536;
  metrics: 12;
  stats: 64;
}>;
/** The most UTF-16 code units each text of an overview metric may hold, as `String.length` counts them. */
export declare const OVERVIEW_METRIC_TEXT_MAX: Readonly<{
  id: 64;
  label: 64;
  value: 128;
  detail: 512;
}>;
/** The bounds of a statement figure's texts, in UTF-16 code units, as `OVERVIEW_METRIC_TEXT_MAX` counts an overview's. */
export declare const STAT_TEXT_MAX: Readonly<{
  key: 64;
  label: 120;
  value: 120;
  unit: 16;
  hint: 240;
}>;
/**
 * `answer`, what a console execute answered, read where the host reads it (`executeAnswerRefusals`): the answer itself,
 * typed as the SDK's `ExecuteAnswer`, where no member the host reads here is refused, and the refusals otherwise. The
 * members it does not read are read where the module's docblock says. Never throws.
 */
export declare function checkExecuteAnswer(answer: unknown): AnswerCheck<ExecuteAnswer>;
/**
 * `answer`, what an `objects.tree` call answered `request`, read against its action's form (`treeAnswerRefusals`):
 * the answer itself, typed as that form (`TreeAnswerOf`), where nothing is refused, and the refusals otherwise. Never
 * throws.
 */
export declare function checkTreeAnswer<R extends TreeRequest>(request: R, answer: unknown): AnswerCheck<TreeAnswerOf<R["action"]>>;
/**
 * `answer`, what an `objects.source` call answered `request`, read against the SDK's closed source document
 * (`sourceAnswerRefusals`): the answer itself, typed as `ObjectSourceDocument`, where nothing is refused, and the
 * refusals otherwise. A text past `SOURCE_CHARACTER_LIMIT` is read, not refused: `boundSourceAnswer` cuts it. Never
 * throws.
 */
export declare function checkSourceAnswer(request: SourceRequest, answer: unknown): AnswerCheck<ObjectSourceDocument>;
/**
 * `answer`, what a `monitoring.panel` call answered `request`, read against its panel's form: the
 * answer itself, typed as the SDK's `MonitoringPanelAnswer`, where nothing is refused, and its refusals as
 * `panel-answer-unreadable` otherwise: a plain record whose one key is the request's panel, another key named, holding
 * that panel's member closed over the SDK's monitoring types, every count a non-negative safe integer, every time,
 * ratio and rate a finite non-negative number, an overview metric's number any finite one, every date a valid `Date`,
 * and the slow queries and the sessions at most the request's `limit` long, a limit `checkMonitoringPanelRequest`
 * admitted before the call. An answer to a request whose panel is outside the vocabulary, which that check refuses
 * before any call, is refused at the top level. Never throws.
 */
export declare function checkPanelAnswer(request: MonitoringPanelRequest, answer: unknown): AnswerCheck<MonitoringPanelAnswer>;
/**
 * `answer`, what a `monitoring.poolStats` call answered, read as the SDK's `PoolStats` closed, every member a count:
 * the answer itself, typed, where nothing is refused, and its refusals as `pool-stats-answer-unreadable` otherwise.
 * Never throws.
 */
export declare function checkPoolStatsAnswer(answer: unknown): AnswerCheck<PoolStats>;
/**
 * `answer`, what a `health` call answered, read as the SDK's `HealthInfo` closed, its slow queries and its sessions
 * closed too: the answer itself, typed, where nothing is refused, and its refusals as `health-answer-unreadable`
 * otherwise. Never throws.
 */
export declare function checkHealthAnswer(answer: unknown): AnswerCheck<HealthInfo>;
/**
 * `answer`, what a `maintenance.run` call answered, read as the SDK's `MaintenanceRunAnswer` closed: the answer itself,
 * typed, where nothing is refused, and its refusals as `maintenance-run-answer-unreadable` otherwise. Its members are
 * read in the answer's order, its rows last: rows with no fields are refused at `/fields`, unless the fields were
 * already refused there, behind an accessor, so a member is refused once, and each row is read (`rowForm`) against the
 * answer's fields where they were read whole as a list of text, since a key can be named outside them only then. Never
 * throws.
 */
export declare function checkMaintenanceRunAnswer(answer: unknown): AnswerCheck<MaintenanceRunAnswer>;
/**
 * `answer`, what a `maintenance.preview` call answered, read as the SDK's `MaintenancePreview` closed, its facts closed
 * too: the answer itself, typed, where nothing is refused, and its refusals as `maintenance-preview-answer-unreadable`
 * otherwise. Never throws.
 */
export declare function checkMaintenancePreviewAnswer(answer: unknown): AnswerCheck<MaintenancePreview>;
/**
 * `answer`, what a `console.cancel` call answered, read as the SDK's `CancelAnswer` closed, its `cancelled` a boolean:
 * the answer itself, typed, where nothing is refused, and its refusals as `cancel-answer-unreadable` otherwise. Never
 * throws.
 */
export declare function checkCancelAnswer(answer: unknown): AnswerCheck<CancelAnswer>;
/**
 * `answer`, what a `console.endScope` call answered, read as the SDK's `EndScopeAnswer` closed, its `openTransaction`
 * `none` or `rolled-back`: the answer itself, typed, where nothing is refused, and its refusals as
 * `end-scope-answer-unreadable` otherwise. Never throws.
 */
export declare function checkEndScopeAnswer(answer: unknown): AnswerCheck<EndScopeAnswer>;
/**
 * The most characters an opaque key scan cursor holds: 2^17, which is 128 KiB of ASCII on the wire, so a package can
 * refuse to write a cursor Studio would refuse. It can be raised later, never lowered.
 */
export declare const KEY_SCAN_OPAQUE_CURSOR_MAX_LENGTH = 131072;
/**
 * Whether `cursor` is a cursor in `shape`'s spelling (`KEY_SCAN_CURSORS`), the one reading of a key scan cursor that
 * `checkKeyScanRequest` and `checkKeyScanAnswer` share, and that a caller of the session reads to refuse a cursor in
 * its own words before the call.
 */
export declare function isKeyScanCursor(shape: KeyScanShape, cursor: unknown): cursor is string;
/**
 * `answer`, what an `objects.keyScan` call answered `request` under `shape`, read against its request and the shape
 * (`keyScanAnswerRefusals`): the answer itself, typed as `KeyScanAnswer`, where nothing is refused, and the refusals
 * otherwise. Never throws.
 */
export declare function checkKeyScanAnswer(request: KeyScanRequest, shape: KeyScanShape, answer: unknown): AnswerCheck<KeyScanAnswer>;
/**
 * `answer`, what an `objects.content` call answered `request`, read against the form of the request's action: the
 * check's own frozen record of the values it read, where nothing is refused, so nothing the package keeps a reference to
 * is read after it, and the refusals otherwise, each `content-answer-unreadable` at a pointer into the answer.
 *
 * A stat: exactly `unavailable`, a sentence read as a source part's (`sentenceForm`), where it has one; otherwise
 * exactly `size`, a count, `revision` and `fileName`, each a text within its `CONTENT_TEXT_MAX`, and `mediaType`, such a
 * text or null. A read: exactly `changed`, true, where it has one; otherwise exactly `bytes`, of the request's range (`contentRangeBytes`), no more and no less, since
 * the request carries the object's size and so says where its end may cut the range. The bytes are a plain copy: JavaScript
 * cannot freeze them, so they are the caller's alone rather than frozen. A getter is refused, never called, and no
 * refusal carries a value. Never throws.
 */
export declare function checkContentAnswer<R extends ContentRequest>(request: R, answer: unknown): AnswerCheck<ContentAnswerOf<R["action"]>>;
/**
 * `answer`, what an `objects.upload` call answered `request`, read against the form of the request's action: the check's
 * own frozen record of the values it read, frozen at every depth, where nothing is refused, so nothing the package keeps
 * a reference to is read after it, and the refusals otherwise, each at a pointer into the answer, by the rule
 * of the request's action: `upload-write-answer-unreadable` of a whole and a finish, `upload-begin-answer-unreadable` of
 * a begin and `upload-answer-unreadable` of the others.
 *
 * A look: exactly `refused`, a sentence, where it has one; otherwise exactly `there`, null or exactly a size, a revision
 * and a `replaced` sentence. A whole and a finish: exactly `changed`, true, where it has one; otherwise exactly
 * `unconfirmed`, a sentence, where it has one; otherwise exactly `size`,
 * the bytes the request put, no more and no less, and at most `UPLOAD_NOTICES_MAX` `notices`. A begin: exactly
 * `changed`, or exactly `upload`, a text. A part: exactly `receipt`, a text. An abort: exactly `aborted`, true. A getter
 * is refused, never called, and no refusal carries a value. Never throws.
 */
export declare function checkUploadAnswer<R extends UploadRequest>(request: R, answer: unknown): AnswerCheck<UploadAnswerOf<R["action"]>>;
/**
 * The most columns an agent reading answers: room for a curated reading's own result, whose columns its package fixes,
 * far past the widest one written so far.
 */
export declare const AGENT_READING_COLUMNS_MAX = 256;
/**
 * `answer`, what an `agent.reading` call answered for `request`, a request of the curated reading `reading`, read as
 * the SDK's `AgentReadingAnswer` closed, as `agent-reading-answer-unreadable` at a pointer into the answer: a plain
 * record, refused at the top level otherwise; its own data `kind` one of the three, refused at `/kind` otherwise, with
 * nothing more read; then the record closed over its arm's members. `refused`: a `code` one of the codes the reading's
 * refusals state, compared by equality so an inherited name is none, answered as the check's own frozen record of the
 * code and `refusal`, the reading's row for it, by reference, never as the package's object. `rows`: its columns (`readingColumnsForm`), and,
 * where they were read with no refusal, its rows, an own data array whose length is read once and refused at `/rows`
 * where it is no count; a length past the request's `maxRows` is no refusal but the reading's `over-ceiling`, answered
 * as Studio's own frozen copy before any row is read, so a package may answer more rows than asked and its rows are
 * never read; within it, each row in order (`readingRowForm`, one cell for each column), the first hole refused at its
 * index and ending the list, and no own key but its indexes and `length`. Otherwise the answer itself, by reference,
 * where nothing is refused, and its refusals where any is. Never throws.
 */
export declare function checkAgentReadingAnswer(reading: ComposedAgentCuratedReading, request: AgentReadingRequest, answer: unknown): AnswerCheck<DeclaredAgentReadingAnswer>;
/** One caution an open named: the engine's declaration of it, by reference, and the counts the open answered. */
export interface NamedCaution {
  readonly caution: Caution;
  /** The open's value of each value the caution declares, by its name; empty for a caution that declares none. */
  readonly values: Readonly<Record<string, number>>;
}
/** What `checkOpenCautions` answers: the named cautions in the answer's order, or the refusals. */
export type OpenCautionsCheck = {
  readonly kind: "named";
  readonly named: readonly NamedCaution[];
} | {
  readonly kind: "refused";
  readonly refusals: readonly CallRefusal[];
};
/**
 * `answered`, an open answer's `cautions`, read against `declared`, the cautions its engine declares (none where
 * undefined): an own data array, refused at `/cautions` otherwise, whose length is read once and refused there where it
 * is no count or longer than `declared`, before any item is read; then each index in order, a hole or an accessor
 * refused at it, each item a plain record of `id` and, where its caution declares values, `values`: a key other than
 * those two refused by name; an `id` that is missing, an accessor, no text, no declared caution's or one an earlier item
 * named, refused at `/cautions/<i>/id`; and its counts read by `countsOf`. Never throws.
 */
export declare function checkOpenCautions(declared: readonly Caution[] | undefined, answered: unknown): OpenCautionsCheck;
/**
 * The text of `named`, as Test Connection shows it: its caution's `sentenceOne` where the caution declares exactly one
 * value, a count, and that count is 1, and its `sentence` otherwise, each slot `{name}` written as its count in decimal
 * digits with no grouping.
 *
 * @throws {TypeError} For a slot whose value `named` does not hold: the validator admits no slot its caution does not
 * declare and `checkOpenCautions` answers every declared value, so only a caller that built `named` itself reaches it.
 */
export declare function cautionText(named: NamedCaution): string;
/**
 * `value`, with every plain object and array it holds frozen in place, at every depth; a `Uint8Array` and a valid `Date`
 * are left as they are, and a primitive is returned as it is. Nothing is frozen when anything is refused.
 *
 * @throws {TypeError} For any other object, a function, an invalid `Date`, an accessor property or a symbol-keyed
 * property, naming its JSON Pointer.
 */
export declare function freezeData<T>(value: T): T;
/**
 * `ctx`, frozen in place: every member but `signal`, `env`, `socketEgress`, `readAllowance` and `metadataEgress` as
 * `freezeData` freezes it, then the context record itself. Those five are left exactly as they are. Nothing is frozen when anything is
 * refused.
 *
 * @throws {TypeError} For a symbol-keyed property of the context, or a member that is an accessor or holds what
 * `freezeData` refuses, naming its JSON Pointer.
 */
export declare function freezeContext<C extends CallContext>(ctx: C): C;
/**
 * What one column may hold. `name`: a name the store keeps for an object of its own (a collection, a property, a
 * shard, a node, a status or a version), printable, 1 to 512 characters. `count`: a non-negative safe integer.
 * `flag`: true or false.
 */
export type MetadataKind = "name" | "count" | "flag";
/** One column as a capability states it: its name in the answer and the kind of fact it holds. */
export interface MetadataColumn {
  readonly column: string;
  readonly kind: MetadataKind;
}
/** One column as a provider reads it: the declaration, and where in one source the fact sits. */
export interface MetadataField<Source> extends MetadataColumn {
  readonly read: (source: Source) => unknown;
  /** The column may be absent from a source, read as undefined or null; it is answered as null. */
  readonly optional?: true;
}
/** A metadata operation's typed output projection: its columns, in the order the answer gives them. */
export type MetadataProjection<Source> = readonly MetadataField<Source>[];
/** What `ProviderCapabilities.metadataOnly` states: per permitted operation, its columns and their kinds. */
export type MetadataOnlyDeclaration = Readonly<Record<string, readonly MetadataColumn[]>>;
/** A projected cell: never anything but a name, a count, a flag or null. */
export type MetadataCell = string | number | boolean | null;
export interface MetadataRows {
  readonly fields: string[];
  readonly rows: Record<string, MetadataCell>[];
}
/** A cell that does not fit its declared kind; the message names the column and the kind, never the value. */
export declare class MetadataProjectionError extends Error {
  readonly column: string;
  readonly kind: MetadataKind;
  constructor(column: string, kind: MetadataKind);
}
/** The rows of `sources` under `projection`: the declared columns only, each cell checked against its kind. */
export declare function projectMetadata<Source>(projection: MetadataProjection<Source>, sources: readonly Source[]): MetadataRows;
/** The capability's statement of `projections`: every operation's columns and kinds, without the readers. */
export declare function declareMetadataOnly(projections: Readonly<Record<string, MetadataProjection<never>>>): MetadataOnlyDeclaration;
/**
 * The stated operation `results`, an execute answer's result list that `checkExecuteAnswer` admitted, answers: the
 * first of `operations`, in declaration order, whose columns are the first result's column names, same count and same
 * order. A list with no first result is refused at `/results`, and a first result whose columns are no stated
 * operation's at `/results/0/columns`, never naming a column the answer wrote. Every member is read by its own data
 * descriptor, and a column name only when some operation states as many columns as the result has, so at most the
 * longest operation's column count of names is read. Never throws.
 */
export declare function checkMetadataOnlyColumns(operations: readonly MetadataOnlyOperation[], results: readonly unknown[]): AnswerCheck<MetadataOnlyOperation>;
/**
 * `rows`, a pumped page of an answer held to `operation` (`checkMetadataOnlyColumns`), read cell by cell: each of the
 * operation's columns of each row read once by its own data descriptor, never through a `get` and never descending
 * into the cell, so rows that share one array cost what distinct rows cost. The first cell that is a hole, an
 * accessor, or neither null nor of its column's kind refuses the whole page at `/rows/<row>/<column>`, naming the
 * declared column; otherwise the page is answered as fresh frozen rows of the cells read. Never throws.
 */
export declare function checkMetadataOnlyRows(operation: MetadataOnlyOperation, rows: readonly (readonly unknown[])[]): AnswerCheck<readonly (readonly MetadataCell[])[]>;
/** Why a page ended: the source had no row left, the page held its rows, or it held its bytes. */
export declare const PAGE_ENDS: readonly ["done", "row-limit", "byte-limit"];
export type PageEnd = (typeof PAGE_ENDS)[number];
/** One page of a result, as the pump assembled it. */
export interface Page {
  readonly rows: readonly (readonly unknown[])[];
  /** The sum of the rows' sizes, each as wide as the result was with its batch. */
  readonly bytes: number;
  readonly end: PageEnd;
  /**
   * The columns the page's rows brought (`RowBatch.newColumns`), which come after the source's own; absent where they
   * brought none. A row of a batch before one of them lacks it.
   */
  readonly newColumns?: readonly Column[];
  /** What the source said as it closed; absent where it said nothing. */
  readonly sourceEnd?: SourceEnd;
}
/** One page of a result whose rows were handed on as they were read: a page, with a count in the place of its rows. */
export interface PumpedRows extends Omit<Page, "rows"> {
  readonly rows: number;
}
/** What the pump may take into one page. The host passes `PAGE_MAX_BYTES` and `BATCH_MAX_BYTES`. */
export interface PumpLimits {
  readonly maxRows: number;
  readonly maxBytes: number;
  readonly batchMaxBytes: number;
}
/**
 * One page of `source`, pulled one batch at a time and cut by size, the rows of each batch handed to `take` in their
 * order, with what they take of the page's bytes and the columns they bring (`RowBatch.newColumns`), before the next
 * pull and kept by nobody else, so a page takes no more room than `take` makes of it. A batch that adds no row is not
 * handed on, and what `take` throws ends the page as a failure to pull does.
 *
 * Each pull asks for no more than the page has left, `limits.batchMaxBytes` at most, and the limit object it passes is
 * frozen, with a new measure of the pump's own for that pull, which stops at `limits.maxBytes`, and says that the pump
 * reads the size of a row still to come. Every batch is read
 * defensively and measured, each row once: a row the source sized with the pull's measure has the size that measure
 * recorded for that same array, and any other row is measured by the pump. Once the batch is read the pull's measure
 * drops its records and throws if called again. A batch a source should not have answered is refused by name, as is a
 * row larger than the whole page. A batch without a row that says the size of the next one (`RowBatch.nextRowBytes`) is
 * pulled again, once. The page ends when the source is done, when it holds `limits.maxRows` rows, or when it holds
 * `limits.maxBytes` bytes or the next row would not fit.
 *
 * The source's `sparseRows` is read once, before the first pull, by its own data descriptor, so a getter is never
 * called: only an own data `true` measures an absent cell as `null` (`encodedSparseRowLengthWithin`); any other source
 * is measured by `encodedLengthWithin`, which refuses an `undefined` cell.
 *
 * `ctx` is the context of the execute call that answered the source, whose deadline and signal every pull runs under:
 * before each pull the pump refuses, as `checkCallStart` does, a call whose deadline has passed or whose signal has
 * aborted, so no batch is pulled after either. A pull already in flight is not raced here: the host bounds its wait on
 * the whole call with `awaitWithin`.
 *
 * The source is closed exactly once, on every path, and what it says as it closes is read by `checkSourceEnd`. A step's
 * failure is thrown after the close; when the close fails too, an `AggregateError` holds both, the step's first, with
 * the close's as its cause, and a close that fails after a good page throws its error.
 *
 * @throws {RangeError} For a limit that is not a positive safe integer, or a deadline that is not a finite number, a
 * host defect, before any pull.
 * @throws {CallRefusalError} For a batch a source should not have answered, a close that answers what no source says,
 * or a pull that would start after the call's deadline passed or its signal aborted, the signal's reason as its cause.
 */
export declare function pumpRows(source: ResultSource, limits: PumpLimits, ctx: Pick<CallContext, "deadline" | "signal">, take: (rows: readonly (readonly unknown[])[], bytes: number, newColumns: readonly Column[]) => void): Promise<PumpedRows>;
/**
 * `pumpRows` that keeps the rows it is handed: one page of `source` with its rows as values, in the order they came.
 *
 * @throws What `pumpRows` throws.
 */
export declare function pumpPage(source: ResultSource, limits: PumpLimits, ctx: Pick<CallContext, "deadline" | "signal">): Promise<Page>;
/** The bytes a row queue holds before it makes its driver wait: a quarter of a batch. */
export declare const ROW_QUEUE_BYTES: number;
/** The rows a row queue holds before it makes its driver wait, however small they are. */
export declare const ROW_QUEUE_ROWS = 10000;
/**
 * The most one statement reads on a connection that is used again; one that read more is closed once its statement and
 * a transaction open on it ended. A server that sends a result without being asked for more fills the connection's
 * receive buffer while the driver waits. The kernel counts that buffer as the memory of Studio's container, and grows it
 * with what the connection has read, to 32 MiB on a current Linux. So a result that waits on a connection that read much
 * before takes that much at once, and on a new one little.
 */
export declare const CONNECTION_REUSE_MAX_BYTES: number;
/** A result still being read. */
export interface RowReader {
  /**
   * The rows that follow the ones answered before, as many as the reader comes by at once, at least one unless it is
   * `done`, which says that none is left after these, or says the size of the next (`nextRowBytes`). It is not called
   * again once it was done, nor before it has answered.
   */
  read(): Promise<RowBatch>;
  /**
   * The places of the columns in which a row read so far has its documents and lists as their text, since it has too many
   * items (`staysText`). The source says it with its end, of the rows it answered (`staysTextWarning`).
   */
  readonly textPlaces?: ReadonlySet<number>;
  /** Ends the result as `ResultSource.close` does, and says what that says. */
  close(): Promise<SourceEnd | void>;
}
/** What a source states of itself beside its columns. */
export type StatedOfSource = Pick<ResultSource, "rowCount" | "sparseRows" | "runsWhole" | "jsonTexts">;
/**
 * A result source over the rows `reader` answers, with what `stated` says of them. Each `next` answers the rows that
 * follow, at most `limit.maxRows` of them and at most `limit.maxBytes` of their size as `limit.measure` counts it,
 * except that a row larger than that comes alone. It answers from the rows it holds, and reads the next ones only when
 * it holds none, so a batch is smaller than its limit where the reader's rows are. The columns a read adds are said with
 * the first batch of its rows, and the size of the row after them with the last where the pull asks for it. A pull that
 * does not is answered the row itself where nothing stands before it. Its close says an end, an empty one where the
 * reader has nothing to say, since the rows were still coming when `execute` answered, and in which columns a row it
 * answered has its documents and lists as text (`RowReader.textPlaces`).
 */
export declare function readerSource(columns: readonly Column[], reader: RowReader, stated?: StatedOfSource): ResultSource;
/** How a row queue drives the driver that fills it. */
export interface RowFlow {
  /** Makes the driver wait: no row after the ones already on their way. */
  pause(): void;
  /** Lets the driver go on. It may hand over, before it answers, the rows and the end it had already come by. */
  resume(): void;
}
/** The rows of a driver that pushes them, held until they are read. */
export interface RowQueue {
  /** Whether the result ended, so the rows held are the last. */
  readonly ended: boolean;
  /** Takes `row`, which came as `bytes` bytes, and makes the driver wait where the queue is full with it. */
  push(row: readonly unknown[], bytes: number): void;
  /**
   * Says that the next row takes `bytes` bytes and that none of it needs to be read yet: the driver waits, and goes on
   * once a read asks for that row. For a row that is large by itself (`BATCH_MAX_BYTES` or more), so that the host makes
   * room for it before it is in memory.
   */
  announce(bytes: number): void;
  /** The result ended: no row comes after the ones taken, and a driver made to wait is let go on. */
  end(): void;
  /**
   * The result failed: `error` is the answer to every call waiting and to every read after it, the rows held and any
   * still to come are dropped, and a driver made to wait is let go on.
   */
  fail(error: unknown): void;
  /** Settles once the queue is full or the result `ended`, and takes nothing out. */
  filled(): Promise<void>;
  /**
   * The rows held, once the queue is full or the result `ended`, as `RowReader.read` answers them: every one, or from the
   * first on as many as take `atMost` bytes together, and one at least. Where a row was announced, its size with the last
   * of the rows before it, and it, once it came, with the read after that.
   */
  read(atMost?: number): Promise<RowBatch>;
  /**
   * Drops the rows held and every one to come, lets the driver go on, and settles once the result ended. It throws the
   * failure of a result nobody was told of yet; one that `read` or `filled` threw already is not thrown again.
   */
  discard(): Promise<void>;
}
/** A row queue over the driver `flow` drives, full at `ROW_QUEUE_BYTES` or `ROW_QUEUE_ROWS`. */
export declare function rowQueue(flow: RowFlow): RowQueue;
/** The most parts the documents and lists of one row may have together for values to be made of them. */
export declare const ROW_MAX_PARTS = 250000;
/**
 * Whether the documents and lists of one row, `texts` as the server wrote them, stay those texts: they take 1 MiB or more
 * together and have more than `ROW_MAX_PARTS` parts. It reads JSON, and any text with JSON's strings, brackets and commas.
 */
export declare function staysText(texts: readonly string[]): boolean;
/** A text that is written a piece at a time. */
export interface TextInPieces {
  /** Adds `piece` at its end, unless the text `isTooLong` already. */
  add(piece: string): void;
  /** Whether it is longer than a page can show (`PAGE_MAX_BYTES`), so that what is left of it need not be written. */
  readonly isTooLong: boolean;
  toString(): string;
}
/**
 * The text of a row's document or list whose server sends none, for a package to write where it has more than
 * `ROW_MAX_PARTS` parts: each scalar in it as a piece, and each bracket, comma and key. It takes the memory of its text,
 * and not of all its pieces, which many small strings and the string they are added to take many times.
 */
export declare function textInPieces(): TextInPieces;
/** What a result says of itself where documents and lists in `columns`, their columns' names, stay text. */
export declare function staysTextWarning(columns: readonly string[]): Warning;
/** The most bytes of rows one batch may hold, unless it holds one row. */
export declare const BATCH_MAX_BYTES = 1048576;
/** The most bytes of rows one page may hold. */
export declare const PAGE_MAX_BYTES = 33554432;
/**
 * The size of `row`: the UTF-8 length of `JSON.stringify(encodeValue(row))`, counted without building either.
 *
 * @throws {ValueCodecError} For a cell outside the value codec's domain.
 */
export declare function encodedRowBytes(row: readonly unknown[]): number;
/**
 * The size of `row` as `encodedRowBytes` answers it where it is at most `limit`, and one more than `limit` for a larger
 * row, of which it reads no more than that. For a value that takes more as JSON than it holds in memory, as one with the
 * same object at many places does.
 *
 * @throws {ValueCodecError} For a cell it reads that is outside the value codec's domain.
 */
export declare function encodedRowBytesWithin(row: readonly unknown[], limit: number): number;
/**
 * A result source over `rows`, already in memory: each `next` answers the rows that follow, at most `limit.maxRows` of
 * them and at most `limit.maxBytes` of their size, except that a row larger than `limit.maxBytes` comes alone. The
 * rows are measured with the pull's own measure, `limit.measure`, never copied. The source states that its statement
 * runs whole (`ResultSource.runsWhole`), for it has ended, and does not state sparse rows, so an `undefined` cell is
 * refused by the pump.
 */
export declare function rowsSource(columns: readonly Column[], rows: readonly (readonly unknown[])[], rowCount?: number): ResultSource;
/**
 * `rowsSource` for a result that states sparse rows (`ResultSource.sparseRows`): a row's own cell whose value is
 * `undefined` is a member the row lacks, left out of the row the host answers, and measured as `null`; a `null` cell
 * stays a null member.
 */
export declare function sparseRowsSource(columns: readonly Column[], rows: readonly (readonly unknown[])[], rowCount?: number): ResultSource;
/**
 * Every way `request` sends what `calls` does not take, in request order: a `params` key, of any length, to a session
 * that does not honour `params`; a non-zero offset to one that does not honour `offset`; a `scope` key to one that does
 * not offer `console.endScope`, and one on a statement sent inside a transaction, which runs on the transaction's own
 * session and never in a scope; a `transaction` key to one that does not offer `console.transaction`; a `readOnly` key
 * to one that does not honour `readOnly`; a `plan` key to one that does not honour `plan`. A refusal names
 * the field and a pointer into the request, never a value of it.
 */
export declare function checkExecuteRequest(calls: ComposedCalls, request: ExecuteRequest): readonly CallRefusal[];
/**
 * The refusal of `request` by the read-only policy of the session it is sent to: `readOnlyStatements` is
 * true exactly when the session's open policy has both `readOnly` and `sendsStatements`. A read-only execute to a
 * session that is not one is refused `request-read-only-not-opened`, and a request without `readOnly` to one that is
 * `request-read-only-missing`, so such a session's plain path is never the fallback; both at `/readOnly`, never a value
 * of the request. Whether the session honours the field is `checkExecuteRequest`'s.
 */
export declare function checkReadOnlyRequest(readOnlyStatements: boolean, request: ExecuteRequest): readonly CallRefusal[];
/**
 * The refusal of a call to the console facet `facet` when `calls`, the session's calls, do not offer it, a refinement's
 * narrowing included: one `facet-not-offered` at the facet's pointer into the calls, named by its call name; none when
 * the session offers it.
 */
export declare function checkConsoleFacet(calls: Calls, facet: ConsoleFacet): readonly CallRefusal[];
/**
 * The refusal of a call to the object facet `facet` when `calls`, the session's calls, do not offer it, a refinement's
 * narrowing included: one `facet-not-offered` at the facet's pointer into the calls, named by its call name; none when
 * the session offers it. A facet the calls leave out, which only `keyScan`, `edit`, `content` or `upload` can
 * be, is not offered. The request is the host's own typed object and is not read here.
 */
export declare function checkObjectsFacet(calls: Calls, facet: ObjectsFacet): readonly CallRefusal[];
/**
 * The refusal of a call to the maintenance facet `facet` when `calls`, the session's calls, do not offer it, a
 * refinement's narrowing included: one `facet-not-offered` at the facet's pointer into the calls, named by its call
 * name; none when the session offers it. The request is the host's own typed object and is not read here.
 */
export declare function checkMaintenanceFacet(calls: Calls, facet: MaintenanceFacet): readonly CallRefusal[];
/**
 * The refusal of a call to the monitoring facet `facet` when `calls`, the session's calls, do not offer it, a
 * refinement's narrowing included: one `facet-not-offered` at the facet's pointer into the calls, named by its call
 * name; none when the session offers it. The request is the host's own typed object and is not read here.
 */
export declare function checkMonitoringFacet(calls: Calls, facet: MonitoringFacet): readonly CallRefusal[];
/**
 * The refusal of a call to the Test Connection facet `facet` when `calls`, the session's calls, do not offer it: one
 * `facet-not-offered` at the facet's pointer into the calls, named by its call name; none when the session offers it. A
 * session whose manifest leaves the segment out offers no Test Connection facet.
 */
export declare function checkTestConnectionFacet(calls: Calls, facet: TestConnectionFacet): readonly CallRefusal[];
/**
 * The refusal of a call to the agent facet `facet` when `calls`, the session's calls, do not offer it: one
 * `facet-not-offered` at the facet's pointer into the calls, named by its call name; none when the session offers it.
 * A session whose manifest leaves the segment out offers no agent facet.
 */
export declare function checkAgentFacet(calls: Calls, facet: AgentFacet): readonly CallRefusal[];
/**
 * The refusal of an agent reading on a session `readOnlyStatements` says was not opened under the read-only policy to
 * be sent statements, `policy.readOnly` and `policy.sendsStatements` both true: one
 * `request-reading-session-not-read-only` at the top level of the request; none on such a session. A reading's input
 * is the model's and reaches the engine, so it runs only on the engine's read-only statement session.
 */
export declare function checkAgentReadingSession(readOnlyStatements: boolean): readonly CallRefusal[];
/**
 * The pattern of a DNS label (RFC 1123), the form of an input field of kind `dnsLabel`: 1 to 63 lower-case letters,
 * digits or hyphens, starting and ending with a letter or a digit. Exported as the source text so a host that composes
 * a model-facing schema for such a field states this one pattern rather than a copy of it.
 */
export declare const AGENT_DNS_LABEL_PATTERN = "^[a-z0-9]([-a-z0-9]{0,61}[a-z0-9])?$";
/**
 * Why a value written for a field is no value of it: `not-text`, it is no string; `not-value`, a `dnsLabel` value that
 * is no DNS label, a `text` value that is blank or longer than the field's `maxLength`, or a `request` value that is
 * blank or longer than `REQUEST_FIELD_MAX_CHARACTERS`; `character`, a `text` value holding a code unit of
 * `TEXT_FIELD_REFUSED_UNITS`.
 */
export type FieldValueFault = "not-text" | "not-value" | "character";
/**
 * The one rule of a value the model writes for a field, a curated reading's input field or a recommendation card's
 * leaf, `field`, of `owner` (a phrase naming the reading or the card, read only by the defect's message): undefined
 * where `value` is a value of it, otherwise the first fault in this order: no text (`not-text`); for `dnsLabel` no DNS
 * label (`DNS_LABEL`), for `request` not 1 to `REQUEST_FIELD_MAX_CHARACTERS` UTF-16 code units or blank, and for
 * `text` not 1 to its `maxLength` UTF-16 code units, its length read first, or blank (`not-value`); then, for `text`, a
 * refused code unit (`character`). A request may span lines: it is the language's own request, which no text fills.
 *
 * @throws {Error} Where a `text` field states no `maxLength`: a host defect, since the manifest validator refuses such
 * a field (`agent-reading-field-length-unpaired`, `agent-card-field-length-unpaired`) before any value reaches it.
 */
export declare function fieldValueFault(owner: string, field: Pick<AgentReadingField, "name" | "kind" | "maxLength">, value: unknown): FieldValueFault | undefined;
/**
 * Every way `request`, an agent reading request, asks for what `readings`, the curated readings the session's
 * engine's statement language states (none where it states none), do not take, each read by its own descriptor so no
 * getter is called: a `reading` that is no text naming a stated reading's id is refused
 * `request-reading-not-stated` at `/reading`, and nothing else is read; then its `input`, refused
 * `request-input-value-refused` at `/input` where it is no plain record, otherwise each own key the reading states no
 * field for refused `request-input-key-not-stated` at its pointer, named, and each field the reading states, in its
 * order, refused `request-input-value-refused` at its pointer where it is missing and required, behind an accessor,
 * or present and not a value of the field (`fieldValueFault` answers `not-text` or `not-value`), and a value of a
 * `text` field refused `request-input-character-refused` at its pointer where it holds a character of
 * `TEXT_FIELD_REFUSED_UNITS` (`character`), so the package is never called with one; then `maxRows`, a whole number
 * from 1 to the reading's `rowCeiling`, and `maxBytes`, a positive safe integer, each refused
 * `request-limit-out-of-range` at its pointer, named, otherwise. A refusal names a pointer into the request and, for a
 * key, the key, never a value of the request.
 */
export declare function checkAgentReadingRequest(readings: readonly AgentCuratedReading[] | undefined, request: AgentReadingRequest): readonly CallRefusal[];
/**
 * The refusal of a panel request `panels`, the monitoring panels of the session's engine, does not offer, or whose
 * limit bounds no list: one `request-panel-not-offered` at `/panel` unless the request's `panel` is text naming an own
 * data property of `panels` whose value is `offered`, each read by its descriptor, so a panel the engine declares
 * not-offered, an absent `panel`, one that is no text and one an object inherits, such as `__proto__`, are refused and
 * nothing throws. For an offered slow queries or active sessions panel, whose answer's list is at most the request's
 * `limit` long, one `request-limit-out-of-range` at `/limit`, named `limit`, unless the limit, read by its descriptor,
 * is a whole number from 1 to that list's `ANSWER_LIST_MAX` bound, so an absent limit, an accessor, `NaN`, an infinity
 * and a limit past the bound, which would bound no list or one past every answer's, are refused. None otherwise; no
 * other panel's limit is read. A refusal names the pointer, never a value of the request.
 */
export declare function checkMonitoringPanelRequest(panels: MonitoringPanels, request: MonitoringPanelRequest): readonly CallRefusal[];
/**
 * Every way `request` names what `model`, the object model of the session's engine as the session holds it, composed
 * with each member the declaration may leave out at its absent reading (`composeObjectModel`), does not state, in
 * request order: a `containers` parent longer than the model's container levels, which lists below no level the model
 * states (a parent naming every level is the last level's container and passes); a `count`, `list` or `describeMany`
 * container no path shape of the levels admits (`exact`: every level; `prefixes`: one level up to every level), each
 * refused `request-level-not-stated`; and a `list`, `describe` or `describeMany` kind that is no stated kind's id, refused
 * `request-kind-not-stated`, a kind only the key browser enumerates being stated. A describe's object path is not read:
 * its shape depends on the kind's attachment, which the provider reads. A kind is compared with each stated id, so an
 * inherited name such as `__proto__` is unstated and nothing throws. An action outside the vocabulary, and a parent or
 * container that is not a list, are not read here: they are not a request of this shape, and reading the request's
 * frame refuses them by name. A refusal names a pointer into the request, never a value of it.
 */
export declare function checkTreeRequest(model: ComposedObjectModel, request: TreeRequest): readonly CallRefusal[];
/**
 * Every way `request` names what `model`, the object model of the session's engine, does not state for a source read,
 * in request order. The path: no segment is `request-field-empty`, named `path`; an empty segment is a name and passes;
 * and, for a stated kind the key browser does not enumerate, a path longer than the deepest container path the levels
 * admit (the level count, under either path shape) plus the object's name, plus its parent's for a kind attached to
 * another, is `request-path-not-admitted`, since the path's shape below that bound is the provider's to read. A kind
 * the key browser enumerates is addressed by a path of any depth. The kind: one that is no stated kind's id is
 * `request-kind-not-stated`, and a stated kind whose `hasSource` is false `request-source-not-stated`. A kind is
 * compared with each stated id, so an inherited name such as `__proto__` is unstated and nothing throws. A path that
 * is not a list is not read here: it is not a request of this shape, and reading the request's frame refuses it by
 * name. A refusal names a pointer into the request, never a value of it.
 */
export declare function checkSourceRequest(model: ComposedObjectModel, request: SourceRequest): readonly CallRefusal[];
/**
 * Every way `request`, an object edit request of any action, names what `model`, the object model of the session's
 * engine, does not state for an edit, in request order: its path as a source read's path (`checkSourceRequest`), then
 * a kind that is no stated kind's id, `request-kind-not-stated`, or a stated kind that does not accept source edits,
 * `request-edit-not-stated`. Only the address is read here; an apply's plan is what Studio sealed, and a plan's text is
 * the reader's. A refusal names a pointer into the request, never a value of it.
 */
export declare function checkEditRequest(model: ComposedObjectModel, request: EditRequest): readonly CallRefusal[];
/**
 * Every way `request`, an object content request of either action, names what `model`, the object model of the session's
 * engine, does not state, or holds a member its action does not take, in this order: its path as a source read's path
 * (`checkSourceRequest`); a kind that is no stated kind's id, `request-kind-not-stated`, or a stated kind that has no
 * content, `request-content-not-stated`, either with nothing said of a stat's version; a version in a stat of a kind
 * that states no content versions, `request-content-version-not-stated`, whatever it holds, since a package that reads
 * none would hand over the object as it is now for an old one; and each other member `contentRequestFaults` names,
 * refused `request-content-value-refused` at its pointer, named. A refusal names a pointer into the request and the
 * field, never a value of it.
 */
export declare function checkContentRequest(model: ComposedObjectModel, request: ContentRequest): readonly CallRefusal[];
/**
 * Every way `request`, an object upload request of any action, names what `model`, the object model of the session's
 * engine, does not state, or holds a member its action does not take, in this order: its path as a source read's path
 * (`checkSourceRequest`); a kind that is no stated kind's id, `request-kind-not-stated`, or a stated kind that takes no
 * upload, `request-upload-not-stated`, either with nothing said of its members, whose bounds are the kind's; an action
 * in parts for a kind whose `maxBytes` fits one part, `request-upload-parts-not-stated`, with nothing said of its other
 * members; and otherwise each member that is not what the action takes, then each own key its form does not state
 * (`uploadRequestFaults`), refused `request-upload-value-refused` at its pointer, named. A refusal names a
 * pointer into the request and the field, never a value of it.
 */
export declare function checkUploadRequest(model: ComposedObjectModel, request: UploadRequest): readonly CallRefusal[];
/**
 * Every way `request` asks `shape`, the key scan shape of the session's engine's object model, for a page it does not
 * state, in request order: a cursor that is not text in the shape's spelling (`isKeyScanCursor`: digits under
 * `decimal`, a bounded run of a closed character set under `opaque`), refused
 * `request-cursor-unreadable` at `/cursor`; a pattern sent as anything but non-empty text, refused
 * `request-field-empty` at `/pattern`, named `pattern`, since it names no key (an absent pattern walks every key, and a
 * pattern is never trimmed); and a count that is not a whole number from 1 to the shape's `maxCount`, refused
 * `request-limit-out-of-range` at `/count`, named `count`; and a level that is present as anything but the data value
 * `true`, an accessor included, or sent to a shape that does not state `levels`, refused
 * `request-key-scan-level-not-stated` at `/level` (an absent level asks for the walk of keys, under either shape); and
 * a database that is present as anything but a non-negative safe integer data value, an accessor included, or sent to a
 * shape that does not state `database: "numbered"`, refused `request-key-scan-database-not-stated` at `/database` (an
 * absent database walks the one the session is in, under either shape). Each
 * member is read by its own descriptor, a getter never
 * called and a reading that throws refused at the member, so nothing throws. A refusal names a pointer into the
 * request, never a value of it.
 */
export declare function checkKeyScanRequest(shape: KeyScanShape, request: KeyScanRequest): readonly CallRefusal[];
/**
 * Every way `request` asks `maintenance`, the session's maintenance, for a run it does not offer, in request order: an
 * operation it does not list; an empty `target`, which names nothing; a placement the operation's spec does not offer,
 * a target where it offers no row or no target where it offers no whole database; an empty `container`. An operation
 * its spec places nowhere, `kill`, takes its target from somewhere neither placement describes and passes, as does an
 * operation listed with no spec. A refusal names a pointer into the request, and the field for an empty one, never a
 * value of it.
 */
export declare function checkMaintenanceRunRequest(maintenance: EngineMaintenance, request: MaintenanceRunRequest): readonly CallRefusal[];
/**
 * Every way `request` asks `maintenance`, the session's maintenance, for a preview it does not offer, in request order:
 * an operation it does not list, or one whose spec does not declare a preview on a row, since a preview belongs to a
 * per-row control; an empty `path`, and each name in it that is empty text. A `path` that is not a list is not read
 * here: it is not a request of this shape, and reading the request's frame refuses it by name. A refusal names a
 * pointer into the request, and the field for an empty one, never a value of it.
 */
export declare function checkMaintenancePreviewRequest(maintenance: EngineMaintenance, request: MaintenancePreviewRequest): readonly CallRefusal[];
/**
 * Every way `refine`, what `open` answered beside its handle, is not a refinement of `declared`, the manifest's calls
 * composed (`composeCalls`), in the refinement's own key order: a key a refinement cannot have
 * (`refinement-key-unknown`), a value of the wrong type, an accessor or a repeated field (`refinement-unreadable`), and
 * a value that offers or honours more than `declared` (`refinement-widens`). Its `maintenance` is read for its shape
 * alone, since whether each operation is the engine's is `sessionMaintenance`'s to read, and its `runsStatements` is
 * admitted only as its one value, any other value refused as `refinement-unreadable` at the member. Its `explain` is
 * read for its form alone, an explain format's text or null, since whether the format is one the engine declares is
 * `sessionExplainFormat`'s to read; any other value is refused as `refinement-unreadable` at the member. Its
 * `objectKinds` is read for its form alone, a list of distinct kind ids (`readObjectKinds`), since whether each is one
 * the engine's model states as open-named is `sessionObjectModel`'s to read. Its `transactionalDdl` is admitted only
 * as `"not-guaranteed"`, any other value refused as `refinement-unreadable` at the member. `undefined` is
 * no refinement. Every pointer is rooted at the refinement, and no refusal carries a value of it; a getter is never
 * called.
 */
export declare function checkRefinement(declared: ComposedCalls, refine: unknown): readonly CallRefusal[];
/**
 * Whether `refine`, a refinement `checkRefinement` admitted, states that its session's statements run on the host's own
 * thread: true exactly where it holds `runsStatements` as an own data property of its one value, read by descriptor as
 * the check read it, so a getter is never called. No refinement states nothing.
 */
export declare function runsStatementsOnHostThread(refine: Refinement | undefined): boolean;
/**
 * Whether `refine`, a refinement `checkRefinement` admitted, states that the session cannot guarantee transactional
 * DDL rollback: true exactly where it holds `transactionalDdl` as an own data property of its one value,
 * `"not-guaranteed"`, read by descriptor as the check read it, so a getter is never called. Absence and no refinement
 * answer false, which does not independently assert that transactional DDL is guaranteed.
 */
export declare function transactionalDdlNotGuaranteed(refine: Refinement | undefined): boolean;
/**
 * The explain format `refine`'s session states, against `declared`, the explain formats the session's engine declares
 * (its `editor.explainFormat` and then its `editor.explainFormatAlternatives`, an empty list where it declares none):
 * the format, where it is one of them; null, where the session withdraws Explain; and undefined, where `refine` states
 * none or is no refinement, so the declared format stands. It is read by own descriptor, as `checkRefinement` reads it,
 * so a getter is never called.
 *
 * @throws {CallRefusalError} With `refinement-unreadable` at `/explain` for an accessor or a value that is no format
 * text or null, as `checkRefinement` reads it, and `refinement-widens` at `/explain` for a format `declared` does not
 * list; neither names the value.
 */
/**
 * The explain formats `editor`, an engine declaration's editor facts, declares, in the order a session's refinement is
 * read against them (`sessionExplainFormat`): its `explainFormat`, then each of its `explainFormatAlternatives`; an
 * empty list where it leaves its explain format out. Each member it leaves out is read at its absent reading
 * (`absentReading`). Frozen.
 */
export declare function declaredExplainFormats(editor: Pick<EngineDeclaration["editor"], "explainFormat" | "explainFormatAlternatives">): readonly string[];
export declare function sessionExplainFormat(declared: readonly string[], refine: Refinement | undefined): string | null | undefined;
/**
 * The object model of `refine`'s session: `declared`, the model its engine states, composed (`composeObjectModel`),
 * with each kind its open names (`objectKinds`) moved from the kinds served only where an open names them
 * (`openNamedKinds`) to the end of the kinds it serves (`objectKinds`), in declaration order, frozen. A refinement that
 * names no kind, or no refinement, answers `declared` itself, so a session of an engine whose servers all have the same
 * kinds holds the engine's model. It is read by own descriptor, as `checkRefinement` reads it, so a getter is never
 * called.
 *
 * @throws {CallRefusalError} With `refinement-unreadable` at `/objectKinds` for an accessor or a value that is no list
 * of distinct kind ids, or at an item that is no kind id, as `checkRefinement` reads it, and `refinement-widens` at each
 * item naming a kind `declared` does not state as open-named, or at every item where the engine states no model;
 * neither names the value.
 */
export declare function sessionObjectModel(declared: ComposedObjectModel | undefined, refine: Refinement | undefined): ComposedObjectModel | undefined;
/**
 * The session's maintenance: `declared`, the maintenance of the engine the session was opened as, narrowed by the
 * placements `refine` says its server accepts, frozen at every depth; `declared` is left as it is.
 *
 * An operation the narrowing names keeps a placement only where both its spec and the narrowing say true, and one left
 * with none leaves both lists, `kill` among them; every other member of a spec, and every operation the narrowing does
 * not name, stays as declared. So the narrowing only withdraws, as Studio's `narrowMaintenance` reads a connected
 * provider's measurement. A refinement without `maintenance`, or no refinement, answers the declaration.
 *
 * @throws {CallRefusalError} With every refusal of the narrowing: its shape, as `checkRefinement` reads it, and each
 * operation the engine does not list, as `refinement-widens`.
 */
export declare function sessionMaintenance(declared: EngineMaintenance, refine: Refinement | undefined): EngineMaintenance;
/**
 * The session's calls: `declared`, the manifest's calls composed (`composeCalls` in ../manifest/compose.ts), narrowed
 * by `refine`, frozen at every depth. `declared` is left as it is. A key the refinement leaves out keeps the declared
 * value, and the statement sessions execute serves are the declared ones (`executeSessions`), and so are the Test
 * Connection segment (`testConnectionSegment`) and the agent segment (`agentSegment`).
 *
 * @throws {CallRefusalError} With every refusal `checkRefinement` answers, for a refinement it does not admit.
 */
export declare function sessionCalls(declared: ComposedCalls, refine: Refinement | undefined): ComposedCalls;
/**
 * The most UTF-16 code units one part's text, or one sentence of a source document, holds: a text past it is cut by
 * `boundSourceAnswer`, and a sentence past it is refused, since no mark can state its cut.
 */
export declare const SOURCE_CHARACTER_LIMIT = 1000000;
/**
 * The most parts one source document holds. The largest document a shipped engine answers has four parts (an object
 * store's object), so the bound is twice it: no correct provider reaches it, and a document past it is refused, since
 * no mark can state a cut part.
 */
export declare const SOURCE_PART_LIMIT = 8;
/** The one sentence a source text cut at `limit` characters is marked with. */
export declare function sourceBoundTruncationReason(limit: number): string;
/**
 * `text` under the bound `limit`: the text itself, never marked, where it fits or no bound is given, and otherwise its
 * first `limit` code units, marked with `limit` and `sourceBoundTruncationReason`. A cut that would end between the two
 * halves of a surrogate pair drops the pair whole, so the text never ends in half a character; the mark still names
 * `limit`, the bound that was asked for.
 */
export declare function applySourceBound(text: string, limit: number | undefined): {
  readonly text: string;
  readonly truncated?: {
    readonly limit: number;
    readonly reason: string;
  };
};
/**
 * `value`, which JSON can write, as JSON text: indented by two where that takes at most `limit` UTF-16 code units, and
 * on one line where it would take more. The indentation is counted before it is written, since a small value nested
 * deeply takes many times its own size with it. The text on one line may itself be longer than `limit`: it is not cut
 * here, so its caller bounds it, with `applySourceBound` or a sentence in its place.
 */
export declare function indentedJson(value: unknown, limit?: number): string;
/**
 * `document`, an answer `checkSourceAnswer` read, cut to the source bounds: a new document whose readable parts
 * past `SOURCE_CHARACTER_LIMIT` are cut and marked (`boundPart`), each part without the members it holds with no value
 * (`definedPart`), and whose other parts, its path and its kind are the answer's own, by reference. Only a text is
 * cut: a document of more parts than `SOURCE_PART_LIMIT`, or with a sentence past the character bound, is refused by
 * the answer check, since no mark can state those cuts. The answer is never mutated.
 */
export declare function boundSourceAnswer(document: ObjectSourceDocument): ObjectSourceDocument;
/** The most cautions one check answers: the bound of the cautions an engine declares. */
export declare const CHECK_CAUTIONS_MAX = 16;
/**
 * The longest caution text a check answers, in UTF-16 code units: room for a caution that names a server's objects,
 * each quoted and escaped, of which the longest a legacy check writes was measured at 2,569 code units.
 */
export declare const CHECK_CAUTION_TEXT_MAX = 4096;
/**
 * How long, in milliseconds, Studio waits for a Test Connection check, from the moment it calls it, at most: the
 * check's `ctx.deadline` is the earlier of this bound and the test's own deadline. A check sizes its own probes by it.
 */
export declare const TEST_CONNECTION_CHECK_BUDGET_MS = 15000;
/**
 * `answer`, what a Test Connection check answered, read against the form: a plain record of exactly one own data key,
 * `cautions`, any other key refused by name; an own data array, refused at `/cautions` otherwise, whose length is read
 * once and refused there where it is no count or past `CHECK_CAUTIONS_MAX`, before any item is read; then each index in
 * order, the first hole refused at it and ending the list, an accessor or an item that is no plain record refused at
 * it, and each caution read by `readCaution`. A reading that throws, a revoked Proxy or a trap that throws, is refused
 * at the pointer being read. Answers Studio's frozen copy of every caution, in order, where it refuses nothing.
 */
export declare function checkTestConnectionAnswer(answer: unknown): AnswerCheck<TestConnectionCheckAnswer>;
/**
 * The most UTF-16 code units a reader may submit for one part, and a plan's preimage or a current text may hold: equal
 * to `SOURCE_CHARACTER_LIMIT` by construction, since a readable part must be a submittable one.
 */
export declare const EDIT_CHARACTER_LIMIT = 1000000;
/**
 * The most UTF-16 code units one apply sends, counted by `editUnitExecutableLength`: the reader's text plus whatever the
 * package wraps around it, with room above `EDIT_CHARACTER_LIMIT` for that wrapping, and below the request body bound
 * the plan comes back to Studio through.
 */
export declare const EDIT_PLAN_EXECUTABLE_LIMIT = 1200000;
/**
 * How many UTF-16 code units `unit` sends: every step's text of a statement unit; a command unit's name, its arguments,
 * its payload's text and its trailing tokens. The payload's label is never sent, so it is not counted.
 */
export declare function editUnitExecutableLength(unit: EditUnit): number;
/**
 * `answer`, what `objects.edit` answered to `request`, read against the form of the request's action (the module
 * docblock lists what each holds): a plan answer's steps against the request's text, a current answer, or an apply
 * outcome. Answers Studio's frozen copy of the answer, typed as its action's form, where it refuses nothing, and its
 * refusals, each `edit-answer-unreadable` at a pointer into the answer, otherwise. Never throws.
 */
export declare function checkEditAnswer<R extends EditRequest>(request: R, answer: unknown): AnswerCheck<EditAnswerOf<R["action"]>>;
/**
 * The most bytes one `read` request asks for: 4 MiB. Measured over loopback on 1 GiB, one range after another, 1 MiB
 * read 315 MiB/s, this 462 and 16 MiB 729, the process's peak memory 152, 172 and 203 MiB.
 */
export declare const CONTENT_CHUNK_MAX_BYTES = 4194304;
/**
 * The most UTF-16 code units each text of a content request and answer holds, as `String.length` counts them; none is
 * empty. The characters are not held here, a control character and a lone surrogate included: the host cleans a text
 * before it puts it anywhere, such as into a header.
 */
export declare const CONTENT_TEXT_MAX: Readonly<{
  version: 1024;
  revision: 2048;
  fileName: 1024;
  mediaType: 1024;
}>;
/** The bytes of every part but the last, and the most one `whole` request carries: 8 MiB. */
export declare const UPLOAD_PART_BYTES = 8388608;
/** The most parts one upload has, so the most receipts its finish carries. */
export declare const UPLOAD_PARTS_MAX = 10000;
/**
 * The most UTF-16 code units each text of an upload request and answer holds, as `String.length` counts them; none is
 * empty, and a `sentence`, which is a `replaced`, a `refused` or a notice, is not blank. A sentence is held to a Test
 * Connection caution's length, since a dialog shows it. The characters are not held here, a control character and a lone
 * surrogate included: the package checks a media type before it sends it, and the host cleans a sentence before it shows
 * it.
 */
export declare const UPLOAD_TEXT_MAX: Readonly<{
  revision: 2048;
  mediaType: 1024;
  upload: 2048;
  receipt: 256;
  sentence: 4096;
}>;
/** The most notices an upload that is done answers: the bound of a Test Connection check's cautions. */
export declare const UPLOAD_NOTICES_MAX = 16;
/**
 * How many bytes part `number`, counted from 1, of a file of `size` bytes holds: `UPLOAD_PART_BYTES`, cut only by the
 * file's end. The host cuts the file by it, and `checkUploadRequest` holds each part to it. `size` and `number` are ones
 * a part request may carry; it checks neither.
 */
export declare function uploadPartBytes(part: {
  readonly size: number;
  readonly number: number;
}): number;
/**
 * Every way `answer`, what `console.transaction` answered to `request`, is not a transaction answer, in the answer's
 * own key order with a missing `sessionState` last: a session state that is missing, outside `SESSION_STATES` or an
 * accessor; a `stateReported` on another action than begin, or one that is no boolean or an accessor; any other own
 * key, enumerable or not, named; and an answer that is no plain record, refused once at the empty pointer.
 */
export declare function checkTransactionAnswer(request: TransactionRequest, answer: unknown): readonly CallRefusal[];
/**
 * The refusal of the session state an execute answer to a statement sent with `transaction` carries: one at
 * `/sessionState` when it is missing, outside `SESSION_STATES` or an accessor, none when it is a state. The answer's
 * other members are not read here; the pump reads its results.
 */
export declare function checkTransactionStatement(answer: unknown): readonly CallRefusal[];