/**
 * `@libredb/provider-sdk/testing`: the memory test transport, for tests only. The package
 * root never re-exports this entry, and Studio's runtime source never
 * imports it.
 *
 * `serve` puts a provider module record behind the transport, so a test, the kit and the host core's tests call a
 * provider as JSON frames through the value codec, its handles and result sources kept in tables the served instance
 * owns. `readFrame` reads each part of each call's frame as the closed shape of its call type, and `roundTripRefusals`
 * compares what one side handed with what the other side decoded; each answers refusals of `FRAME_REFUSAL_RULES`,
 * which `FrameRefusalError` carries and `frameRefusalSentence` words.
 *
 * `checkRequestReader` holds a package's request reader to never throwing, answering one request one way and staying
 * under a budget linear in the request, `REQUEST_READER_BUDGET_MS_PER_KIB` over `REQUEST_READER_BUDGET_FLOOR_MS`, over
 * the corpus `requestReaderCorpus` builds, and `runRequestReaderCheck` runs that check in a bounded Node child. `checkConfirmationReader` holds a package's confirmation reader to never throwing,
 * answering one statement one way inside its form and its language's declared operations, answering the same or a refusal
 * where it is told a connection, and staying under a budget
 * linear in the text, `CONFIRMATION_READER_BUDGET_MS_PER_KIB` over `CONFIRMATION_READER_BUDGET_FLOOR_MS`, over the
 * corpus `confirmationReaderCorpus` builds, and `runConfirmationReaderCheck` runs that check in a bounded Node child.
 * `checkDeclaredCompletions` holds an editor completion table stated as data to the legacy completion function it
 * replaces, item by item, over the cursors `completionCorpus` builds.
 *
 * `checkAgentReading` holds a package's curated reading to what Studio's host does with it: the manifest read by the
 * schema and its rules, the request built from the reading and checked before the call, and the answer read by its
 * closed forms. `checkAgentCard` holds a package's recommendation card the same way: the manifest, the candidate read
 * by the card's fields before the check, and the check called twice, each answer held to its form and to the card's
 * declared codes and leaf paths.
 *
 * `memoryByteTransport` is a byte transport with no socket, answered by the test: it takes the options of
 * `createByteTransport` and runs that transport's own request and answer rules, so a package's client tests drive its
 * client as it runs over the wire.
 *
 * `REFUSED_LOOPBACK_PORT` is a loopback port the operating system refuses a dial to and no bind on port 0 is handed, so
 * a test that needs a refused connection dials it instead of an ephemeral port read from a listener it then closed.
 */
import { AgentCardValueRefusal, CallRefusal, DeclaredCardCheck } from "../refusals-307ec497.js";
import { AgentReadingAnswer, AgentReadingRequest, BatchLimit, CallContext, CancelAnswer, CancelRequest, Column, ConfirmationConnection, ContentAnswer, ContentRequest, EditAnswer, EditRequest, EndScopeAnswer, EndScopeRequest, ExecuteAnswer, ExecuteRequest, FunctionAnswerRefusal, HealthInfo, JsonCellText, KeyScanAnswer, KeyScanRequest, MaintenancePreview, MaintenancePreviewRequest, MaintenanceRunAnswer, MaintenanceRunRequest, MonitoringPanelAnswer, MonitoringPanelRequest, ObjectSourceDocument, OpenAnswer, OpenContext, PoolStats, ProviderImpl, ProviderModule, RowBatch, SourceEnd, SourceRequest, TestConnectionCheckAnswer, TransactionAnswer, TransactionRequest, TreeAnswer, TreeRequest, UploadAnswer, UploadRequest } from "../functions-f802fd36.js";
import { ManifestRefusal } from "../validate-259dbedc.js";
import { CompletionAnswer, CompletionSchemaObject } from "../index-4b88865c.js";
import { EditorCompletion, EditorTokenizer } from "../manifest-types.generated-3e8c6b11.js";
import { ByteRequest, ByteRequestTarget, ByteTransport, ByteTransportOptions } from "../byte-transport-98eccfff.js";
/** What a test asks `checkAgentCard` to read. */
interface AgentCardCheckOptions {
  /** The id of the engine, one the module's manifest declares, whose statement language states the card. */
  readonly engine: string;
  /** What the model wrote for the card's fields, as the host holds it: the call less change, rationale and evidence. */
  readonly candidate: unknown;
}
/**
 * How a card's check failed, as the host would log it: it threw, its answer was refused by the slot's form, it refused
 * by a code or at a field its card does not declare; or, the kit's own finding, it answered one card two ways.
 */
type AgentCardCheckFailure = "threw" | FunctionAnswerRefusal | "undeclared-refusal" | "undeclared-field" | "answered-two-ways";
/**
 * What the check found: the manifest the host would refuse, with its refusals; the candidate it would refuse before the
 * check, with its refusals; the check's failure, by its kind; or the check Studio reads.
 */
type AgentCardCheckResult = {
  readonly kind: "manifest-refused";
  readonly refusals: readonly ManifestRefusal[];
} | {
  readonly kind: "values-refused";
  readonly refusals: readonly AgentCardValueRefusal[];
} | {
  readonly kind: "check-failed";
  readonly failure: AgentCardCheckFailure;
} | {
  readonly kind: "checked";
  readonly check: DeclaredCardCheck;
};
/**
 * Holds `module`'s recommendation card of the engine `options.engine` to what Studio's host does with it, as the
 * module's docblock says, and answers what the host would.
 *
 * @throws {ProviderDefinitionError} With every refusal `checkProviderModule` answers, for a module the loader refuses.
 * @throws {RangeError} When the manifest declares no engine `options.engine`, or its statement language states no card,
 * which is the test's own defect.
 */
export declare function checkAgentCard(module: ProviderModule, options: AgentCardCheckOptions): AgentCardCheckResult;
/** What a test asks `checkAgentReading` to read. */
interface AgentReadingCheckOptions {
  /** The id of the engine, one the module's manifest declares, whose statement language states the reading. */
  readonly engine: string;
  /** The session handle the call is made on, one the package's `open` answered for that engine. */
  readonly handle: unknown;
  /** The context the call is made with. */
  readonly ctx: CallContext;
  /** The reading's id. */
  readonly reading: string;
  /** The values the model wrote for the reading's fields, by field name. */
  readonly input: Readonly<Record<string, string>>;
  /** The most bytes of rows the run may carry, which the host hands the call. */
  readonly maxBytes: number;
}
/**
 * What the check found: the manifest the host would refuse, with its refusals; the request it would refuse before the
 * call, with its refusals; the answer it would refuse, with its refusals; or the answer it reads, with the request the
 * call was made with.
 */
type AgentReadingCheck = {
  readonly kind: "manifest-refused";
  readonly refusals: readonly ManifestRefusal[];
} | {
  readonly kind: "request-refused";
  readonly refusals: readonly CallRefusal[];
} | {
  readonly kind: "answer-refused";
  readonly refusals: readonly CallRefusal[];
} | {
  readonly kind: "read";
  readonly request: AgentReadingRequest;
  readonly answer: AgentReadingAnswer;
};
/**
 * Holds `module`'s curated reading `options.reading` of the engine `options.engine` to what Studio's host does with it,
 * as the module's docblock says, and answers what the host would.
 *
 * @throws {ProviderDefinitionError} With every refusal `checkProviderModule` answers, for a module the loader refuses.
 * @throws {RangeError} When the manifest declares no engine `options.engine`, which is the test's own defect.
 */
export declare function checkAgentReading(module: ProviderModule, options: AgentReadingCheckOptions): Promise<AgentReadingCheck>;
/** One cursor of the corpus: a text and an offset into it. */
interface CompletionCorpusEntry {
  readonly text: string;
  readonly offset: number;
}
/** A field a finding names: the answer's start, an item one side lacks, or a field of an item. */
type CompletionFindingField = "start" | "item" | "label" | "insertText" | "kind" | "detail" | "filterText";
/** The first difference between the table's answer and the legacy answer at one cursor. */
interface CompletionFinding {
  readonly text: string;
  readonly offset: number;
  /** The item's index, or null for the answer's start. */
  readonly index: number | null;
  readonly field: CompletionFindingField;
  /** The table's value of the field; for `item`, the label of the table's item, undefined where it has none. */
  readonly declared: unknown;
  /** The legacy function's value of the field; for `item`, the label of its item, undefined where it has none. */
  readonly legacy: unknown;
}
/** What the check reads. */
interface DeclaredCompletionsCheckOptions {
  readonly completionData: EditorCompletion;
  readonly tokenizerData: EditorTokenizer;
  readonly corpus: readonly CompletionCorpusEntry[];
  /** The schema objects the editor holds, handed to the table; the legacy function reads its own. */
  readonly objects: readonly CompletionSchemaObject[];
  /** The legacy completion: what it offers at `offset` of `text`, in the completion entry's vocabulary of kinds. */
  readonly legacy: (text: string, offset: number) => CompletionAnswer;
}
/** Every cursor offset of each seed, from 0 to its length, in the seeds' order. */
export declare function completionCorpus(seeds: readonly string[]): CompletionCorpusEntry[];
/**
 * Every cursor of the corpus where the table's answer differs from the legacy function's, the first difference at
 * each, in the corpus's order; empty where the table answers every cursor as the legacy function does.
 *
 * @throws {TokenizerDataError | CompletionDataError} Where the tokenizer or the table is refused.
 */
export declare function checkDeclaredCompletions(options: DeclaredCompletionsCheckOptions): CompletionFinding[];
/**
 * The milliseconds one reading may take for each KiB of its request's UTF-8 bytes, as `settleReadings` settles it. Twice
 * the confirmation reader check's rate: a request reader runs on a loaded CI runner at three or more times its local
 * cost, and a reader that loops or is quadratic still fails this rate by orders of magnitude.
 */
export declare const REQUEST_READER_BUDGET_MS_PER_KIB = 4;
/** The fewest milliseconds a reading may take whatever its length. */
export declare const REQUEST_READER_BUDGET_FLOOR_MS = 5;
/** What the corpus is built from. */
interface RequestReaderCorpusOptions {
  /** Requests the reader is written for, each one to `maxCharacters` code units, read as written and mutated. */
  readonly seeds: readonly string[];
  /** Pieces of a request, each at least one code unit: pumped alone and joined into random requests. */
  readonly tokens: readonly string[];
  /** The bound of the language's request form, so no request is longer than the reader is ever handed. */
  readonly maxCharacters: number;
  /** The generator's seed; 1 where absent. */
  readonly seed?: number;
  /** How many requests are joined from random tokens; 3,000 where absent. */
  readonly randomTexts?: number;
  /** How many requests are seeds mutated by inserts, deletes and swaps; 3,000 where absent. */
  readonly mutatedSeeds?: number;
}
/** What the check reads besides the corpus's options. */
interface RequestReaderCheckOptions extends RequestReaderCorpusOptions {
  /** The codes of the refusals the language declares its reader answers, `readerRefusals.answered`. */
  readonly refusalCodes: readonly string[];
  /**
   * The milliseconds a reading may take for each KiB of its request's UTF-8 bytes, a finite positive number;
   * `REQUEST_READER_BUDGET_MS_PER_KIB` where absent.
   */
  readonly budgetMsPerKiB?: number;
}
/**
 * Why a reader fails the check: it threw; it answered outside the slot's form; it refused by a code its language does
 * not declare; it answered one request two ways; or a request stayed over its budget on every reading, as
 * `settleReadings` times it.
 */
type RequestReaderFindingKind = "threw" | "wrong-form" | "undeclared-refusal" | "changed" | "over-budget";
/** One finding, and the request it was found on. */
interface RequestReaderFinding {
  readonly kind: RequestReaderFindingKind;
  readonly text: string;
}
/** What the check found, at most one finding of each kind, on the first request that showed it. */
interface RequestReaderReport {
  readonly findings: readonly RequestReaderFinding[];
  /** How many requests the corpus held. */
  readonly inputs: number;
  /** The longest settled time of any reading, in milliseconds. */
  readonly worstSettledMs: number;
  /** The largest share of its own budget any reading's settled time took: under 1 where every reading is in budget. */
  readonly worstBudgetShare: number;
}
/**
 * The corpus `options` builds: the seeds; each token and each seed pumped to `maxCharacters` and to half of it;
 * `randomTexts` requests of one to eight random tokens joined by nothing or a space; and `mutatedSeeds` seeds each
 * changed by one to three inserts, deletes or swaps of neighbours; each at most `maxCharacters` code units. The same
 * options build the same corpus. An empty token or seed, or a seed longer than `maxCharacters`, is refused by a
 * `RangeError`: none can be pumped, and the reader is never handed a request past the bound.
 */
export declare function requestReaderCorpus(options: RequestReaderCorpusOptions): readonly string[];
/**
 * `reader` checked over the corpus `options` builds: each request read forward and then in reverse order, a finding for
 * each kind on the first request that shows it, the longest settled time and the largest share of its budget any
 * reading took. A reading's budget is `budgetMsPerKiB` for each KiB of its request's UTF-8 bytes, and never less than
 * `REQUEST_READER_BUDGET_FLOOR_MS`. A request over its budget on both its readings is timed five more times after both
 * passes, spread as `settleReadings` spreads them, and the least of its times is its settled time, so a stall of the
 * runner is not a finding. A `budgetMsPerKiB` that is not a finite positive
 * number is refused by a `RangeError` before the corpus is built or any request read. Synchronous, and it never returns
 * where the reader never does: run it in a bounded child (`runRequestReaderCheck`).
 */
export declare function checkRequestReader(reader: (text: string) => unknown, options: RequestReaderCheckOptions): RequestReaderReport;
/** How the check's child is run. */
interface RequestReaderRunOptions {
  /** The path of the Node binary the child runs under, which the caller finds: the SDK reads no PATH. */
  readonly node: string;
  /**
   * The path of a module Node loads, which the caller bundled: it runs `checkRequestReader` and prints its report as
   * JSON on the last line of its standard output.
   */
  readonly module: string;
  /** The old space the child's heap may use, in MiB. */
  readonly heapLimitMiB: number;
  /** How many milliseconds the child may run before it is killed. */
  readonly timeoutMs: number;
}
/** How a reader check's child ended: with its report, or killed by its time limit or ended otherwise. */
type ReaderCheckRun<Report> = {
  readonly kind: "checked";
  readonly report: Report;
} | {
  readonly kind: "ended";
  readonly reason: "timeout" | "exit";
  readonly exitCode: number | null;
  readonly signal: string | null;
  readonly firstErrorLine: string;
};
/** How the request reader check's child ended: with its report, or killed by its time limit or ended otherwise. */
type RequestReaderRun = ReaderCheckRun<RequestReaderReport>;
/** Runs the request reader check's module in a bounded Node child, as `runReaderCheckChild` does. */
export declare function runRequestReaderCheck(options: RequestReaderRunOptions): RequestReaderRun;
/** The milliseconds one reading may take for each KiB of its text's UTF-8 bytes, as `settleReadings` settles it. */
export declare const CONFIRMATION_READER_BUDGET_MS_PER_KIB = 2;
/** The fewest milliseconds a reading may take whatever its length, as the request reader check's floor. */
export declare const CONFIRMATION_READER_BUDGET_FLOOR_MS = 5;
/** What the corpus is built from. */
interface ConfirmationReaderCorpusOptions extends Omit<RequestReaderCorpusOptions, "maxCharacters"> {
  /**
   * The language's declared `confirmation.maxTextBytes`, null where it declares none: the corpus is bound by it, and
   * never past `CONFIRMATION_TEXT_MAX_BYTES`, as Studio bounds what it hands the reader.
   */
  readonly maxTextBytes: number | null;
}
/** What the check reads besides the corpus's options. */
interface ConfirmationReaderCheckOptions extends ConfirmationReaderCorpusOptions {
  /** The operations the language declares its reader names, `confirmation.operations`. */
  readonly operations: readonly string[];
  /**
   * What the reader is told of the connection with every statement, as a deep-frozen copy, built with
   * `confirmationConnection` of `@libredb/provider-sdk/calls`; where absent it is handed the statement alone, as by a
   * host that tells nothing. A reader that reads the connection is checked once for each connection it answers
   * differently for, and once with none.
   */
  readonly connection?: ConfirmationConnection;
  /**
   * The milliseconds a reading may take for each KiB of its text, a finite positive number;
   * `CONFIRMATION_READER_BUDGET_MS_PER_KIB` where absent.
   */
  readonly budgetMsPerKiB?: number;
}
/**
 * Why a reader fails the check: it threw; it answered outside the slot's form; it named an operation its language does
 * not declare; it answered one statement two ways; told the connection the options state, it answered neither what it
 * answers without one nor a refusal; or a statement stayed over its budget on every reading, as `settleReadings` times
 * it.
 */
type ConfirmationReaderFindingKind = "threw" | "wrong-form" | "undeclared-operation" | "changed" | "changed-by-connection" | "over-budget";
/** One finding, and the statement it was found on. */
interface ConfirmationReaderFinding {
  readonly kind: ConfirmationReaderFindingKind;
  readonly text: string;
}
/** What the check found, at most one finding of each kind, on the first statement that showed it. */
interface ConfirmationReaderReport {
  readonly findings: readonly ConfirmationReaderFinding[];
  /** How many statements the corpus held. */
  readonly inputs: number;
  /** The longest settled time of any reading, in milliseconds. */
  readonly worstSettledMs: number;
  /** The largest share of its own budget any reading's settled time took: under 1 where every reading is in budget. */
  readonly worstBudgetShare: number;
}
/**
 * The corpus `options` builds, every text built: the seeds; each token and each seed pumped to the bound and to half
 * of it; `randomTexts` statements of one to eight random tokens joined by nothing or a space; and `mutatedSeeds` seeds
 * each changed by one to three inserts, deletes or swaps of neighbours; each at most the bound in UTF-8 bytes, cut at a
 * code point boundary. The bound is `maxTextBytes`, and `CONFIRMATION_TEXT_MAX_BYTES` where it is null or larger. The
 * pumped texts alone hold about (tokens + seeds) x 1.5 x the bound of text, so this list is for a small bound;
 * `checkConfirmationReader` builds them one at a time. The same options build the same corpus. `maxTextBytes` neither
 * null nor a positive integer, an empty token or seed, or a seed longer than the bound, is refused by a `RangeError`.
 */
export declare function confirmationReaderCorpus(options: ConfirmationReaderCorpusOptions): readonly string[];
/** What the check hands a reader: the statement, and the connection where the options state one. */
type ReaderArguments = readonly [text: string, connection?: ConfirmationConnection];
/**
 * `reader` checked over the corpus `options` builds, each pumped text built when it is read and dropped after: each
 * statement read forward and then in reverse order, a finding for each kind on the first statement that shows it, the
 * longest settled time and the largest share of its budget any reading took. A reading's budget is `budgetMsPerKiB`
 * for each KiB of its text's UTF-8 bytes, and never less than `CONFIRMATION_READER_BUDGET_FLOOR_MS`. A statement over
 * its budget on both its readings is timed five more times after both passes, spread as `settleReadings` spreads them,
 * and the least of its times is its settled time, so a stall of the runner is not a finding. A `budgetMsPerKiB` that
 * is not a finite positive number, which would turn the budget off, is refused by a `RangeError`, as the corpus's
 * options and a `connection` no host may hand (`toldConnection`) are. Synchronous, and it never returns where the
 * reader never does: run it in a bounded child (`runConfirmationReaderCheck`).
 */
export declare function checkConfirmationReader(reader: (...args: ReaderArguments) => unknown, options: ConfirmationReaderCheckOptions): ConfirmationReaderReport;
/**
 * How the check's child is run: the request reader check's options, its module running `checkConfirmationReader` and
 * printing its report as JSON on the last line of its standard output.
 */
type ConfirmationReaderRunOptions = RequestReaderRunOptions;
/** How the check's child ended: with its report, or killed by its time limit or ended otherwise. */
type ConfirmationReaderRun = ReaderCheckRun<ConfirmationReaderReport>;
/**
 * Runs the confirmation reader check's module in a Node child under `--max-old-space-size` and a time limit, with the
 * request reader check's runner (`runRequestReaderCheck`): the report on the child's last line of standard output, or
 * `timeout` where the time limit killed it and `exit` where it ended otherwise, its heap limit among them.
 */
export declare function runConfirmationReaderCheck(options: ConfirmationReaderRunOptions): ConfirmationReaderRun;
/** What the answerer is handed: the request as the wire transport would write it. */
interface MemoryByteSent {
  readonly method: ByteRequest["method"];
  readonly target: ByteRequestTarget;
  /**
   * Every header the wire transport would write, lower-case: connection, request, a body's content-type and
   * content-length, host, accept-encoding, signed.
   */
  readonly headers: Readonly<Record<string, string>>;
  /** The bytes a PUT or a POST writes; absent where it was given none, and on every other method. */
  readonly body?: Uint8Array;
  /** The request's own signal, so an answerer that waits can stop when the request does. */
  readonly signal: AbortSignal;
}
/** What the answerer answers: a status, headers as a server writes them, and a body. */
interface MemoryByteAnswer {
  readonly status: number;
  /** As a server writes them: name and value pairs in order, duplicates kept, any case. */
  readonly headers?: readonly (readonly [name: string, value: string])[];
  /** Absent: an empty body. Dropped for a HEAD. */
  readonly body?: Uint8Array;
}
type MemoryByteAnswerer = (sent: MemoryByteSent) => MemoryByteAnswer | Promise<MemoryByteAnswer>;
/**
 * A byte transport answered by `answer` instead of a server, under the wire transport's rules; see the module
 * docblock for the few places it differs. Built with the options a wire transport takes, and refused where it would be.
 */
export declare function memoryByteTransport(options: ByteTransportOptions, answer: MemoryByteAnswerer): ByteTransport;
/**
 * The calls the memory test transport serves, the parts of their frames, and what it refuses of a frame.
 *
 * Every refusal names its rule, the call, the part of the call's frame it is about and a JSON Pointer rooted at that
 * part. No refusal and no sentence carries a value of the frame: a sentence names the rule, the call, the part, the
 * quoted pointer and, for a key, the quoted key.
 */
/** Every call the transport serves, by its contract name; a result source's two calls are `result.next` and `result.close`. */
export declare const SERVED_CALLS: readonly ["open", "close", "health", "console.execute", "console.cancel", "console.endScope", "console.transaction", "objects.tree", "objects.source", "objects.keyScan", "objects.edit", "objects.content", "objects.upload", "maintenance.run", "maintenance.preview", "monitoring.panel", "monitoring.poolStats", "testConnection.check", "agent.reading", "result.next", "result.close"];
type ServedCall = (typeof SERVED_CALLS)[number];
/**
 * The parts of a call a refusal can be about: the context the host passes, the request, the answer, and the session
 * handle or result source the call is made on, which never crosses.
 */
export declare const FRAME_PARTS: readonly ["context", "request", "answer", "handle"];
type FramePart = (typeof FRAME_PARTS)[number];
/** Every rule a frame refusal can name. */
export declare const FRAME_REFUSAL_RULES: readonly ["frame-key-unknown", "frame-key-missing", "frame-value-unreadable", "round-trip-changed", "session-not-open", "result-not-open"];
type FrameRefusalRule = (typeof FRAME_REFUSAL_RULES)[number];
/** One way a call's frame, or the handle it is made on, is refused. */
interface FrameRefusal {
  readonly rule: FrameRefusalRule;
  readonly call: ServedCall;
  readonly part: FramePart;
  /** A JSON Pointer into the part; the empty string is the part itself. */
  readonly pointer: string;
  /** The key, for a key the shape does not define or requires. */
  readonly name?: string;
}
/** Thrown with every refusal of one frame, its message their sentences. */
export declare class FrameRefusalError extends Error {
  readonly refusals: readonly FrameRefusal[];
  constructor(refusals: readonly FrameRefusal[]);
}
/**
 * A refusal in one sentence for people, naming the call, the part, where it is and, for a key, which, the pointer and
 * the key quoted as JSON strings so the sentence stays one line; never a value of the frame.
 */
export declare function frameRefusalSentence(refusal: FrameRefusal): string;
/**
 * The loopback port a test dials when it needs the operating system to refuse a connection.
 *
 * A port a test bound on port 0, read and closed again is not refused for long: under a parallel test runner another
 * process's bind on port 0 can be handed the same port before the dial, and the dial then reaches that live listener.
 * Port 4 is never handed out that way, on any of the three platforms the tests run on.
 *
 * On Linux it lies below `net.ipv4.ip_unprivileged_port_start` (1024 by default), so no unprivileged process can bind
 * it, and outside `net.ipv4.ip_local_port_range` (32768 to 60999 by default), so no bind on port 0 and no outgoing
 * connection's local port is ever it, for TCP and UDP alike. On macOS the ephemeral range is
 * `net.inet.ip.portrange.first` to `net.inet.ip.portrange.last` (49152 to 65535 by default) for TCP and UDP, and Node
 * and Bun never ask for the low range below 1024. On Windows the dynamic port range is 49152 to 65535 by default for
 * TCP and for UDP; a refused loopback connect takes about 2 seconds there, because Windows retries the SYN after the
 * reset, so a test runs such dials concurrently. IANA lists port 4 as unassigned, and it is not on the Fetch standard's
 * bad port list, which makes Node's `fetch` refuse port 1 before any dial.
 *
 * macOS and Windows let an unprivileged process bind a port below 1024 explicitly, so a test must never bind this one;
 * tests/unit/no-bind-then-close-port.test.ts refuses a `listen` or `bind` call on it in the repository.
 */
export declare const REFUSED_LOOPBACK_PORT = 4;
/** Where a compared value stands: its call, its part, and the top-level members the transport does not frame. */
interface RoundTripAt {
  readonly call: ServedCall;
  readonly part: FramePart;
  /** Top-level keys of the sent value that do not cross in this part, compared nowhere here. */
  readonly skip?: readonly string[];
}
/**
 * Every way `received`, what one side decoded, differs from `sent`, what the other side handed, each refused as
 * `round-trip-changed` at its pointer into the part `at` names, in the order `sent` is walked. Top-level keys `at.skip`
 * names are compared nowhere here. A getter of `sent` is never called.
 */
export declare function roundTripRefusals(sent: unknown, received: unknown, at: RoundTripAt): readonly FrameRefusal[];
/** One frame, as the observer sees it before the other side reads it. */
interface ServedFrame {
  readonly call: ServedCall;
  readonly direction: "to-provider" | "to-host";
  /** The frame's JSON text. */
  readonly text: string;
}
interface ServeOptions {
  /** Sees every frame, frozen, before the other side reads it; a throw propagates by reference. */
  readonly observe?: (frame: ServedFrame) => void;
}
/** The host's token for a served session: frozen, looked up by identity, its id the only thing that names it. */
interface ServedHandle {
  readonly session: string;
}
/**
 * `module` served over the memory test transport: an implementation of the same manifest whose every call crosses as
 * frames, its handles and result sources kept in tables the served instance owns. The module is checked first, and
 * its declared calls and its implementation's functions are read once, so a later change to the record changes nothing
 * served.
 *
 * @throws {ProviderDefinitionError} With every refusal `checkProviderModule` answers, before anything is served.
 */
export declare function serve(module: ProviderModule, options?: ServeOptions): ProviderImpl<ServedHandle>;
/** One refusal a reader finds, before the call and the part are named. */
interface Found {
  readonly rule: "frame-key-unknown" | "frame-key-missing" | "frame-value-unreadable";
  readonly pointer: string;
  readonly name?: string;
}
/** Reads `value`, at `pointer` into its part, adding every refusal to `found`. */
type Reader = (value: unknown, pointer: string, found: Found[]) => void;
interface Required {
  readonly required: Reader;
}
interface Optional {
  readonly optional: Reader;
}
/** One entry per member of `T`, `required` or `optional` as the member is. */
type ShapeOf<T> = { readonly [K in keyof T]-?: Partial<Pick<T, K>> extends Pick<T, K> ? Optional : Required; };
/**
 * The data a context carries in a frame: everything but its host services, `signal`, `env`, `socketEgress`,
 * `readAllowance` and an open's `metadataEgress`.
 */
type ContextData<C extends CallContext> = Omit<C, "signal" | "env" | "socketEgress" | "readAllowance" | "metadataEgress">;
/** The data a pull's limit carries in a frame: its numbers, without the host's measure. */
type BatchLimitData = Omit<BatchLimit, "measure">;
/**
 * A result source as its descriptor crosses in an execute answer: its id, its columns, the provider's row count, whether
 * it states that its rows are sparse and that its statement runs whole, and whether it states JSON texts, which cross
 * with the answer to its close.
 */
interface ResultDescriptor {
  readonly result: string;
  readonly columns: readonly Column[];
  readonly rowCount?: number;
  readonly sparseRows?: true;
  readonly runsWhole?: true;
  readonly jsonTexts?: true;
}
/** The answer to a source's close: what the source said, where it said anything, and its JSON texts, where it states them. */
interface SourceEndFrame {
  readonly end?: SourceEnd;
  readonly jsonTexts?: readonly JsonCellText[];
}
/**
 * A batch as it crosses in a `result.next` answer frame. JSON has no `undefined`, so a batch of a result that states
 * sparse rows crosses with `null` in each absent place and `absent`, the `[row, cell]` index pair of each such place
 * in ascending order, present only when the batch has one (./absent-cells.ts writes and reads it).
 */
interface RowBatchFrame extends RowBatch {
  readonly absent?: readonly (readonly number[])[];
}
/** An open answer in its frame: the handle stays with the provider's side. */
type OpenAnswerFrame = Omit<OpenAnswer<unknown>, "handle">;
/** An execute answer in its frame: each result source crosses as its descriptor. */
type ExecuteAnswerFrame = Omit<ExecuteAnswer, "results"> & {
  readonly results: readonly ResultDescriptor[];
};
/** The type of each part of each call's frame; a call with no such part has no key for it. */
interface FrameShapes {
  readonly open: {
    readonly context: ContextData<OpenContext>;
    readonly answer: OpenAnswerFrame;
  };
  readonly close: {
    readonly context: ContextData<CallContext>;
  };
  readonly health: {
    readonly context: ContextData<CallContext>;
    readonly answer: HealthInfo;
  };
  readonly "console.execute": {
    readonly context: ContextData<CallContext>;
    readonly request: ExecuteRequest;
    readonly answer: ExecuteAnswerFrame;
  };
  readonly "console.cancel": {
    readonly context: ContextData<CallContext>;
    readonly request: CancelRequest;
    readonly answer: CancelAnswer;
  };
  readonly "console.endScope": {
    readonly context: ContextData<CallContext>;
    readonly request: EndScopeRequest;
    readonly answer: EndScopeAnswer;
  };
  readonly "console.transaction": {
    readonly context: ContextData<CallContext>;
    readonly request: TransactionRequest;
    readonly answer: TransactionAnswer;
  };
  readonly "objects.tree": {
    readonly context: ContextData<CallContext>;
    readonly request: TreeRequest;
    readonly answer: TreeAnswer;
  };
  readonly "objects.source": {
    readonly context: ContextData<CallContext>;
    readonly request: SourceRequest;
    readonly answer: ObjectSourceDocument;
  };
  readonly "objects.keyScan": {
    readonly context: ContextData<CallContext>;
    readonly request: KeyScanRequest;
    readonly answer: KeyScanAnswer;
  };
  readonly "objects.edit": {
    readonly context: ContextData<CallContext>;
    readonly request: EditRequest;
    readonly answer: EditAnswer;
  };
  readonly "objects.content": {
    readonly context: ContextData<CallContext>;
    readonly request: ContentRequest;
    readonly answer: ContentAnswer;
  };
  readonly "objects.upload": {
    readonly context: ContextData<CallContext>;
    readonly request: UploadRequest;
    readonly answer: UploadAnswer;
  };
  readonly "maintenance.run": {
    readonly context: ContextData<CallContext>;
    readonly request: MaintenanceRunRequest;
    readonly answer: MaintenanceRunAnswer;
  };
  readonly "maintenance.preview": {
    readonly context: ContextData<CallContext>;
    readonly request: MaintenancePreviewRequest;
    readonly answer: MaintenancePreview;
  };
  readonly "monitoring.panel": {
    readonly context: ContextData<CallContext>;
    readonly request: MonitoringPanelRequest;
    readonly answer: MonitoringPanelAnswer;
  };
  readonly "monitoring.poolStats": {
    readonly context: ContextData<CallContext>;
    readonly answer: PoolStats;
  };
  readonly "testConnection.check": {
    readonly context: ContextData<CallContext>;
    readonly answer: TestConnectionCheckAnswer;
  };
  readonly "agent.reading": {
    readonly context: ContextData<CallContext>;
    readonly request: AgentReadingRequest;
    readonly answer: AgentReadingAnswer;
  };
  readonly "result.next": {
    readonly request: BatchLimitData;
    readonly answer: RowBatchFrame;
  };
  readonly "result.close": {
    readonly answer: SourceEndFrame;
  };
}
/** The parts of `Call`'s frame. */
type FramePartOf<Call extends ServedCall> = keyof FrameShapes[Call] & FramePart;
/**
 * Every way `value`, a decoded part of `call`'s frame, is not the closed shape of its type, each a refusal naming the
 * rule, the call, the part and a JSON Pointer into the part, in the order the value is read. A getter is never called,
 * and no refusal carries a value of the frame.
 */
export declare function readFrame<Call extends ServedCall>(call: Call, part: FramePartOf<Call>, value: unknown): readonly FrameRefusal[];
export type { AgentCardCheckFailure, AgentCardCheckOptions, AgentCardCheckResult, AgentReadingCheck, AgentReadingCheckOptions, BatchLimitData, CompletionCorpusEntry, CompletionFinding, CompletionFindingField, ConfirmationReaderCheckOptions, ConfirmationReaderCorpusOptions, ConfirmationReaderFinding, ConfirmationReaderFindingKind, ConfirmationReaderReport, ConfirmationReaderRun, ConfirmationReaderRunOptions, ContextData, DeclaredCompletionsCheckOptions, ExecuteAnswerFrame, FramePart, FramePartOf, FrameRefusal, FrameRefusalRule, FrameShapes, MemoryByteAnswer, MemoryByteAnswerer, MemoryByteSent, OpenAnswerFrame, RequestReaderCheckOptions, RequestReaderCorpusOptions, RequestReaderFinding, RequestReaderFindingKind, RequestReaderReport, RequestReaderRun, RequestReaderRunOptions, ResultDescriptor, RoundTripAt, ServeOptions, ServedCall, ServedFrame, ServedHandle, ShapeOf, SourceEndFrame };