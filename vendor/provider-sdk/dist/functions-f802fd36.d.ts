import { AgentReadingRefusal, DeclaredConnectionField, EngineId, EnvDeclaration, ExecuteRequestField, FacetOffer, FieldName, MaintenanceOperation, MonitoringPanels, ObjectKindId, TlsMode } from "./manifest-types.generated-3e8c6b11.js";
import { ComposedMaintenance } from "./manifest/compose.js";
import { SessionState } from "./index-4f6fe94a.js";
import { LookupFunction } from "node:net";
import { Plan, PlanMode } from "./types-3c9692ee.js";
import { SqlGrammar } from "./grammar-8a42cebe.js";
/** The host's socket egress service. */
export interface SocketEgress {
  /**
   * The lookup to pass as the `lookup` option of the socket that dials `host`, with `host` exactly as the package will
   * hand it to `net.connect`, `tls.connect` or `dgram`. The lookup checks every DNS answer against core's rule and
   * hands the socket only the checked address.
   *
   * @throws Core's refusal for a literal address the rule refuses, before any socket exists.
   */
  lookup(host: string): LookupFunction;
}
/** The reader a call is given as `ctx.env`. */
export interface EnvReader {
  /**
   * The value of a declared variable, or `undefined` when the environment does not set it.
   *
   * @throws {UndeclaredEnvironmentError} For a name the manifest does not declare, which is never read.
   */
  get(name: string): string | undefined;
}
/** Thrown when a package asks for an environment variable its manifest does not declare. */
export declare class UndeclaredEnvironmentError extends Error {
  /** The name asked for. */
  readonly variable: string;
  constructor(variable: string);
}
/**
 * A reader over the names `declared` lists, which reads each through `read`. The caller builds one for each call it
 * makes; the reader holds a frozen copy of the declared names and nothing else.
 */
export declare function envReader(declared: readonly EnvDeclaration[] | undefined, read: (name: string) => string | undefined): EnvReader;
/**
 * The vector family's shared types (vector-family spec 3.3): what a vector field is, what a score means and what a
 * count claims, in words no engine owns. Each provider maps its own spellings onto these and keeps the spelling
 * beside them (`nativeMetric`, `nativeType`, `nativeName`), so nothing here interprets an engine's vocabulary. A result
 * column's vector shape, built of `VectorKind`, `VectorDType` and `SparseEncoding`, is the calls' `VectorColumnShape`
 * (`@libredb/provider-sdk/calls`), which a package's execute answer states as `Column.vector`.
 */
export type VectorKind = "dense" | "sparse" | "multi";
/** The value domain of the elements Studio reads. Closed, so every table keyed by it is exhaustive. */
export type VectorDType = "float32" | "float64" | "float16" | "bfloat16" | "int8" | "uint8" | "binary";
/** Every member of `VectorDType` once, in this order, for exhaustive tables. */
export declare const VECTOR_DTYPES: readonly VectorDType[];
/** How a sparse cell is written: a map from index to value, or two parallel lists. */
export type SparseEncoding = "index-map" | "indices-values";
/**
 * The family's metrics. `euclidean` is the distance and `euclidean_squared` its square, kept apart because one
 * engine reports the one and another the other; a metric with no family meaning is `other`, beside its native name.
 */
export type VectorMetric = "cosine" | "euclidean" | "euclidean_squared" | "dot" | "manhattan" | "hamming" | "jaccard" | "other";
export type VectorIndexKind = "hnsw" | "flat" | "ivf" | "graph_other" | "opaque";
/** One vector field as the schema describes it. */
export interface VectorFieldInfo {
  /** The field or vector name; "" for an unnamed vector. */
  readonly name: string;
  readonly kind: VectorKind;
  /** The value domain of the elements Studio reads, not the storage codec. */
  readonly dtype: VectorDType;
  /** Null for a sparse field, and where the engine declares none. */
  readonly dimension: number | null;
  /** Null where nothing binds one yet, such as a field with no index. */
  readonly metric: VectorMetric | null;
  /** The engine's own metric spelling, never interpreted here. */
  readonly nativeMetric: string | null;
  readonly indexKind: VectorIndexKind | null;
  /** Display text the provider writes. */
  readonly nativeType: string;
}
export type ScoreKind = "similarity" | "distance" | "fused" | "computed" | "unranked";
/** What a result's score column means. */
export interface ScoreSemantics {
  readonly kind: ScoreKind;
  /** Null for `unranked`, and wherever the engine states no direction. */
  readonly better: "higher" | "lower" | null;
  readonly metric: VectorMetric | null;
  /** The engine's own name for the score. */
  readonly nativeName: string | null;
}
/** Whether a count is one the engine computed exactly, or an estimate. */
export type CountKind = "exact" | "estimate";
/** The provider contract this SDK's calls serve, the one the manifest schema names. */
export declare const PROVIDER_CONTRACT = "0.1";
/**
 * The optional console facets, the keys of `$defs/consoleCalls` other than `execute`, in schema order. Each is the path
 * to its function under the implementation's `console`, and the manifest's `calls.console` declares each as offered or
 * not.
 */
export declare const CONSOLE_FACETS: readonly ["cancel", "endScope", "transaction"];
export type ConsoleFacet = (typeof CONSOLE_FACETS)[number];
/**
 * The actions a `console.transaction` request names: open a transaction on the session, commit it, roll it back, or
 * read the session state, which changes nothing.
 */
export declare const TRANSACTION_ACTIONS: readonly ["begin", "commit", "rollback", "state"];
export type TransactionAction = (typeof TRANSACTION_ACTIONS)[number];
/**
 * The optional object facets, the keys of `$defs/objectsCalls`, in schema order. Each is the path to its function under
 * the implementation's `objects`, and the manifest's `calls.objects` declares each as offered or not; `keyScan`,
 * `edit`, `content` and `upload`, added to the schema later, may be left out, which reads as not offered.
 */
export declare const OBJECTS_FACETS: readonly ["tree", "source", "keyScan", "edit", "content", "upload"];
export type ObjectsFacet = (typeof OBJECTS_FACETS)[number];
/**
 * The actions an `objects.edit` request names: plan an edit of one part from the reader's text, read the text the part
 * holds now, and apply a plan Studio sealed.
 */
export declare const EDIT_ACTIONS: readonly ["plan", "current", "apply"];
export type EditAction = (typeof EDIT_ACTIONS)[number];
/**
 * The actions an `objects.content` request names: state the size and the revision of one object's stored bytes, and
 * read one range of that revision.
 */
export declare const CONTENT_ACTIONS: readonly ["stat", "read"];
export type ContentAction = (typeof CONTENT_ACTIONS)[number];
/**
 * The actions an `objects.upload` request names: look at what a file would replace; put a file whole; and, for a file
 * one part cannot hold, begin an upload in parts, put one part, finish the object from its parts, and abort the upload.
 */
export declare const UPLOAD_ACTIONS: readonly ["look", "whole", "begin", "part", "finish", "abort"];
export type UploadAction = (typeof UPLOAD_ACTIONS)[number];
/**
 * The actions an `objects.tree` request names: list the containers under a parent, count each kind's objects in one
 * container, list one kind's objects in one container, describe one object, and describe every object of one kind in
 * one container in one read.
 */
export declare const TREE_ACTIONS: readonly ["containers", "count", "list", "describe", "describeMany"];
export type TreeAction = (typeof TREE_ACTIONS)[number];
/**
 * The maintenance facets, the keys of `$defs/maintenanceCalls`, in schema order. Each is the path to its function under
 * the implementation's `maintenance`, and the manifest's `calls.maintenance` declares each as offered or not.
 */
export declare const MAINTENANCE_FACETS: readonly ["run", "preview"];
export type MaintenanceFacet = (typeof MAINTENANCE_FACETS)[number];
/** The maintenance operations, `$defs/maintenanceOperation`, in schema order: the vocabulary an engine's list names. */
export declare const MAINTENANCE_OPERATIONS: readonly ["vacuum", "analyze", "reindex", "kill", "optimize", "check", "compact", "defragment", "disarm", "load", "release"];
/**
 * The monitoring facets, the keys of `$defs/monitoringCalls`, in schema order. Each is the path to its function under
 * the implementation's `monitoring`, and the manifest's `calls.monitoring` declares each as offered or not.
 */
export declare const MONITORING_FACETS: readonly ["panel", "poolStats"];
export type MonitoringFacet = (typeof MONITORING_FACETS)[number];
/**
 * The Test Connection facets, the keys of `$defs/testConnectionCalls`, in schema order. Each is the path to its function
 * under the implementation's `testConnection`, and the manifest's `calls.testConnection` declares each as offered or
 * not; the segment, added to the schema later, may be left out, which reads as no facet offered.
 */
export declare const TEST_CONNECTION_FACETS: readonly ["check"];
export type TestConnectionFacet = (typeof TEST_CONNECTION_FACETS)[number];
/**
 * The agent facets, the keys of `$defs/agentCalls`, in schema order. Each is the path to its function under the
 * implementation's `agent`, and the manifest's `calls.agent` declares each as offered or not; the segment, added to
 * the schema later, may be left out, which reads as no facet offered.
 */
export declare const AGENT_FACETS: readonly ["reading"];
export type AgentFacet = (typeof AGENT_FACETS)[number];
/**
 * The call that serves each agent reading, `$defs/agentReading`, in schema order: the monitoring panel of
 * `$defs/monitoringPanels` whose `monitoring.panel` call reads it, or null for `health`, which the mandatory health
 * call serves. An engine's reading is admitted where that call is offered.
 */
export declare const AGENT_READING_PANELS: Readonly<{
  readonly sessions: "activeSessions";
  readonly "slow-queries": "slowQueries";
  readonly "table-stats": "tables";
  readonly "index-stats": "indexes";
  readonly storage: "storage";
  readonly health: null;
}>;
/** The optional request fields of console execute, `$defs/executeRequestField`, in schema order. */
export declare const EXECUTE_REQUEST_FIELDS: readonly ["params", "offset", "readOnly", "plan"];
/**
 * The modes of a read-only execute: `execute` runs the statement and answers its rows, and
 * `estimate-plan` answers the engine's estimated plan for it, never running it, or refuses. A request without a mode
 * executes the statement.
 */
export declare const READ_ONLY_MODES: readonly ["execute", "estimate-plan"];
export type ReadOnlyMode = (typeof READ_ONLY_MODES)[number];
/** What every call is given beside its request. */
export interface CallContext {
  /**
   * When the call must have answered: one absolute time, in epoch milliseconds on the clock `Date.now()` reads, which
   * every step of the call consumes.
   */
  readonly deadline: number;
  /** Aborts when the deadline passes or the caller goes. */
  readonly signal: AbortSignal;
  /** The package's declared environment, read through the host. */
  readonly env: EnvReader;
  /**
   * The host's socket egress service, through which the package resolves each host it dials. Studio's host passes it
   * on every call; a context without it is one another host or a test built, and the package dials nothing under it.
   */
  readonly socketEgress?: SocketEgress;
  /**
   * The billed-read allowance of the agent run, or of the single call, the call belongs to. Studio's host passes it on
   * a read-only execute and an agent reading whose caller carries one, and on each tree call of an agent run's
   * grounding walk; every other context carries none.
   */
  readonly readAllowance?: ReadAllowance;
  /**
   * The version of Studio the call runs in, as its build reports it, data like the deadline. Studio's host passes it on
   * every call when its build reports a version; a context without it is one another host or a test built, or one of a
   * build that reports no version, and the package then names no version.
   */
  readonly studioVersion?: string;
}
/**
 * The host's billed-read allowance service (`CallContext.readAllowance`): the ledger of what one agent run, or one call
 * that has no run, may spend on an engine that bills every read. The unit is the engine's billed read.
 *
 * A package charges BEFORE it sends a request, with what the request may cost at most, so a read past the allowance is
 * refused without being sent. `charge` is synchronous, so a package keeps its own check of `spent()` and its charge in
 * one synchronous block, which no other statement of the run can split.
 */
export interface ReadAllowance {
  /** The billed reads spent so far, what the run spent before this call included. */
  spent(): number;
  /**
   * Spends `units` billed reads, or refuses the whole charge and spends nothing. The refusal it throws is the host's,
   * which the package passes on unchanged, so Studio answers it as its own; a package never constructs one.
   *
   * @throws {RangeError} When `units` is no positive whole number, the package's own defect.
   */
  charge(units: number): void;
}
/**
 * The connection's TLS settings, as the connection holds them. `mode` is typed as one of the provider contract's TLS
 * modes; that the engine's declaration lists it is not yet held on every path, and the test-connection route and the
 * storage writes do not yet hold a mode to the contract's modes either (backlog D790).
 */
export interface TlsSettings {
  readonly mode: TlsMode;
  readonly caCert?: string;
  readonly clientCert?: string;
  readonly clientKey?: string;
  readonly rejectUnauthorized?: boolean;
}
/** Core's egress decision: whether private hosts are blocked, and whether that is the documented default. */
export interface EgressDecision {
  readonly blocksPrivateHosts: boolean;
  readonly source: "default" | "set";
}
/** Core's trust material: the certificates the operator added to the trust store, never the file they came from. */
export interface TrustMaterial {
  readonly certificates: readonly string[];
}
/** The pool a session opens, with core's defaults filled in. */
export interface PoolSettings {
  readonly min: number;
  readonly max: number;
  /** Milliseconds an idle connection is kept. */
  readonly idleTimeout: number;
  /** Milliseconds a request waits for a connection. */
  readonly acquireTimeout: number;
}
/** Where core's SSH tunnel forwards to: the address the connection named before core rewrote `host` and `port`. */
export interface TunnelFarEnd {
  readonly host: string;
  readonly port: number;
}
/**
 * The files on the host the connection's host path fields name, as core admitted them, keyed by field name: an absolute
 * path per host path field the connection sets, each a field the engine declares for itself with no dialog and names in
 * its manifest's `connection.hostPathFields`. A field the connection leaves unset has no entry.
 */
export interface AdmittedHostPaths {
  readonly [field: string]: string | undefined;
}
/** One value of a connection field, as the connection holds it. */
export type ConnectionFieldValue = string | number | boolean | readonly string[];
/** The values of the contract's connection fields, keyed by field name; a field the connection does not set is absent. */
export type ContractFieldValues = { readonly [Field in FieldName]?: ConnectionFieldValue; };
/**
 * The connection's values, keyed by the contract's field names and by the name of each field the engine declares for
 * itself (`connection.declaredFields` of its manifest); a field the connection does not set is absent.
 */
export type ConnectionFieldValues = ContractFieldValues & {
  readonly [declaredField: string]: ConnectionFieldValue | undefined;
};
/**
 * The values of the fields the engine declares for itself (`connection.declaredFields`), keyed by field name, each in
 * the form `ConnectionFieldValues` holds it; a field the connection does not set is absent. No contract field is one
 * of them, so no user name, password, host or connection string is. The type refuses one a literal states; a record
 * whose names the compiler does not know passes it, so a host builds the values with `confirmationConnection`.
 */
export type DeclaredFieldValues = { readonly [Field in FieldName]?: never; } & {
  readonly [declaredField: string]: ConnectionFieldValue | undefined;
};
/** What the host decided the session may do. */
export interface OpenPolicy {
  /** Open the session under an execution profile's read-only boundary. */
  readonly readOnly: boolean;
  /**
   * Whether the session will be sent the statements a model or a caller wrote under that boundary, so a provider that
   * proves it at open does. A session opened with `readOnly` and not this is sent no statement but one the engine's own
   * SQL dialect composed.
   */
  readonly sendsStatements: boolean;
  /** Whether a statement may reach files and the network beyond the database's own. */
  readonly allowExternalFileAccess: boolean;
  /** The connection's read-only mode: refuse every write before anything is sent. */
  readonly refuseWrites: boolean;
  /**
   * The connection is an operator's seed, its `managed` flag exactly true. With `literalSeedFile` false the server side
   * wrote its credential text, the one case a provider may sign in with the server's own identity.
   */
  readonly managed: boolean;
  /**
   * The connection is a row of a seed file read in literal mode, which a platform writes from data its users control,
   * so it is never server-written, whatever `managed` says.
   */
  readonly literalSeedFile: boolean;
}
/** The most read roots Studio hands an open (`OpenContext.agentReadRoots`): a longer list is refused before the open. */
export declare const READ_ROOTS_MAX = 64;
/**
 * The most UTF-16 code units one read root Studio hands an open may hold, as `String.length` counts them: a longer root
 * is refused before the open.
 */
export declare const READ_ROOT_MAX_CHARACTERS = 1024;
/** What `open` is given. */
export interface OpenContext extends CallContext {
  /** The engine, of those the manifest declares, the connection is opened as. */
  readonly engine: EngineId;
  /** The connection's id, the same across every session the host opens for it. */
  readonly connectionId: string;
  /** The id of the operator seed the connection came from, where it came from one. */
  readonly seedId?: string;
  /**
   * The connection's fields as the host rewrote them: a tunnel's local endpoint replaces `host` and `port` (for an
   * engine whose manifest states `connection.hostEndpoint`, `host` becomes the same endpoint URL at the tunnel's local
   * end, its scheme and path kept), and an agent credential replaces `user` and `password`.
   */
  readonly connection: ConnectionFieldValues;
  /**
   * Present only on the open of a connection's server session: the engine states `connection.serverLevel`, Studio
   * grants it, and the connection leaves the level's field and every field of the level's `alsoNamedBy` empty and names
   * no connection string. The session answers a top-level `containers` request with the server's databases, one
   * container each at level 0, none marked as the session's default, and refuses every other objects call; the host
   * sends each database's requests to a session opened with that database in the level's field, never with this member.
   * A session opened with it on a connection that sets one of those fields or names a connection string refuses the
   * open, since the host never sends one.
   */
  readonly serverLevel?: true;
  /**
   * Where the tunnel core opened forwards to; present only when the session runs through one. For an engine whose host
   * is an endpoint URL, the URL's host (an IPv6 literal without brackets) and port.
   */
  readonly tunnelFarEnd?: TunnelFarEnd;
  /**
   * The route of the connection's SSH tunnel, its switch, bastion and user length-framed; present only where a host
   * states it hands it, and never handed by Studio's host, where a package keys nothing on the route.
   */
  readonly tunnelRoute?: string;
  /**
   * The file a local-file engine opens, as core admitted it: an absolute path, or `:memory:`. The provider opens it and
   * resolves nothing itself; the `database` and `connectionString` fields stay as the connection holds them.
   */
  readonly admittedFile?: string;
  /** The files the connection's host path fields name, as core admitted them. */
  readonly admittedHostPaths?: AdmittedHostPaths;
  /**
   * The read roots the operator's seed declares for the connection (its `agentReadRoots`), as Studio checked their form:
   * a list of 1 to `READ_ROOTS_MAX` texts, each of 1 to `READ_ROOT_MAX_CHARACTERS` code units and not only white space.
   * Present exactly where Studio's grant of the engine holds agent mode and MCP to read roots, the session is opened
   * read-only (`policy.readOnly`) and the connection declares roots; absent on every other open, the editor's included.
   * A read-only session that is sent statements (`policy.sendsStatements`) of such an engine is never opened without
   * them. Studio checks their form only: what a root names, and which reads it bounds, is the provider's, which refuses
   * a root it cannot read.
   */
  readonly agentReadRoots?: readonly string[];
  /**
   * The absolute root of the state directory the package's manifest states (`runtime.stateDirectory`), as the host
   * resolved it at this open. The host creates nothing there; absent where the manifest states none.
   */
  readonly stateDirectory?: string;
  readonly tls?: TlsSettings;
  readonly egress: EgressDecision;
  /**
   * The host's metadata egress service: the lookup of the one cloud metadata server the package's manifest declares
   * (`runtime.metadataEndpoint`), which `socketEgress` refuses as every link-local address. Present exactly where
   * Studio's grant of the engine holds `metadataEndpoint`, the declared opt-in variable reads exactly `true`, and the
   * connection is an operator's seed whose credential text the server side wrote (`policy.managed` true and
   * `policy.literalSeedFile` false); absent on every other open. It answers only the declared host, the value of the
   * declared host variable where it is set, else the declared default host, under the open's egress decision with the
   * link-local refusal off, and refuses every other host with the host's sentence, so a package dials nothing else
   * through it. A package keeps it for its session as it keeps `socketEgress`; no later call carries it.
   */
  readonly metadataEgress?: SocketEgress;
  readonly trust: TrustMaterial;
  readonly policy: OpenPolicy;
  readonly pool?: PoolSettings;
  readonly timezone?: string;
  /**
   * The statement timeout the open's caller runs under, in whole milliseconds from 1 to 2,147,483,647
   * (`isStatementTimeout`), the role a legacy provider's query timeout had at its connect.
   *
   * A package bounds each wait of its connect on the server by the shorter of it and the open's time left, where its
   * engine's connect needs a bound; its timeout sentence names that bound where the sentence is its own, and a driver's
   * or legacy sentence it keeps may name none. A package that also keeps the value for its session's later calls
   * states so.
   *
   * It is no deadline: the host ends nothing at it, a connect of several waits may take longer than it in total, and it
   * may be longer than the time left, which `deadline` still ends.
   *
   * Absent on a context another host or a test built, and on an open whose caller states none; the package then bounds
   * its connect by the time left alone.
   */
  readonly statementTimeoutMs?: number;
  /**
   * The query timeout an operator set on the connection, in the whole milliseconds `statementTimeoutMs` takes: present
   * only where one is set, so a package that waits less than a call's time of its own accord, as one whose server may
   * answer with silence does, can wait as long as the operator asked. `statementTimeoutMs` cannot say it, since Studio's
   * default stands there where no operator set one.
   */
  readonly operatorQueryTimeoutMs?: number;
}
/**
 * For one maintenance operation a provider measured at open, the placements its server accepts: on a row, over the
 * whole database, or neither.
 */
export interface MaintenanceAccepted {
  readonly operation: MaintenanceOperation;
  readonly perEntity: boolean;
  readonly global: boolean;
}
/**
 * The maintenance an engine declares: the two maintenance members of its facets, the list and the specs, composed at
 * their none where the facets leave them out (`composeMaintenance` in ../manifest/compose.ts).
 */
export type EngineMaintenance = ComposedMaintenance;
/**
 * What a session answers narrower than its manifest's `calls`: a closed object at the paths of `calls`, every key
 * optional, every value a subset of the declared one. A key left out keeps the declared value. A later surface adds its
 * own top-level key: `maintenance` holds the placements the session's server accepts, one item for each operation the
 * provider measured, which only withdraw what the session's engine declares, `runsStatements` states where the
 * session's statements run, `explain` states the plan grammar the session's server accepts, `objectKinds` names the
 * open-named object kinds the session serves, and `transactionalDdl` withdraws the guarantee that DDL rolls back with
 * its enclosing transaction.
 */
export interface Refinement {
  readonly calls?: {
    readonly console?: {
      readonly execute?: {
        readonly honours: readonly ExecuteRequestField[];
      };
      readonly cancel?: FacetOffer;
      readonly endScope?: FacetOffer;
      readonly transaction?: FacetOffer;
    };
    readonly objects?: {
      readonly tree?: FacetOffer;
      readonly source?: FacetOffer;
      readonly keyScan?: FacetOffer;
      readonly edit?: FacetOffer;
      readonly content?: FacetOffer;
      readonly upload?: FacetOffer;
    };
    readonly maintenance?: {
      readonly run?: FacetOffer;
      readonly preview?: FacetOffer;
    };
    readonly monitoring?: {
      readonly panel?: FacetOffer;
      readonly poolStats?: FacetOffer;
    };
  };
  readonly maintenance?: readonly MaintenanceAccepted[];
  /**
   * That the session's statements run on the host's own thread, so the host answers no other request while one of them
   * runs; `"on-host-thread"` is the member's one value, and a session whose statements run elsewhere leaves the member
   * out. It withdraws no call and offers none: a session that cannot cancel a statement also withdraws
   * `calls.console.cancel`. The host answers it to the editor, which then offers no control that waits on a running
   * statement.
   */
  readonly runsStatements?: "on-host-thread";
  /**
   * The explain format the provider measured at open, where the engine's servers do not all accept one plan grammar:
   * one of the formats the engine declares, its `editor.explainFormat` or one of its `editor.explainFormatAlternatives`,
   * written as the manifest writes an explain format; or null where the session's server accepts none, which withdraws
   * Explain for the session. Left out, the declared explain format stands. Studio builds the session's plans in the
   * format it states.
   */
  readonly explain?: string | null;
  /**
   * The kinds the session's server has among the ones its engine's object model states as served only where the open
   * names them (`servedWhereOpenNames`), each once, by its id, where the engine's servers do not all have the same
   * kinds. Left out, or empty, the session serves only the kinds every session serves. Studio's object tree, search,
   * counts, listings, descriptions and source reads of the session then take the kinds it names.
   */
  readonly objectKinds?: readonly ObjectKindId[];
  /**
   * That the session cannot guarantee that DDL participates in and can be rolled back with its enclosing transaction,
   * including where the provider cannot reliably establish that guarantee; `"not-guaranteed"` is the member's one
   * value. Left out, existing manifest behaviour remains unchanged, and absence does not independently assert that
   * transactional DDL is guaranteed. It withdraws no call and grants no capability: `calls.console.transaction` stays
   * independent, so ordinary transactions remain offered unless withdrawn separately. Consumers must not promise DDL
   * rollback from static manifest declarations alone when this member is stated.
   */
  readonly transactionalDdl?: "not-guaranteed";
}
/**
 * What `open` answers: the session handle, which the host never reads, the server's version where it reports one, a
 * refinement where the session answers less than the manifest declares, the engine principal the session acts as
 * where the provider can name one, and the cautions that apply to the connection where its engine declares any.
 */
export interface OpenAnswer<Handle> {
  readonly handle: Handle;
  readonly serverVersion?: string;
  readonly refine?: Refinement;
  /**
   * The engine principal the session acts as, a user name and never any part of a secret, which the maintenance audit
   * row names.
   */
  readonly engineUser?: string;
  /**
   * The cautions of the engine's declaration that apply to the connection, each named by its id with the counts its
   * declaration states, in the order Studio shows them. Only Test
   * Connection reads them, showing each declared sentence with its counts; an open for any other caller may answer them,
   * and nothing reads them there.
   */
  readonly cautions?: readonly OpenCaution[];
}
/** One caution an open names: the id of a caution its engine declares, and a count for each value that caution states. */
export interface OpenCaution {
  readonly id: string;
  /** Each value the caution declares, by its name: an integer from 0 to 2^31 - 1; absent where it declares none. */
  readonly values?: Readonly<Record<string, number>>;
}
/** The page the host asks for, its bound resolved by the host: a limit and an offset, or every row. */
export type PageBound = {
  readonly limit: number;
  readonly offset: number;
} | {
  readonly unlimited: true;
};
/** The most a read-only execute may answer: a count of rows and of UTF-8 JSON bytes of those rows. */
export interface ReadBudget {
  readonly maxRows: number;
  readonly maxBytes: number;
}
/**
 * A read-only execute: the statement runs on the session's read-only boundary, its answer within the
 * budget's rows and bytes or refused, never truncated, in the mode asked for. Its time is the call's deadline, so it
 * carries none of its own, and the billed-read allowance of the run it belongs to rides on the call's context
 * (`CallContext.readAllowance`), never in the request.
 */
export interface ReadOnlyExecute {
  readonly budget: ReadBudget;
  /** Absent: the statement executes. */
  readonly mode?: ReadOnlyMode;
}
/** What console execute is asked to run. */
export interface ExecuteRequest {
  readonly statement: string;
  /** The caller's name for this run, so `console.cancel` can name it. */
  readonly runId?: string;
  /** Bound parameter values, in the value codec's domain; sent only to a package that honours `params`. */
  readonly params?: readonly unknown[];
  /** A non-zero offset is sent only to a package that honours `offset`. */
  readonly page: PageBound;
  /** The session scope the statement runs in; sent only to a package that offers `console.endScope`. */
  readonly scope?: string;
  /**
   * The statement runs inside the transaction `console.transaction` opened on the session, on the transaction's own
   * connection; sent only to a package that offers `console.transaction`, and never with a `scope`. A statement sent
   * without it runs outside any transaction the facet opened.
   */
  readonly transaction?: true;
  /**
   * A read-only execute, sent only to a package that honours `readOnly`, and only to a session opened with
   * `policy.readOnly` and `policy.sendsStatements` both true, which takes no execute without it.
   */
  readonly readOnly?: ReadOnlyExecute;
  /**
   * The statement is planned and never run: the answer is the rows of the plan the engine reports for it, or a refusal
   * of a statement the engine cannot plan. Sent only to a package that honours `plan`, which Studio trusts never to run
   * a statement sent with it, as it trusts one that honours `readOnly` never to write.
   */
  readonly plan?: true;
}
/** A notice the engine attached to a statement it completed. */
export interface Warning {
  readonly message: string;
  readonly code?: number | string;
  readonly severity?: string;
}
/**
 * A column that holds vectors: their kind, element type, dimension and, for a sparse column, its cell encoding. The
 * host reads it as a closed record (`checkExecuteAnswer`) and refuses an answer whose shape is outside these types or
 * breaks the pairing `sparseEncoding` states, and the results grid draws a cell as a vector only under its column's
 * shape.
 */
export interface VectorColumnShape {
  readonly kind: VectorKind;
  readonly dtype: VectorDType;
  /**
   * Elements per vector, bits for a binary vector, and the size of one row for a multivector; null for a sparse
   * column and where the engine declares no dimension. A count otherwise: a non-negative safe integer.
   */
  readonly dimension: number | null;
  /** How a sparse cell is encoded: set on every sparse column and on no other. */
  readonly sparseEncoding?: SparseEncoding;
}
/** One column of a result: its name, unique in its result, its type as the engine spells it, and its vector shape. */
export interface Column {
  readonly name: string;
  readonly type?: string;
  readonly vector?: VectorColumnShape;
}
/** How much one batch may hold, and the pump's own row measure for the pull that asks for it. */
export interface BatchLimit {
  readonly maxRows: number;
  readonly maxBytes: number;
  /**
   * The size of `row`, as `encodedRowBytes` answers it, up to the page's byte limit, and one more than that limit for a
   * larger row, whose remaining cells it does not read: the pump's own measure for this pull, so a source sizes each
   * row it answers with it, and the pump measures no such row again. In a result that states `sparseRows`, an absent
   * cell is measured as `null`, so the size is `encodedRowBytes` of the row with `null` in each absent place. Called
   * after its pull answered, it throws.
   *
   * @throws {ValueCodecError} For a cell it reads that is outside the value codec's domain.
   * @throws {Error} When called after its pull answered, a defect of the source.
   */
  readonly measure: (row: readonly unknown[]) => number;
  /** Set by a host that reads `RowBatch.nextRowBytes`: a batch answered to any other pull states none. */
  readonly readsNextRowBytes?: true;
}
/**
 * One batch of rows, each positional under the result's columns, and whether the result has no row left. Each row is
 * exactly as wide as the columns; in a result that states `sparseRows`, a row's own cell whose value is `undefined` is
 * a member the row lacks.
 */
export interface RowBatch {
  readonly rows: readonly (readonly unknown[])[];
  readonly done: boolean;
  /**
   * The columns that come after all those the result had so far, each named as none of them is: a document read later
   * may have a member that none before it had. The rows of this batch and of every later one have a cell for each of
   * them, and the rows before lack them all. Only a result that states `sparseRows` adds any, with a batch that holds a
   * row.
   */
  readonly newColumns?: readonly Column[];
  /**
   * The size, in about as many bytes as the next pull's row will take, of a row that is large by itself
   * (`BATCH_MAX_BYTES` or more) and was not read yet: the next pull reads it, so the host first makes room for it.
   * Stated only where the pull asks for it (`BatchLimit.readsNextRowBytes`). Such a batch is not the last, and it may
   * hold no row, but not twice in a row.
   */
  readonly nextRowBytes?: number;
}
/**
 * The text of one cell that is a parsed JSON document: its row's place among the source's rows, its column's among the
 * source's columns and, after them, the ones its batches added, both counted from 0, and the document's text as the
 * engine sent it.
 */
export interface JsonCellText {
  readonly row: number;
  readonly column: number;
  readonly text: string;
}
/**
 * What a source says as it closes where its rows were still coming when `execute` answered, as those of a result read as
 * they are asked for (`readerSource`): what `execute` could not state yet, and that they were, where it has nothing to
 * say. A source that was whole by then answers nothing.
 */
export interface SourceEnd {
  /** The result's row count, of a source that states no `rowCount`: a write's affected rows, whatever rows were read. */
  readonly rowCount?: number;
  /** Each warning the engine sent after the ones `execute` answered, and none of those again. */
  readonly warnings?: readonly Warning[];
  /** How many results the statement had after the ones `execute` answered. */
  readonly laterResults?: number;
  /** Set when the provider ended the rows at a bound of its own, which `execute` could not say of rows still coming. */
  readonly boundApplied?: true;
  /**
   * The session state after a statement sent with `transaction`: `execute` answered the one while it ran, and a text of
   * several statements may have ended the transaction since.
   */
  readonly sessionState?: SessionState;
}
/** One result set, read in batches. */
export interface ResultSource {
  readonly columns: readonly Column[];
  /** The provider's own count of rows the statement returned or changed, never a recount. */
  readonly rowCount?: number;
  /**
   * Set when the result's rows are sparse, as documents are: a row's own cell whose value is `undefined` is then a
   * member the row lacks, which Studio leaves out of the row it answers, where a `null` cell stays a null member. A
   * result that does not set it has its `undefined` cell refused. `sparseRowsSource` states it.
   */
  readonly sparseRows?: true;
  /**
   * Set when the statement runs to its end however few of its rows the host reads: it has ended already, as one whose
   * rows are all in memory (`rowsSource`), or `close` waits for that end. Of each statement of a script before its last
   * Studio wants the first rows and all of its effect, so it closes such a source after them and reads any other to its
   * last row. Such a source states its `rowCount`, here or as it closes (`SourceEnd`), since Studio has not read the rows
   * it would count.
   */
  readonly runsWhole?: true;
  /**
   * The texts of the cells whose JSON document holds a number its parse changed (`parseChangesNumber`), row by row. Each
   * such cell stays the parsed document, and Studio shows and exports its text where it writes the document as text. A
   * result with no such cell states none.
   *
   * Studio walks them at most once, after the page's rows and after `close`, no further than the first text past the
   * page, and counts the ones it sends on, since they are outside a batch's bytes. So a source may make each text as
   * the walk asks for it and hold it in less room until then; some calls do not walk them at all, so a source must not
   * need the walk to let go of what it holds. Of a result read as it is asked for (`readerSource`), the walk has the
   * texts of the rows that were read.
   */
  readonly jsonTexts?: Iterable<JsonCellText>;
  next(limit: BatchLimit): Promise<RowBatch>;
  /**
   * Ends the result and lets go of all it holds; the host calls it once, whether or not the rows ran out. A statement
   * that is still running then is stopped only where nothing but its rows is left of it, as of a cursor; otherwise the
   * source waits for its end and keeps none of its rows.
   */
  close(): Promise<SourceEnd | void>;
}
/**
 * One figure a provider reports about a statement's run: a stable key, a label for people, its value (a number, or
 * text the provider formatted), and an optional unit and hint. The provider owns the labels, order and formatting.
 */
export interface QueryStat {
  /** A short stable name of the figure, unique in its list. */
  readonly key: string;
  /** What a person reads: the figure's label. */
  readonly label: string;
  /** The figure itself: a number, or text the provider formatted (a byte size, a duration). */
  readonly value: number | string;
  /** An optional unit shown after the value (`rows`, `bytes`), where the value is a plain number. */
  readonly unit?: string;
  /** An optional sentence shown beside the figure: what it measures, or that it is an estimate. */
  readonly hint?: string;
  /**
   * The figure is one a person reads at a glance, drawn in the compact readout beside the duration instead of only
   * in its hover title. Providers mark the figures that matter at that size; the list's order does not decide it.
   */
  readonly inline?: true;
}
/** What console execute answers. */
export interface ExecuteAnswer {
  /** One source per result set, in the engine's order. */
  readonly results: readonly ResultSource[];
  readonly warnings: readonly Warning[];
  /**
   * The milliseconds the statement took until `execute` answered. Of a result whose rows are still coming then, which
   * its source says as it closes (`SourceEnd`), the host adds what it waits for them and for that close.
   */
  readonly executionTimeMs: number;
  /**
   * Whether the session applied the page it was sent: the rows its first result answers start at the page's offset
   * and hold at most its limit, by whichever means, a statement rewritten to carry the bound or a cursor skipped to the
   * offset and stopped at the limit. False where the rows start at the first whatever the page, which then runs the
   * same at every offset. The host offers a next page only where this is true and the session honours `offset`.
   */
  readonly pageApplied: boolean;
  /** The provider's figures for the statement, in its order; absent where the engine reports none. */
  readonly stats?: readonly QueryStat[];
  /**
   * Set when the provider applied a bound of its own. Where only the end of a result whose rows are still coming tells
   * it, its source says so as it closes (`SourceEnd`).
   */
  readonly boundApplied?: true;
  /**
   * The session state after the statement; answered to every statement sent with `transaction`. Of one whose rows are
   * still being read, the state now, and its source says the one after it as it closes (`SourceEnd`).
   */
  readonly sessionState?: SessionState;
}
export interface CancelRequest {
  readonly runId: string;
}
/** Whether the engine stopped the run. */
export interface CancelAnswer {
  readonly cancelled: boolean;
}
export interface EndScopeRequest {
  readonly scope: string;
}
/** Whether the scope's session held an open transaction, which is then rolled back. */
export interface EndScopeAnswer {
  readonly openTransaction: "none" | "rolled-back";
}
/**
 * What `console.transaction` is asked to do. `begin` may require the server to report the transaction state, so a
 * provider that cannot read it refuses the begin rather than answer a state it guessed.
 */
export type TransactionRequest = {
  readonly action: "begin";
  readonly requireReportedState?: true;
} | {
  readonly action: Exclude<TransactionAction, "begin">;
};
/**
 * The session state after a `console.transaction` call: `in-transaction`, an aborted transaction included,
 * `not-in-transaction`, or `unknown` when the provider cannot tell. Only `begin` may answer `stateReported`, whether the
 * server reported the transaction state.
 */
export interface TransactionAnswer {
  readonly sessionState: SessionState;
  readonly stateReported?: boolean;
}
/**
 * The console's calls. `execute` is mandatory; each optional facet is implemented exactly when the manifest's
 * `calls.console` offers it. Written as methods so an implementation over its own handle type is a
 * `ProviderImpl<unknown>` too: the handle is opaque to the host.
 */
export interface ConsoleImpl<Handle> {
  execute(handle: Handle, request: ExecuteRequest, ctx: CallContext): Promise<ExecuteAnswer>;
  cancel?(handle: Handle, request: CancelRequest, ctx: CallContext): Promise<CancelAnswer>;
  endScope?(handle: Handle, request: EndScopeRequest, ctx: CallContext): Promise<EndScopeAnswer>;
  transaction?(handle: Handle, request: TransactionRequest, ctx: CallContext): Promise<TransactionAnswer>;
}
/**
 * One container: its path, opaque and sent back exactly as answered, its name, its index into the engine's container
 * levels, whether the session is already in it where the engine says so, and the kinds it holds when it does not hold
 * every one.
 */
export interface Container {
  readonly path: readonly string[];
  readonly name: string;
  readonly level: number;
  readonly isSessionDefault?: boolean;
  readonly kinds?: readonly string[];
}
/** One piece of an object's key range the connection may read: one key, every key under a prefix, or a range. */
export type ObjectReadRange = {
  readonly key: string;
} | {
  readonly prefix: string;
} | {
  readonly start: string;
  readonly end: string;
};
/**
 * One object: its path, which addresses it, opaque and sent back exactly as answered, its name, which labels it, its
 * kind, the engine's word for a state a reader should act on, its counts where the engine has them, and the pieces of
 * its range the connection may read where they do not cover it.
 */
export interface DatabaseObject {
  readonly path: readonly string[];
  readonly name: string;
  readonly kind: string;
  readonly status?: string;
  readonly rowCount?: number;
  readonly sizeBytes?: number;
  readonly readRanges?: readonly ObjectReadRange[];
}
/**
 * The count of one kind in one container: a count, a count read from a bounded sample with the provider's sentence for
 * what bounded it, or the engine's sentence for a read that was refused.
 */
export type KindCount = {
  readonly count: number;
} | {
  readonly count: number;
  readonly sampledFrom: string;
} | {
  readonly unavailable: string;
};
/** One column of an object, as Studio's object detail carries it. */
export interface ColumnSchema {
  readonly name: string;
  readonly type: string;
  readonly baseType?: string;
  readonly declaredType?: string;
  readonly nullable: boolean;
  readonly isPrimary: boolean;
  readonly defaultValue?: string;
  readonly defaultExpression?: string;
  readonly provenance?: "sampled";
  readonly projectable?: boolean;
}
/** The kinds of constraint that own an index. */
export type IndexConstraint = "primary-key" | "unique" | "foreign-key" | "exclusion";
/** One index of an object. Its columns are a mutable list, as Studio's own type has them. */
export interface IndexSchema {
  readonly name: string;
  readonly columns: string[];
  readonly unique: boolean;
  /**
   * The kind of the constraint that owns the index: the engine built the index for the constraint and holds it while the
   * constraint stands, so an index statement does not manage it. State it where the engine refuses to drop the index
   * while the constraint stands, or refuses to create an index of that name, or has no index statement that can name it.
   * Leave it out for an index that index statements create and drop, including a unique index the engine also reports
   * as a constraint. A detail lists an owned index so that its columns read as indexed and, where `unique`, as unique; a
   * reader that writes index statements leaves it out.
   */
  readonly constraint?: IndexConstraint;
}
/** One foreign key of an object. */
export interface ForeignKeySchema {
  readonly columnName: string;
  /** The referenced table as the engine's dialect spells it, which a person reads. */
  readonly referencedTable: string;
  /**
   * The referenced table's path, segment by segment, in the form of `ObjectDetail.path`, where the package can say it.
   * A spelling joined with dots cannot be split again, since a quoted name may hold a dot, so a reader that names the
   * table in a statement takes this path. Absent where the package does not read it.
   */
  readonly referencedPath?: readonly string[];
  readonly referencedColumn: string;
}
/** One exclusion constraint of an object: its name and its definition as the engine prints it. */
export interface ExclusionConstraintSchema {
  readonly name: string;
  readonly definition: string;
}
/**
 * One object's columns, indexes and foreign keys, its indexes the engine's sentence where the read was refused, and its
 * exclusion constraints where the engine has them.
 */
export interface ObjectDetail {
  readonly path: readonly string[];
  readonly columns: readonly ColumnSchema[];
  readonly indexes: readonly IndexSchema[] | {
    readonly unavailable: string;
  };
  readonly foreignKeys: readonly ForeignKeySchema[];
  readonly exclusionConstraints?: readonly ExclusionConstraintSchema[];
}
/** Every object's detail of one kind in one container, and the bound that stopped the read short, when one did. */
export interface ObjectDetailBatch {
  readonly details: readonly ObjectDetail[];
  readonly truncated?: {
    readonly limit: number;
    readonly reason: string;
  };
}
/** List the containers under `parent`, or at the top level when it is absent. */
export interface TreeContainersRequest {
  readonly action: "containers";
  readonly parent?: readonly string[];
}
/** Count each kind's objects in one container. */
export interface TreeCountRequest {
  readonly action: "count";
  readonly container: readonly string[];
}
/** List one kind's objects in one container. */
export interface TreeListRequest {
  readonly action: "list";
  readonly container: readonly string[];
  readonly kind: string;
}
/** Describe one object of one kind. */
export interface TreeDescribeRequest {
  readonly action: "describe";
  readonly path: readonly string[];
  readonly kind: string;
}
/**
 * Describe every object of one kind in one container in one read, at most `limit` of them when it is sent, each default
 * as SQL text when `defaultSql` is sent.
 */
export interface TreeDescribeManyRequest {
  readonly action: "describeMany";
  readonly container: readonly string[];
  readonly kind: string;
  readonly limit?: number;
  readonly defaultSql?: true;
}
/** What `objects.tree` is asked to do: one request per action, each with its own members. */
export type TreeRequest = TreeContainersRequest | TreeCountRequest | TreeListRequest | TreeDescribeRequest | TreeDescribeManyRequest;
/** What a `containers` request answers. */
export interface TreeContainersAnswer {
  readonly containers: readonly Container[];
  /**
   * Sent only on a top-level listing (no `parent`) that answers no container: the provider's sentence for why its
   * inventory cannot be listed without configuration the session lacks, completing "could be listed:". An engine with
   * no container level reads no top-level listing, so it is never asked.
   */
  readonly needsConfiguration?: string;
}
/** What a `count` request answers: each kind's count, keyed by the kind. */
export interface TreeCountAnswer {
  readonly counts: Readonly<Record<string, KindCount>>;
}
/** What a `list` request answers. */
export interface TreeListAnswer {
  readonly objects: readonly DatabaseObject[];
}
/** What a `describe` request answers. */
export interface TreeDescribeAnswer {
  readonly detail: ObjectDetail;
}
/**
 * What `objects.tree` answers, one form per action, each told apart by its keys: a `describeMany` request answers an
 * `ObjectDetailBatch`.
 */
export type TreeAnswer = TreeContainersAnswer | TreeCountAnswer | TreeListAnswer | TreeDescribeAnswer | ObjectDetailBatch;
/**
 * The form a request of action `A` answers: the one `checkTreeAnswer` holds the answer to, so a reader past that check
 * reads its action's member as typed.
 */
export type TreeAnswerOf<A extends TreeAction> = {
  readonly containers: TreeContainersAnswer;
  readonly count: TreeCountAnswer;
  readonly list: TreeListAnswer;
  readonly describe: TreeDescribeAnswer;
  readonly describeMany: ObjectDetailBatch;
}[A];
/** What a source text is: `complete` runs as given, and `partial` is a body or a bare statement that does not. */
export type ObjectSourceForm = "complete" | "partial";
/**
 * Where a source text came from: `stored`, the author's own text; `regenerated`, the engine rebuilding it from its
 * catalog; `rendered`, a structured definition the provider prints as text.
 */
export type ObjectSourceOrigin = "stored" | "regenerated" | "rendered";
/** Whether a readable part can be submitted back, and the engine's sentence where it cannot. */
export type ObjectPartEdit = {
  readonly offered: true;
} | {
  readonly offered: false;
  readonly reason: string;
};
/**
 * One part of an object's source document: a readable text with its language, form and origin, the bound that cut it
 * and whether it can be edited; the engine's sentence for a part it cannot read; or a neutral statement about the
 * object, the engine's sentence marked `statement`. Every text and sentence is filled, never empty or whitespace only.
 */
export type ObjectSourcePart = {
  readonly id: string;
  readonly label: string;
  readonly text: string;
  readonly language: string;
  readonly form: ObjectSourceForm;
  readonly origin: ObjectSourceOrigin;
  readonly truncated?: {
    readonly limit: number;
    readonly reason: string;
  };
  readonly edit?: ObjectPartEdit;
} | {
  readonly id: string;
  readonly label: string;
  readonly unavailable: string;
} | {
  readonly id: string;
  readonly label: string;
  readonly unavailable: string;
  readonly statement: true;
};
/** One object's source document: the object's path and kind, as its request named them, and at least one part. */
export interface ObjectSourceDocument {
  readonly path: readonly string[];
  readonly kind: string;
  readonly parts: readonly [ObjectSourcePart, ...ObjectSourcePart[]];
}
/** Read the source document of the object `path` names, of kind `kind`. */
export interface SourceRequest {
  readonly path: readonly string[];
  readonly kind: string;
}
/**
 * One page of a walk of the engine's key space, under the shape the engine's object model states (`keyScan`): from
 * `cursor`, in the shape's spelling (`"0"` starts a walk), `count` keys, from 1 to the shape's `maxCount`, at most that
 * many or, under the shape's `count: "hint"`, about that many, and, where `pattern` is sent, only keys that begin with
 * it under the shape's prefix pattern, or that match it under its glob pattern, which the engine matches. An absent
 * pattern walks every key. The cursor is the one the previous page answered, sent back byte for byte; it crossed the
 * browser, so the package reads it as untrusted input: it parses it itself, refuses one it did not write, and takes
 * the walk's scope from `pattern` and `database` on every page, never from the cursor (`isKeyScanCursor` holds the
 * spellings). `level`, sent only as `true` and only to a shape that states `levels`, asks for one level of the key
 * space under the pattern instead of the walk of keys; its cursor is the one that level's previous page answered.
 * `database`, sent only as a non-negative safe integer and only to a shape that states `database: "numbered"`, names
 * the numbered database the page walks; a request that names none walks the database the session is in. Studio does
 * not hold the number to the databases the server has: the package reaches it inside its own session, under the
 * credential its open was handed, and refuses a number the server lacks in its own words.
 */
export interface KeyScanRequest {
  readonly cursor: string;
  readonly pattern?: string;
  readonly count: number;
  readonly level?: true;
  readonly database?: number;
}
/**
 * What one page of a key scan answers: the keys it read, each once, at most the request's count, or under the shape's
 * `count: "hint"` at most `ANSWER_LIST_MAX.keys`, and each beginning with its pattern under a prefix pattern (a glob
 * pattern is the engine's to match, and Studio does not hold a key to it); the cursor of the next page in the shape's
 * spelling, `"0"` where the walk reached its end and
 * nowhere else, which Studio hands back unchanged as the next request's and never reads; a short
 * descriptor of a key, by key, where the engine has one; the walk's total in the shape's `totalScope`, 0 under `none`
 * and a count under `database` and `walk`; under `database` alone, `clustered`, whether the keys and the total
 * describe one node of a clustered deployment, left out where the deployment did not say;
 * where the page read keys it left out, how many and why; and, where the engine cannot establish that the read is
 * complete, what it can say about it: `incomplete` where it can prove the read short and `unknown` otherwise, why the
 * read stopped, and each loss it can prove, every one a sentence. A page of a request that asks for a level also answers
 * `prefixes`, the folders one separator deeper than the pattern, an empty list where the level holds none; its keys
 * are the ones directly under the pattern, and keys and folders together are at most the request's count. A page of a
 * walk of keys answers no `prefixes`.
 */
export interface KeyScanAnswer {
  readonly keys: readonly string[];
  readonly prefixes?: readonly string[];
  readonly cursor: string;
  readonly types: Readonly<Record<string, string>>;
  readonly total: number;
  readonly clustered?: boolean;
  readonly skipped?: {
    readonly count: number;
    readonly reason: string;
  };
  readonly readOutcome?: {
    readonly scope: "incomplete" | "unknown";
    readonly endReason: string;
    readonly provenLoss?: readonly string[];
  };
}
/**
 * How an edit's apply sends what it sends, as the preview names it and the audit records it: a closed list, so a
 * package names one of these and no other. Studio never branches on it.
 */
export type EditStrategy = "guarded-atomic-batch" | "transactional-replace" | "replace-in-place-statement" | "replace-in-place-command" | "alter-in-place" | "temp-name-test-create";
/**
 * Where one piece of a step's text came from: text the package wrote, or the half-open range `start` to `end` of the
 * reader's text, in 0-based UTF-16 code units.
 */
export type EditSegment = {
  readonly from: "provider";
  readonly text: string;
} | {
  readonly from: "user";
  readonly start: number;
  readonly end: number;
};
/**
 * One round trip of an apply: the text that is sent, which is authoritative, the language the preview highlights it
 * as, and the map of where each piece of it came from, laid end to end over the text exactly.
 */
export interface EditStep {
  readonly text: string;
  readonly language: string;
  readonly segments: readonly [EditSegment, ...EditSegment[]];
}
/**
 * What one apply sends: one or more statements, or one command whose payload carries the reader's text between the
 * literal tokens before it and, where present, after it. `payloadLabel` names the payload in the preview and is never
 * sent.
 */
export type EditUnit = {
  readonly medium: "statement";
  readonly steps: readonly [EditStep, ...EditStep[]];
} | {
  readonly medium: "command";
  readonly name: string;
  readonly arguments: readonly string[];
  readonly payload: EditStep;
  readonly trailing?: readonly string[];
  readonly payloadLabel?: string;
};
/**
 * A session setting a plan depends on, in the engine's own spelling: `asserted` is read at the plan and compared at
 * the apply, and never written; `pinned` is set for the apply's own round trip only.
 */
export type EditSessionPin = {
  readonly mode: "asserted";
  readonly setting: string;
  readonly value: string;
} | {
  readonly mode: "pinned";
  readonly setting: string;
  readonly value: string;
};
/**
 * How an apply detects that the object moved since the plan read it: `guarded` closes the window, the compare and the
 * write one atomic unit; `compared` narrows it, the apply comparing in its own round trip; `unavailable` says the
 * package cannot produce a token, and why. `basis` names what the token is over.
 */
export type EditRevision = {
  readonly check: "guarded";
  readonly token: string;
  readonly basis: string;
  readonly scope: "server" | "connection";
} | {
  readonly check: "compared";
  readonly token: string;
  readonly basis: string;
  readonly scope: "server" | "connection";
} | {
  readonly check: "unavailable";
  readonly reason: string;
};
/**
 * The revision an apply request hands back: a `guarded` or `compared` one as the plan answered it, and an `unavailable`
 * one with no reason. A revision's reason is the package's words for the reader, which Studio may withhold from the
 * reader in its own sentence, so Studio hands no sentence back as the package's: the package knows the reason it gave.
 */
export type EditApplyRevision = Exclude<EditRevision, {
  readonly check: "unavailable";
}> | {
  readonly check: "unavailable";
};
/** A catalog surface and the value it answered, both as the engine spells them, the value never empty. */
export interface EditCatalogFact {
  readonly source: string;
  readonly observed: string;
}
/**
 * What a successful apply of a plan destroys besides the part it edits: a closed list, whose sentence Studio writes
 * from the class and the fact, so a package writes no prose for it.
 */
export type EditConsequenceClass = "replaces-whole-container" | "destroys-sibling-part" | "destroys-overloads" | "destroys-index" | "destroys-comment" | "forks-object" | "transfers-security-principal" | "changes-module-semantics";
/** One consequence of an apply: its class and the catalog fact it was read from. */
export interface EditConsequence {
  readonly loses: EditConsequenceClass;
  readonly fact: EditCatalogFact;
}
/**
 * Why a plan was not built, or an apply was refused: the text names another object (`identity`), the session may not
 * write the object (`privilege`), the text is wrong (`definition`), a precondition the plan placed failed (`guard`),
 * or the engine will not do this at all (`unsupported`).
 */
export type EditRefusalClass = "identity" | "privilege" | "definition" | "guard" | "unsupported";
/**
 * Where a refusal points, in the reader's text: a 1-based line and column within it, a place outside it, or none.
 */
export type EditPosition = {
  readonly within: "user";
  readonly line: number;
  readonly column: number;
} | {
  readonly within: "outside";
} | {
  readonly within: "none";
};
/**
 * A refusal: its class, the engine's or the package's sentence, the engine's code and hint where it has them, and
 * where it points.
 */
export interface EditRefusal {
  readonly refusal: EditRefusalClass;
  readonly sentence: string;
  readonly code?: string;
  readonly hint?: string;
  readonly at: EditPosition;
}
/** A text a part holds, with the language it is highlighted as, and the bound that cut it where one did. */
export interface EditText {
  readonly text: string;
  readonly language: string;
  readonly truncated?: {
    readonly limit: number;
    readonly reason: string;
  };
}
/**
 * Plan an edit of the part `partId` of the object `path` names, of kind `kind`, from `text`, the reader's text for that
 * part, never assembled, split or escaped.
 */
export interface EditPlanRequest {
  readonly action: "plan";
  readonly path: readonly string[];
  readonly kind: string;
  readonly partId: string;
  readonly text: string;
}
/** Read the text the part `partId` of the object `path` names, of kind `kind`, holds now, as a plan's read would. */
export interface EditCurrentRequest {
  readonly action: "current";
  readonly path: readonly string[];
  readonly kind: string;
  readonly partId: string;
}
/**
 * Apply the plan the reader approved to the part `partId` of the object `path` names, of kind `kind`: its strategy,
 * unit, session pins, revision and consequences as Studio sealed them, and never the reader's text again. An
 * `unavailable` revision comes back with no reason (`EditApplyRevision`).
 */
export interface EditApplyRequest {
  readonly action: "apply";
  readonly path: readonly string[];
  readonly kind: string;
  readonly partId: string;
  readonly strategy: EditStrategy;
  readonly unit: EditUnit;
  readonly session: readonly EditSessionPin[];
  readonly revision: EditApplyRevision;
  readonly consequences: readonly EditConsequence[];
}
/** What `objects.edit` is asked to do: one request per action, each with its own members. */
export type EditRequest = EditPlanRequest | EditCurrentRequest | EditApplyRequest;
/**
 * What a `plan` request answers: what an apply would send, the session pins and revision it depends on, what it would
 * destroy, and the text the part holds as the plan read it, never cut; or why no plan was built. The plan's identity
 * (its id, time, address, engine and server) is Studio's, so a package answers none of it.
 */
export type EditPlanAnswer = {
  readonly built: true;
  readonly strategy: EditStrategy;
  readonly unit: EditUnit;
  readonly session: readonly EditSessionPin[];
  readonly revision: EditRevision;
  readonly consequences: readonly EditConsequence[];
  readonly preimage: EditText;
} | {
  readonly built: false;
  readonly refusal: EditRefusal;
};
/** What a `current` request answers: the text the part holds now, cut and marked where the package bounded its read. */
export interface EditCurrentAnswer {
  readonly current: EditText;
}
/**
 * What an `apply` request answers: what the apply did, as the engine answered it, one of seven outcomes. Studio
 * measures the apply's duration, so a package answers none.
 */
export type EditApplyAnswer = {
  readonly outcome: "applied";
  readonly revision: EditRevision;
} | {
  readonly outcome: "applied-with-collateral";
  readonly lost: readonly [EditConsequence, ...EditConsequence[]];
  readonly revision: EditRevision;
} | {
  readonly outcome: "applied-elsewhere";
  readonly undone: boolean;
  readonly wrote?: string;
} | {
  readonly outcome: "conflict";
  readonly conflict: "object-changed";
  readonly current: EditText;
} | {
  readonly outcome: "conflict";
  readonly conflict: "engine-refused-concurrent";
  readonly sentence: string;
  readonly code?: string;
} | {
  readonly outcome: "refused";
  readonly refusal: EditRefusal;
} | {
  readonly outcome: "interrupted";
  readonly committed: "unknown" | "rolled-back";
  readonly sentence: string;
};
/** What `objects.edit` answers, one form per action. */
export type EditAnswer = EditPlanAnswer | EditCurrentAnswer | EditApplyAnswer;
/** The form a request of action `A` answers: the one `checkEditAnswer` holds the answer to. */
export type EditAnswerOf<A extends EditAction> = {
  readonly plan: EditPlanAnswer;
  readonly current: EditCurrentAnswer;
  readonly apply: EditApplyAnswer;
}[A];
/**
 * State what a reader is about to take of the object `path` names, of kind `kind`: its stored bytes as they are now, or
 * those of the older version `version` names, the engine's own id of it. `version` is sent only for a kind that states
 * `hasContentVersions`; it is the caller's text, 1 to `CONTENT_TEXT_MAX.version` characters, which the package reads as
 * untrusted input.
 */
export interface ContentStatRequest {
  readonly action: "stat";
  readonly path: readonly string[];
  readonly kind: string;
  readonly version?: string;
}
/**
 * Read `length` bytes from `offset`, counted from 0, of the revision `revision` of the object `path` names, of kind
 * `kind`. `revision` and `size` are the ones a `stat` of the object answered, handed back unchanged; `offset` is below
 * `size`, so an object of size 0 is never read; `length` is 1 to `CONTENT_CHUNK_MAX_BYTES` and may reach past the
 * object's end. No version is repeated here, so the revision's text alone must lead back to its bytes.
 */
export interface ContentReadRequest {
  readonly action: "read";
  readonly path: readonly string[];
  readonly kind: string;
  readonly revision: string;
  readonly size: number;
  readonly offset: number;
  readonly length: number;
}
/** What `objects.content` is asked for: one request per action, each with its own members. */
export type ContentRequest = ContentStatRequest | ContentReadRequest;
/**
 * The bytes a `stat` request names: the revision's size in bytes, a non-negative safe integer; the package's own text
 * for the revision those bytes are, holding whatever the package needs to read exactly them again, an older version's id
 * included, since a `read` hands back nothing else; the name a file of them would take, never empty; and their media
 * type, or null where the engine states none. Each text is 1 to its `CONTENT_TEXT_MAX` characters, any characters, which
 * the host cleans.
 */
export interface ContentStated {
  readonly size: number;
  readonly revision: string;
  readonly fileName: string;
  readonly mediaType: string | null;
}
/**
 * What a `stat` answers where the object, or what the session's account may read of it, is the reason its bytes are not
 * handed over: the sentence that says why, held to what a source part's `unavailable` is, not blank and at most
 * `SOURCE_CHARACTER_LIMIT` characters. A lost connection, a timeout and a cancelled call are raised, never answered.
 */
export interface ContentUnavailable {
  readonly unavailable: string;
}
/** What a `stat` request answers: the bytes it names, or why the package does not hand them over. */
export type ContentStatAnswer = ContentStated | ContentUnavailable;
/**
 * One range: exactly the bytes asked for, as they are stored, cut only by the object's end, so
 * `min(length, size - offset)` of them. A `Uint8Array`, a subclass such as a Buffer or a view into a larger buffer
 * included. The package does not write to that memory after it answered; the host reads the answer into a plain copy of
 * its own and keeps no reference to the package's memory.
 */
export interface ContentRange {
  readonly bytes: Uint8Array;
}
/**
 * What a `read` answers where the request's revision is gone: the object was replaced or deleted, or the engine
 * discarded the revision. An object that has moved on is no reason for it alone: a revision that can still be read, such
 * as an older version's, stays readable after the object is overwritten. The host then breaks the file off, or starts
 * again at offset 0 from a new `stat`. A failure that says nothing of the revision, such as a lost connection or a
 * refused right, is raised.
 */
export interface ContentChanged {
  readonly changed: true;
}
/** What a `read` request answers: its range, or that the revision can no longer be read. */
export type ContentReadAnswer = ContentRange | ContentChanged;
/** What `objects.content` answers, two closed forms per action. Every other failure is raised. */
export type ContentAnswer = ContentStatAnswer | ContentReadAnswer;
/** The forms a request of action `A` answers: the ones `checkContentAnswer` holds the answer to. */
export type ContentAnswerOf<A extends ContentAction> = {
  readonly stat: ContentStatAnswer;
  readonly read: ContentReadAnswer;
}[A];
/**
 * What the target of an upload is taken to be, as a look answered it: nothing, or the revision that was there. The
 * package puts it into the write as a condition where the engine can check one, and looks again right before the write
 * where it cannot.
 */
export type UploadExpected = {
  readonly state: "absent";
} | {
  readonly state: "revision";
  readonly revision: string;
};
/** The object an upload is of: the one `path` names, of kind `kind`, which may not exist yet. */
interface UploadTarget {
  readonly path: readonly string[];
  readonly kind: string;
}
/** State what a file put under the object's name would replace, and whether the name can hold one. */
export interface UploadLookRequest extends UploadTarget {
  readonly action: "look";
}
/**
 * Put `bytes`, a whole file of at most `UPLOAD_PART_BYTES` bytes, none included, where the target is what `expected`
 * says. `mediaType` is the reader's own, 1 to `UPLOAD_TEXT_MAX.mediaType` characters the package reads as untrusted
 * input, or null where the file states none. The bytes are the host's own copy, which the package may read until it
 * answers and no longer, and neither writes to nor transfers away. They may be a view into a larger buffer: a package
 * that hands on `bytes.buffer` instead of `bytes` would store what is beside the file.
 */
export interface UploadWholeRequest extends UploadTarget {
  readonly action: "whole";
  readonly expected: UploadExpected;
  readonly mediaType: string | null;
  readonly bytes: Uint8Array;
}
/** Begin an upload in parts of a file of `size` bytes, over `UPLOAD_PART_BYTES` and at most the kind's `maxBytes`. */
export interface UploadBeginRequest extends UploadTarget {
  readonly action: "begin";
  readonly expected: UploadExpected;
  readonly mediaType: string | null;
  readonly size: number;
}
/**
 * Put part `number`, counted from 1, of the upload `upload` names, the text its begin answered. `size` is the size its
 * begin named, so the part holds exactly the bytes of the file that stand there: `UPLOAD_PART_BYTES`, or what is left of
 * the file for the last one (`uploadPartBytes`). The host may send a part again whose answer
 * it lost, and the last one sent under a number is the one that counts. The bytes are held as a whole's are.
 */
export interface UploadPartRequest extends UploadTarget {
  readonly action: "part";
  readonly upload: string;
  readonly size: number;
  readonly number: number;
  readonly bytes: Uint8Array;
}
/**
 * Make the object from the parts of `upload`, where the target is still what `expected` says. `size` is the size its
 * begin named, and `receipts` what each part answered, in the parts' order, one for each part of that size.
 *
 * What follows it: after `changed` the parts are still there, and the host sends the finish again with what a new look
 * answered, once the person agreed, or an abort. After a raised error it sends an abort. After `unconfirmed` it looks
 * first, and an abort of an upload that is gone answers `aborted`. It never sends a whole, a begin or a finish again by
 * itself: a repeat whose first try succeeded would answer `changed`, which reads as nothing written.
 */
export interface UploadFinishRequest extends UploadTarget {
  readonly action: "finish";
  readonly upload: string;
  readonly expected: UploadExpected;
  readonly size: number;
  readonly receipts: readonly string[];
}
/** Give up the upload `upload` names, and with it every part the engine holds of it. */
export interface UploadAbortRequest extends UploadTarget {
  readonly action: "abort";
  readonly upload: string;
}
/** What `objects.upload` is asked for: one request per action, each with its own members. */
export type UploadRequest = UploadLookRequest | UploadWholeRequest | UploadBeginRequest | UploadPartRequest | UploadFinishRequest | UploadAbortRequest;
/**
 * The object that is there: its size in bytes, a non-negative safe integer; the package's own text for the revision it
 * is, 1 to `UPLOAD_TEXT_MAX.revision` characters, which `expected` hands back; and one sentence on what becomes of its
 * bytes when a file takes their place, not blank and at most `UPLOAD_TEXT_MAX.sentence` characters.
 */
export interface UploadThere {
  readonly size: number;
  readonly revision: string;
  readonly replaced: string;
}
/** What a look found under the object's name: an object, or null for nothing. */
export interface UploadLooked {
  readonly there: UploadThere | null;
}
/**
 * What a look answers where the object takes no file, such as one whose name the engine cannot store or one of a
 * connection whose own settings allow no write: the sentence that says why, held to what `UploadThere.replaced` is. A
 * lost connection, a timeout and a right the server refused are raised, never answered.
 */
export interface UploadRefused {
  readonly refused: string;
}
/**
 * The file is stored: its size in bytes, exactly the bytes the request put, and what the reader is told beside it, at
 * most `UPLOAD_NOTICES_MAX` sentences, each held to what `UploadThere.replaced` is.
 */
export interface UploadDone {
  readonly size: number;
  readonly notices: readonly string[];
}
/** What a write answers where the target is not what `expected` says, and nothing was written; nothing else is this. */
export interface UploadChanged {
  readonly changed: true;
}
/**
 * What a whole or a finish answers where the write was sent and its answer was lost or cannot be read, or where what is
 * stored is not the file: the object may or may not be stored. One sentence that says so and what to look at, held to
 * what `UploadThere.replaced` is. It is an answer and no error, since a raised error says the write was not carried out
 * and the host may show words of its own for one. A begin has no such form: a lost answer there is raised, and what it
 * may leave is an open upload.
 */
export interface UploadUnconfirmed {
  readonly unconfirmed: string;
}
/** What a begin answers: the package's own text for the upload, all it is handed again, 1 to `UPLOAD_TEXT_MAX.upload`. */
export interface UploadBegun {
  readonly upload: string;
}
/** What a part answers: the package's own text for the part it stored, 1 to `UPLOAD_TEXT_MAX.receipt` characters. */
export interface UploadPartAnswer {
  readonly receipt: string;
}
/** What an abort answers once the engine holds none of the upload's parts, also where the upload was gone already. */
export interface UploadAborted {
  readonly aborted: true;
}
/** The forms a request of action `A` answers: the ones `checkUploadAnswer` holds the answer to. */
export type UploadAnswerOf<A extends UploadAction> = {
  readonly look: UploadLooked | UploadRefused;
  readonly whole: UploadDone | UploadChanged | UploadUnconfirmed;
  readonly begin: UploadBegun | UploadChanged;
  readonly part: UploadPartAnswer;
  readonly finish: UploadDone | UploadChanged | UploadUnconfirmed;
  readonly abort: UploadAborted;
}[A];
/**
 * What `objects.upload` answers, the closed forms of each action. Every other failure is raised, and an error a
 * whole or a finish raises says that the write was not carried out: one whose outcome is not known answers `unconfirmed`.
 */
export type UploadAnswer = UploadAnswerOf<UploadAction>;
/**
 * The object facets. Each is implemented exactly when the manifest's `calls.objects` offers it. Written as methods so
 * an implementation over its own handle type is a `ProviderImpl<unknown>` too.
 */
export interface ObjectsImpl<Handle> {
  tree?(handle: Handle, request: TreeRequest, ctx: CallContext): Promise<TreeAnswer>;
  source?(handle: Handle, request: SourceRequest, ctx: CallContext): Promise<ObjectSourceDocument>;
  keyScan?(handle: Handle, request: KeyScanRequest, ctx: CallContext): Promise<KeyScanAnswer>;
  /**
   * The object edit: plan, read the part's current text, or apply, by the request's action. The package's own guard
   * (its revision's check) is what closes the window between a read and a write; Studio's compare of the current text
   * before an apply narrows it.
   */
  edit?(handle: Handle, request: EditRequest, ctx: CallContext): Promise<EditAnswer>;
  /**
   * An object's stored bytes: what they are now, or one range of the revision a stat answered, by the request's action.
   * The package reads every range from exactly that revision or answers `{ changed: true }`, which keeps a file from being
   * made of two versions.
   */
  content?(handle: Handle, request: ContentRequest, ctx: CallContext): Promise<ContentAnswer>;
  /**
   * A file put under an object's name, by the request's action. The package keeps nothing between two calls, so any
   * process may answer the next one, and refuses every write on a session opened with
   * `policy.readOnly` or with `policy.refuseWrites`, the connection's own read-only mode.
   */
  upload?(handle: Handle, request: UploadRequest, ctx: CallContext): Promise<UploadAnswer>;
}
/**
 * What `maintenance.run` is asked to run: one operation the session's engine lists, on the object or session `target`
 * names in the namespace `container` names. An absent `target` runs the operation over the whole database, and an
 * absent `container` names none.
 */
export interface MaintenanceRunRequest {
  readonly operation: MaintenanceOperation;
  /** The object a per-row control names, or the session id a `kill` ends. */
  readonly target?: string;
  /** The namespace the target lives in, by the engine's own meaning: a schema, a database, an owner, a bucket. */
  readonly container?: string;
}
/**
 * What `maintenance.run` answers: whether the engine took the operation, how long it ran in milliseconds and the
 * engine's sentence, and, for an operation whose answer is a table, its rows and their fields; `fields` is present
 * whenever `rows` is, and every row value is in the value codec's domain.
 */
export interface MaintenanceRunAnswer {
  readonly success: boolean;
  readonly executionTime: number;
  readonly message: string;
  readonly rows?: readonly Readonly<Record<string, unknown>>[];
  /** The order of the columns of `rows`. */
  readonly fields?: readonly string[];
}
/**
 * What `maintenance.preview` is asked to read: what one per-row operation would do to the object `path` addresses,
 * container levels first and the object last, so `path` is never empty.
 */
export interface MaintenancePreviewRequest {
  readonly operation: MaintenanceOperation;
  readonly path: readonly string[];
}
/** One figure a maintenance preview rests on, printed as a label and its value. */
export interface MaintenanceFact {
  readonly label: string;
  readonly value: string;
}
/**
 * What `maintenance.preview` answers: one sentence of what the operation will do, the facts it rests on, the
 * preflight's sentence where one refuses the operation, and how fresh or exact the facts are.
 */
export interface MaintenancePreview {
  readonly summary: string;
  readonly facts: readonly MaintenanceFact[];
  readonly refusal?: string;
  readonly note?: string;
}
/**
 * The maintenance facets. Each is implemented exactly when the manifest's `calls.maintenance` offers it. Written as
 * methods so an implementation over its own handle type is a `ProviderImpl<unknown>` too.
 */
export interface MaintenanceImpl<Handle> {
  run?(handle: Handle, request: MaintenanceRunRequest, ctx: CallContext): Promise<MaintenanceRunAnswer>;
  preview?(handle: Handle, request: MaintenancePreviewRequest, ctx: CallContext): Promise<MaintenancePreview>;
}
/** A monitoring panel, `$defs/monitoringPanels`' keys: the vocabulary an engine's `facets.monitoring` states. */
export type MonitoringPanel = keyof MonitoringPanels;
/** Read the overview panel. */
export interface MonitoringOverviewRequest {
  readonly panel: "overview";
}
/** Read the performance panel. */
export interface MonitoringPerformanceRequest {
  readonly panel: "performance";
}
/** Read the slow queries panel: at most `limit` queries, a bound the host resolves. */
export interface MonitoringSlowQueriesRequest {
  readonly panel: "slowQueries";
  readonly limit: number;
}
/** Read the active sessions panel: at most `limit` sessions, a bound the host resolves. */
export interface MonitoringActiveSessionsRequest {
  readonly panel: "activeSessions";
  readonly limit: number;
}
/** Read the table statistics panel: the tables of `schema`, or of every user schema when it is absent. */
export interface MonitoringTablesRequest {
  readonly panel: "tables";
  readonly schema?: string;
}
/** Read the index statistics panel: the indexes of `schema`, or of every user schema when it is absent. */
export interface MonitoringIndexesRequest {
  readonly panel: "indexes";
  readonly schema?: string;
}
/** Read the storage panel. */
export interface MonitoringStorageRequest {
  readonly panel: "storage";
}
/**
 * What `monitoring.panel` is asked to read: one request per panel, each told apart by its `panel` and with its own
 * members.
 */
export type MonitoringPanelRequest = MonitoringOverviewRequest | MonitoringPerformanceRequest | MonitoringSlowQueriesRequest | MonitoringActiveSessionsRequest | MonitoringTablesRequest | MonitoringIndexesRequest | MonitoringStorageRequest;
/** What an overview metric's number counts: a plain count, a rate per second, bytes, a percentage, 0 to 100, or a time. */
export type OverviewMetricUnit = "count" | "per-second" | "bytes" | "percent" | "milliseconds";
/** Whether an overview metric needs a person: the package decides it, since only the engine knows its own limits. */
export type OverviewMetricStatus = "ok" | "warning" | "critical";
/**
 * One figure of an engine's own on its overview, for an engine whose state is not a database size and a table count: a
 * message broker's waiting messages, a cluster's unassigned shards. `id` is a short name that stays the same from one
 * read to the next, so a host can follow the figure over time, and `label` is what a person reads. `unit` is stated for
 * a number alone. A figure the engine did not publish is left out of the list, never answered as 0.
 */
export interface OverviewMetric {
  readonly id: string;
  readonly label: string;
  readonly value: number | string;
  readonly unit?: OverviewMetricUnit;
  readonly status?: OverviewMetricStatus;
  readonly detail?: string;
}
/**
 * The overview panel: the server's version and uptime, when it started, its open connections where the engine measures
 * them, its connection ceiling, where `0` says none is published, its size, in bytes where the engine publishes a byte
 * figure, and its table and index counts, the table count a floor where `tableCountSampledFrom` says what it counted.
 * `metrics` holds the engine's own figures, in the order they are shown; the other members stay required beside it,
 * and a host that draws the metrics may leave the size and the counts out.
 */
export interface DatabaseOverview {
  readonly version: string;
  readonly uptime: string;
  readonly startTime?: Date;
  readonly activeConnections?: number;
  readonly maxConnections: number;
  readonly databaseSize: string;
  readonly databaseSizeBytes?: number;
  readonly tableCount: number;
  readonly tableCountSampledFrom?: string;
  readonly indexCount: number;
  readonly metrics?: readonly OverviewMetric[];
}
/**
 * The performance panel, each figure present only where the engine measures it: the cache hit ratio as a percentage,
 * the engine's advice for a low one, transactions and queries per second, buffer pool usage as a percentage, deadlocks
 * and checkpoint write time.
 */
export interface PerformanceMetrics {
  readonly cacheHitRatio?: number;
  readonly cacheHitAdvice?: string;
  readonly transactionsPerSecond?: number;
  readonly queriesPerSecond?: number;
  readonly bufferPoolUsage?: number;
  readonly deadlocks?: number;
  readonly checkpointWriteTime?: string;
}
/** One slow query, with its statistics. */
export interface SlowQueryStats {
  readonly queryId?: string;
  readonly query: string;
  readonly calls: number;
  readonly totalTime: number;
  readonly avgTime: number;
  readonly minTime?: number;
  readonly maxTime?: number;
  readonly rows: number;
  readonly sharedBlksHit?: number;
  readonly sharedBlksRead?: number;
}
/** Which summary card a session counts toward; `waiting` is a session that is blocked. */
export type SessionActivity = "active" | "idle" | "idle-in-transaction" | "waiting" | "other";
/**
 * One session: its engine's own status word in `state`, the card it counts toward where the engine classifies its
 * vocabulary, and `terminable` false on a row the engine's kill cannot end.
 */
export interface ActiveSessionDetails {
  readonly pid: number | string;
  readonly user: string;
  readonly database: string;
  readonly applicationName?: string;
  readonly clientAddr?: string;
  readonly state: string;
  readonly activity?: SessionActivity;
  readonly query: string;
  readonly queryStart?: Date;
  readonly duration: string;
  readonly durationMs: number;
  readonly waitEventType?: string;
  readonly waitEvent?: string;
  readonly blocked?: boolean;
  readonly terminable?: boolean;
}
/** One table's statistics, each count and size present only where the engine publishes it. */
export interface TableStats {
  readonly schemaName: string;
  readonly tableName: string;
  readonly rowCount?: number;
  readonly liveRowCount?: number;
  readonly deadRowCount?: number;
  readonly tableSize?: string;
  readonly tableSizeBytes?: number;
  readonly indexSize?: string;
  readonly indexSizeBytes?: number;
  readonly totalSize: string;
  readonly totalSizeBytes: number;
  readonly lastVacuum?: Date;
  readonly lastAnalyze?: Date;
  readonly bloatRatio?: number;
}
/** One index's statistics. Its columns are a mutable list, as Studio's own type has them. */
export interface IndexStats {
  readonly schemaName: string;
  readonly tableName: string;
  readonly indexName: string;
  readonly indexType?: string;
  readonly columns: string[];
  readonly isUnique: boolean;
  readonly isPrimary: boolean;
  readonly indexSize: string;
  readonly indexSizeBytes?: number;
  readonly scans: number;
  readonly usageRatio?: number;
}
/** One storage area: its name, where it lives, its size and usage, and its write-ahead log's size where it has one. */
export interface StorageStats {
  readonly name: string;
  readonly location?: string;
  readonly size: string;
  readonly sizeBytes: number;
  readonly usagePercent?: number;
  readonly walSize?: string;
  readonly walSizeBytes?: number;
}
/**
 * What `monitoring.panel` answers: one form per panel with exactly one key, the panel's own, holding what that panel
 * reads, which is the monitoring payload's member for that panel.
 */
export type MonitoringPanelAnswer = {
  readonly overview: DatabaseOverview;
} | {
  readonly performance: PerformanceMetrics;
} | {
  readonly slowQueries: readonly SlowQueryStats[];
} | {
  readonly activeSessions: readonly ActiveSessionDetails[];
} | {
  readonly tables: readonly TableStats[];
} | {
  readonly indexes: readonly IndexStats[];
} | {
  readonly storage: readonly StorageStats[];
};
/**
 * The counts of the session's own pool: its connections in all, the idle and the active ones, the requests waiting for
 * one, and the configured ceiling where the provider reports one.
 */
export interface PoolStats {
  readonly total: number;
  readonly idle: number;
  readonly active: number;
  readonly waiting: number;
  readonly max?: number;
}
/**
 * The monitoring facets. Each is implemented exactly when the manifest's `calls.monitoring` offers it. Written as
 * methods so an implementation over its own handle type is a `ProviderImpl<unknown>` too.
 */
export interface MonitoringImpl<Handle> {
  panel?(handle: Handle, request: MonitoringPanelRequest, ctx: CallContext): Promise<MonitoringPanelAnswer>;
  poolStats?(handle: Handle, ctx: CallContext): Promise<PoolStats>;
}
/** One of the slowest queries a health answer names. */
export interface SlowQuery {
  readonly query: string;
  readonly calls: number;
  readonly avgTime: string;
}
/** One session a health answer names. */
export interface ActiveSession {
  readonly pid: number | string;
  readonly user: string;
  readonly database: string;
  readonly state: string;
  readonly query: string;
  readonly duration: string;
}
/**
 * What `health` answers: the count of open connections where the engine measures it, left out where it cannot and never
 * a zero in its place, the database's size, its cache hit ratio, its slowest queries and its sessions. Beside them, where
 * the server reports them about itself, its uptime and description as it renders them and the health read's own round
 * trip in milliseconds, each left out where the package does not read it.
 */
export interface HealthInfo {
  readonly activeConnections?: number;
  readonly databaseSize: string;
  readonly cacheHitRatio: string;
  readonly slowQueries: readonly SlowQuery[];
  readonly activeSessions: readonly ActiveSession[];
  readonly uptime?: string;
  readonly description?: string;
  readonly roundTripMs?: number;
}
/**
 * One caution a Test Connection check answers: `text`, the caution in the package's own words, and `id`, where the
 * package names the caution, a stable name in a declared caution id's form, which Studio logs and never shows.
 */
export interface CheckCaution {
  readonly text: string;
  readonly id?: string;
}
/** What a Test Connection check answers: the cautions it found, in the order Studio shows them, none where it found none. */
export interface TestConnectionCheckAnswer {
  readonly cautions: readonly CheckCaution[];
}
/**
 * The Test Connection facets. Each is implemented exactly when the manifest's `calls.testConnection` offers it. Written
 * as methods so an implementation over its own handle type is a `ProviderImpl<unknown>` too.
 */
export interface TestConnectionImpl<Handle> {
  /**
   * The cautions a user's Test Connection shows beside a successful open.
   *
   * Studio calls it only for a user's Test Connection (the connection dialog's Test and Save, and a library host's
   * `testConnectionWarnings`), once per test, on the handle the test's `open` answered, after that open and before its
   * `health`; never on any other path, so a check may send what no other call should. It answers cautions, never an
   * error: a throw, an answer past `ctx.deadline` and an answer outside the form are the package's defect, which Studio
   * logs and shows as its own caution that a check did not finish, with no text of the package's.
   *
   * `ctx.deadline` is at most `TEST_CONNECTION_CHECK_BUDGET_MS` ahead, and `ctx.signal` aborts at it: a check bounds its
   * own probes inside it and answers what it found, naming in a caution what it did not reach, and stops when the
   * signal aborts, since Studio then reads the session's health and closes it.
   *
   * A check sends only to the endpoints its open reached, under the session's TLS and through `ctx.socketEgress`, with
   * what its open kept in the handle, and changes nothing a user could observe once it returns: a server session it
   * creates it releases, and it may send a request the open did not, such as one without the credential, to learn what
   * the server allows.
   *
   * Each caution is the package's own sentence, never a caught error's or a library's text, at most
   * `CHECK_CAUTION_TEXT_MAX` UTF-16 code units, with no control character, line or paragraph separator, bidi control or
   * direction mark, so a name of the server's objects it carries is written escaped; at most `CHECK_CAUTIONS_MAX` of
   * them. Its words depend only on what the server reports, in a fixed order, since the dialog's second Save stops again
   * on a caution that changed. Where the engine's record grants the package its own words, Studio shows each text
   * through core's scrub; where it does not, Studio shows one sentence naming their count and logs each.
   */
  check?(handle: Handle, ctx: CallContext): Promise<TestConnectionCheckAnswer>;
}
/**
 * What `agent.reading` is asked to read: the curated reading `reading` names by its id, one an engine's statement
 * language states (`statementLanguageData.agent.readings`), with `input`, the values the model wrote for its fields by
 * the field's name, each one of the kind and within the bound its field states and every required field present
 * (`checkAgentReadingRequest` holds the host to it); `maxRows`, the most rows the answer may carry, from 1 to the
 * reading's `rowCeiling`; and `maxBytes`, the most bytes of rows the run may carry, a positive whole number.
 */
export interface AgentReadingRequest {
  readonly reading: string;
  readonly input: Readonly<Record<string, string>>;
  readonly maxRows: number;
  readonly maxBytes: number;
}
/**
 * What `agent.reading` answers, one of three closed forms, told apart by `kind`: `rows`, the reading's columns and its
 * rows, each row an array of one cell for each column, in the value codec's domain, and at most the request's `maxRows`
 * of them; `refused`, with `code`, one of the codes the reading's `refusals` state, where the engine's fact keeps it
 * from answering; `over-ceiling`, where the reading holds more rows than the request's `maxRows`, which the package may
 * answer instead of reading them all. `checkAgentReadingAnswer` reads it.
 */
export type AgentReadingAnswer = {
  readonly kind: "rows";
  readonly columns: readonly Column[];
  readonly rows: readonly (readonly unknown[])[];
} | {
  readonly kind: "refused";
  readonly code: string;
} | {
  readonly kind: "over-ceiling";
};
/**
 * An agent reading's answer as the host's check read it (`checkAgentReadingAnswer`): `rows` and `over-ceiling` as
 * `AgentReadingAnswer` states them, and a declared refusal with `refusal`, the row the reading states for its code, so
 * the host reads the refusal's words without looking the code up again.
 */
export type DeclaredAgentReadingAnswer = Extract<AgentReadingAnswer, {
  kind: "rows";
}> | {
  readonly kind: "refused";
  readonly code: string;
  readonly refusal: AgentReadingRefusal;
} | Extract<AgentReadingAnswer, {
  kind: "over-ceiling";
}>;
/**
 * The agent facets. Each is implemented exactly when the manifest's `calls.agent` offers it. Written as methods so an
 * implementation over its own handle type is a `ProviderImpl<unknown>` too.
 */
export interface AgentImpl<Handle> {
  /**
   * Answers one curated reading an engine's statement language states, on the handle of the engine's read-only
   * statement session, the session opened with `readOnly` and `sendsStatements` in its policy: the input is the
   * model's and reaches the engine, so the reading is a data read under the engine's read boundary.
   *
   * Studio checks the request before the call (`checkAgentReadingRequest`), so a package is never handed a reading its
   * engine does not state or an input outside the reading's fields, and reads the answer after it
   * (`checkAgentReadingAnswer`), so an answer outside its closed forms is refused as the package's defect and never
   * read. A reading answers `over-ceiling` rather than cutting its rows, and `refused` with one of its declared codes
   * for the engine's fact, never for a failure of the read, which it raises as an error.
   */
  reading?(handle: Handle, request: AgentReadingRequest, ctx: CallContext): Promise<AgentReadingAnswer>;
}
/** A package's implementation: the functions the host calls, keyed by the path of each call's name. */
export interface ProviderImpl<Handle> {
  open(ctx: OpenContext): Promise<OpenAnswer<Handle>>;
  close(handle: Handle, ctx: CallContext): Promise<void>;
  /** Reaches the engine and answers its health; every session answers it. */
  health(handle: Handle, ctx: CallContext): Promise<HealthInfo>;
  readonly console: ConsoleImpl<Handle>;
  /** The object facets; may be absent, or an empty record, when the implementation offers none. */
  readonly objects?: ObjectsImpl<Handle>;
  /** The maintenance facets; may be absent, or an empty record, when the implementation offers none. */
  readonly maintenance?: MaintenanceImpl<Handle>;
  /** The monitoring facets; may be absent, or an empty record, when the implementation offers none. */
  readonly monitoring?: MonitoringImpl<Handle>;
  /** The Test Connection facets; may be absent, or an empty record, when the implementation offers none. */
  readonly testConnection?: TestConnectionImpl<Handle>;
  /** The agent facets; may be absent, or an empty record, when the implementation offers none. */
  readonly agent?: AgentImpl<Handle>;
}
/**
 * The record a package's entry default-exports: a plain object, with no class and no brand, because several copies
 * of the SDK may share Studio's process and a brand of one copy means nothing to another.
 */
export interface ProviderModule {
  readonly contract: typeof PROVIDER_CONTRACT;
  /** A deep-frozen copy of the manifest the package passed; the schema admits it at the loader, not here. */
  readonly manifest: unknown;
  readonly impl: ProviderImpl<unknown>;
  /**
   * The package's function table, by engine id and then by name, present exactly where the package exports functions
   * its manifest names at the table's slots (`FUNCTION_TABLE_SLOTS`).
   */
  readonly functions?: ProviderFunctions;
}
/**
 * The building blocks every composed agent statement shares: the
 * refusal a composer throws and its reason codes, the catalog selector and its validation, the catalog read and plan
 * estimate shapes, and `equalsClause`, which writes a selector's narrowing with the literal writer it is handed.
 *
 * Studio's own engine overlays and a provider package's composers use the same functions, so one selector is refused
 * or narrowed the same way on both. Pure, engine-neutral and free of imports, so it loads in a browser as on a server.
 */
/**
 * How an engine asks for its estimating plan: a statement prefix, or a session mode the provider sets around the
 * statement it is given unchanged.
 */
export type AgentPlanEstimate = {
  readonly kind: "prefix";
  /** A model that writes this prefix in front of its statement has it removed before the composer adds its own. */
  readonly prefix: string;
} | {
  readonly kind: "session-mode";
  readonly mode: "estimate-plan";
};
/** Every reason a composer refuses a request, in the order `AgentComposedSqlDenyCode` states them. */
export declare const AGENT_COMPOSED_SQL_DENY_CODES: readonly ["UNSUPPORTED_DIALECT", "INVALID_SELECTOR", "SELECTOR_UNSUPPORTED_BY_DIALECT", "INVALID_STATEMENT"];
export type AgentComposedSqlDenyCode =
/**
 * This dialect has no verified composition: only an engine whose dialect supplies a catalog read is served one, and
 * anything else is refused rather than served a statement nobody ran against that engine's catalog.
 */
"UNSUPPORTED_DIALECT" |
/** Blank, over-long, or carrying a character that cannot be safely quoted. */
"INVALID_SELECTOR" |
/** A well-formed selector that has no meaning for this engine. */
"SELECTOR_UNSUPPORTED_BY_DIALECT" |
/** Nothing to explain. */
"INVALID_STATEMENT";
/**
 * Raised when no statement can honestly be composed. Studio maps it to a typed tool outcome; it is never surfaced as a
 * database failure, because no database was reached. A package bundles its own copy of the SDK, so Studio reads a
 * thrown value by its own data property `reasonCode`, never by its class.
 */
export declare class AgentComposedSqlError extends Error {
  readonly reasonCode: AgentComposedSqlDenyCode;
  constructor(message: string, reasonCode: AgentComposedSqlDenyCode);
}
/**
 * The widest identifier limit among the engines Studio serves (128 characters; others allow 63 or 64). A selector
 * longer than any engine could name is not a narrowing request, and bounding it keeps a multi-megabyte string out of a
 * composed statement.
 */
export declare const MAX_CATALOG_SELECTOR_LENGTH = 128;
/**
 * Which inventory a catalog read asks for: four kinds rather than one wide statement, each one bounded read. Only
 * `statistics` reads estimates: what the engine already recorded about table sizes and column distributions, computing
 * nothing.
 */
export type AgentCatalogKind = "columns" | "relations" | "indexes" | "statistics";
export interface AgentCatalogSelector {
  /** Defaults to the column inventory, which is what a bare `inspect_schema` means. */
  readonly kind?: AgentCatalogKind;
  readonly schema?: string;
  readonly table?: string;
}
/** Catalog rows as a catalog read answers them: the columns in order, and each row keyed by those columns. */
export interface AgentCatalogRows {
  readonly fields: readonly string[];
  readonly rows: readonly Record<string, unknown>[];
}
/**
 * How an engine reads its catalog: one composer per kind; the fold from a selector's schema to the name a policy target
 * declares, absent when the name is declared as written; the one retry a refused read may take, absent when there is
 * none; whether the composed statement is a command rather than a SELECT; and the row mapper, absent when the composed
 * statement answers the catalog rows itself.
 */
export interface AgentCatalogRead {
  readonly compose: Readonly<Record<AgentCatalogKind, (selector: AgentCatalogSelector) => string>>;
  readonly declaredSchema?: (schema: string) => string;
  readonly retry?: {
    /** Whether a database error is the one this retry answers. */
    readonly matches: (message: string) => boolean;
    /** The statement to send instead. A rewrite that changes nothing is not sent. */
    readonly rewrite: (sql: string) => string;
  };
  /**
   * Declared by an engine whose catalog answers only to a command, never to a SELECT. The statement fence admits such a
   * command only by identity, on the catalog read alone. A claim, granted only where the
   * engine's register row grants it as well.
   */
  readonly commandShaped?: true;
  /**
   * The rows of one kind as the engine answered them, turned into the catalog rows that kind reads as. Pure: it never
   * throws on an engine answer, never writes into it, keeps no row it was not given, and keys every row by the columns
   * it declares.
   */
  readonly mapRows?: (kind: AgentCatalogKind, rows: readonly Record<string, unknown>[]) => AgentCatalogRows;
}
/**
 * Validates one selector value and returns it trimmed: refused as `INVALID_SELECTOR` when blank, longer than
 * `MAX_CATALOG_SELECTOR_LENGTH`, or carrying any backslash, since the statement guard reads a quoted literal with
 * backslash escapes, so a trailing backslash would make the closing quote read as escaped. Any backslash is refused,
 * not only a trailing one, so the rule's boundary does not depend on where in the name the character sits.
 *
 * @throws {AgentComposedSqlError} `INVALID_SELECTOR`, naming `field`.
 */
export declare function assertSelector(value: string, field: string): string;
/**
 * `AND <column> = <literal>`, the literal written by `quoteLiteral`, the literal writer the engine's SQL writing names,
 * which Studio hands a package's composer; or nothing when the selector is absent.
 *
 * @throws {AgentComposedSqlError} `INVALID_SELECTOR` for a value `assertSelector` refuses.
 */
export declare function equalsClause(column: string, value: string | undefined, field: string, quoteLiteral: (value: string) => string): string;
/** `T` with every member writable, as a builder fills it. */
type Writable<T> = { -readonly [K in keyof T]: T[K]; };
/** The rows of each catalog kind one capture read, keyed by the kind that read them. */
export type CatalogRows = ReadonlyMap<AgentCatalogKind, readonly Record<string, unknown>[]>;
/** One table a capture builder fills: its name, its writable columns, indexes and foreign keys, and its kind. */
export interface MutableTable {
  readonly name: string;
  readonly columns: Writable<ColumnSchema>[];
  readonly indexes: Writable<IndexSchema>[];
  readonly foreignKeys: Writable<ForeignKeySchema>[];
  /** The declared kind id this entry was identified as, where the catalog said. */
  readonly kind?: string;
}
/** The tables a capture builder answers, keyed by each table's own name. */
export type TableIndex = Map<string, MutableTable>;
/** One table as Studio reads a capture's answer: the members of `MutableTable`, read only. */
export interface CapturedTable {
  readonly name: string;
  readonly columns: readonly ColumnSchema[];
  readonly indexes: readonly IndexSchema[];
  readonly foreignKeys: readonly ForeignKeySchema[];
  readonly kind?: string;
}
/** What a catalog row's engine word resolves to: a declared kind id, or nothing. */
export type ComposedKindResolver = (word: unknown) => string | undefined;
/**
 * How one dialect's inventory is read: which catalog kinds to ask for, and how to turn their rows into tables.
 *
 * A dialect that states no capture gets no composed snapshot: its inventory is the provider's own object surface.
 * Composing a catalog statement and reading its rows back into an inventory are two questions, so a dialect can
 * honestly answer the first before the second; one that composes but declares no capture yields no composed snapshot,
 * which is the safe direction.
 */
export interface AgentCatalogCapture {
  /** The catalog kinds read, in order: the statement order, and so the fingerprint and the ledger bytes. */
  readonly kinds: readonly AgentCatalogKind[];
  /** The tables the rows of `kinds` read as, each kind resolved through `kindOf`. */
  readonly build: (rows: CatalogRows, kindOf: ComposedKindResolver) => ReadonlyMap<string, CapturedTable>;
  /**
   * The engine's own word for what a relation is, mapped onto the kind id the provider declares.
   *
   * Two vocabularies meet here and only one of them may reach a run. The catalog answers the engine's word, and what
   * the object tree, the object routes and a run's addressable objects speak is the provider's declared kind id, so
   * the map's right-hand side is the provider's own ids. An engine word with no entry, and an id the connection does
   * not declare, both resolve to no kind: the object still reaches the model, named and with its columns, under no
   * word at all, since a kind the provider never declared is one the tree draws no folder for, and a run and the tree
   * would disagree about what a thing is.
   */
  readonly kindWords: Readonly<Record<string, string>>;
}
/** Applies `change` to a known table, and drops the row when there is no such table. */
export declare function attach(tables: TableIndex, name: string, change: (table: MutableTable) => void): void;
/** Marks the column named `columnName` of `table` as part of its primary key. */
export declare function markPrimary(table: MutableTable, columnName: string): void;
/** A table named `name` with no column, index or foreign key, and no kind. */
export declare function emptyTable(name: string): MutableTable;
/** One column's distribution, exactly as the engine reported it. Nothing is derived here. */
export interface AgentColumnEstimate {
  readonly column: string;
  /**
   * The engine's distinct estimate. Positive is a count of distinct values; negative is a ratio of the row count, the
   * spelling of an engine whose column distinctness scales with the table. `null` is no estimate at all.
   */
  readonly distinct: number | null;
  /** Fraction of rows that are NULL, 0..1, or `null` where the engine holds none. */
  readonly nullFraction: number | null;
}
export interface AgentTableEstimate {
  /** The engine's row estimate, or `null` where it has never counted this table. */
  readonly estimatedRows: number | null;
  /** Empty where the engine records no per-column distribution, or none this read can reach. */
  readonly columns: readonly AgentColumnEstimate[];
}
/** How one engine's statistics are read back: its dialect's statistics member. */
export interface AgentStatisticsReading {
  /** The statement that asks whether the engine holds any statistics, or `null` where none is needed. */
  readonly probe: string | null;
  /** The estimates, keyed by the same qualified name the inventory uses, from the statistics read's rows. */
  readonly build: (rows: readonly Record<string, unknown>[]) => Map<string, AgentTableEstimate>;
  /** The engine's absolute limit, said once ahead of the fence rather than implied by a gap per column. */
  readonly limitNote?: string;
}
/**
 * How one engine composes a table profile, one aggregate over one scan: its shape tests in its own spelling, and the
 * type patterns of the columns it leaves out. Studio passes the shapes' own constants into the shape tests.
 */
export interface AgentProfileComposition {
  /** The shape tests, each over an already-quoted column reference, in this engine's spelling. */
  readonly shapeTests: {
    readonly email: (quotedColumn: string, likePattern: string) => string;
    readonly digitRun: (quotedColumn: string, runLength: number) => string;
  };
  /**
   * Types with no equality operator, so a distinct count refuses them. An exclusion rather than an allowlist of
   * comparable types, since the comparable set is open.
   */
  readonly incomparableType: RegExp;
  /**
   * Types the engine refuses to count at all, so the column is left out whole: one such column would fail the one
   * aggregate and with it every other column's statistics. Absent where the engine counts every type.
   */
  readonly uncountableType?: RegExp;
}
/**
 * A catalog composer a package exports for one of the slots `agent.overlay.dialect.catalogRead.compose` names: the
 * selector, and the literal writer the engine's SQL writing names (`sqlWriting.escapeLiteral`), which `equalsClause`
 * takes; it answers one statement.
 */
export type AgentCatalogComposer = (selector: AgentCatalogSelector, quoteLiteral: (value: string) => string) => string;
/** The fold a package exports for `agent.overlay.dialect.catalogRead.declaredSchema`. */
export type AgentDeclaredSchemaFold = (schema: string) => string;
/** The email shape test a package exports for `agent.overlay.dialect.profileComposition.shapeTests.email`. */
export type AgentEmailShapeTest = AgentProfileComposition["shapeTests"]["email"];
/** The digit run shape test a package exports for `agent.overlay.dialect.profileComposition.shapeTests.digitRun`. */
export type AgentDigitRunShapeTest = AgentProfileComposition["shapeTests"]["digitRun"];
/** The statistics builder a package exports for `agent.overlay.dialect.statistics.build`. */
export type AgentStatisticsBuilder = AgentStatisticsReading["build"];
/**
 * The values of the text columns that hold few different ones, by a table's name and then by the column's, both as the
 * catalog capture names them; the values of a column in any order.
 */
export type AgentColumnValues = ReadonlyMap<string, ReadonlyMap<string, readonly string[]>>;
/**
 * The composer a package exports for `agent.overlay.dialect.columnValues.compose`: one statement that lists, from the
 * statistics the engine keeps, the values of each text column that holds at most `most` different ones, one row for each
 * column. It reads no table, and it lists a column only where the statistics hold as many values as they count, each on
 * more than one row. Statistics see a sample, so a rare value can be missing.
 */
export type AgentColumnValuesComposer = (most: number) => string;
/**
 * The builder a package exports for `agent.overlay.dialect.columnValues.build`: that statement's rows, and the `most`
 * its composer was handed. A column that lists more values than that refuses the whole answer.
 */
export type AgentColumnValuesBuilder = (rows: readonly Record<string, unknown>[], most: number) => AgentColumnValues;
/**
 * The capture builder a package exports for `agent.overlay.dialect.catalogCapture.build`: the rows of each kind the
 * capture states, read in its order, and the resolver of the engine's word for a relation; it answers the tables those
 * rows read as, keyed by each table's own name.
 *
 * Studio calls it synchronously, with `this` undefined, and it answers at once, never a promise. The rows it is handed
 * are frozen copies, so a write into a list or a row throws; the map that holds them is the builder's own copy, so a
 * write into it changes neither the run's rows nor the count of rows its answer is bounded by. The resolver answers
 * only during the call: it keeps neither argument past its return, since the resolver throws from then on, and a
 * table's `kind` is one the resolver answered in that call, or absent.
 */
export type AgentCaptureBuilder = (rows: CatalogRows, kindOf: ComposedKindResolver) => TableIndex;
/**
 * The structural plan reading the agent weighs, and the pieces every reader of an estimating plan shares (#330 T3).
 *
 * A plan reader verified against its engine's grammar answers an `AgentPlanSummary` from the rows its estimating plan
 * answered, and Studio's agent reads a plan only through such a reader, so the agent names no format and no engine. A
 * plan with no verified reader is `unknown` there, never read by a neighbour's rule.
 */
/** How the engine gets to the rows. Deliberately coarse: this is a comparison, not a plan viewer. */
export type AgentPlanAccess =
/** At least one relation is read end to end, and none by an index. */
"full-scan" |
/** Every relation the plan names is reached through an index. */
"index" |
/** Both appear: an index on one side, a full read on another. */
"mixed" |
/** The plan says nothing this reading can interpret, or the dialect is unverified. */
"unknown";
export interface AgentPlanSummary {
  readonly access: AgentPlanAccess;
  /** The whole plan's estimate, when the engine reports one. Absent, never zero. */
  readonly estimatedRows?: number;
  readonly estimatedCost?: number;
  /**
   * At least one step of the plan said something this reading does not interpret, so `access` describes the steps
   * that WERE read and not the whole plan (#373 review).
   *
   * Set only by a reading that claims to read every step (the uncosted ones), and read by Studio's auto-execute gate
   * alone. It is a companion to `access` rather than a value of it because the two answer different questions:
   * `full-scan` beside this flag still means a table is read end to end, and folding the flag into `unknown` would
   * throw away the part the reading did establish.
   *
   * Absent when every step was read, the way the estimates are absent when the engine reports none: an explicit `false`
   * on a plan nobody flagged would read as a measurement of completeness, and this is only ever a measurement of
   * incompleteness.
   *
   * NOT read by the agent's comparison of two plans or by the timeline's wording of a plan's access, and that is
   * deliberate. A comparison is about how two statements differ in the access they were read to have; whether one of
   * them also sorted is not a difference this reading claims to have measured, so a comparison says exactly what it
   * said before this field existed.
   */
  readonly uninterpretedStep?: boolean;
}
/** What one step contributed: whether it scanned, whether it used an index, and whether it was read at all. */
export interface PlanAccessTally {
  scanned: boolean;
  indexed: boolean;
  /** A step that matched neither rule. Tallied only where a reading claims to read every step. */
  uninterpreted: boolean;
}
/** The access a tally of a plan's steps reads as: a scan and an index mixed, either alone itself, neither unknown. */
export declare function planAccessOf(tally: PlanAccessTally): AgentPlanAccess;
/** A number the engine reported, or nothing. `Number.isFinite` excludes NaN and Infinity alike. */
export declare function reportedPlanNumber(value: unknown): number | undefined;
/**
 * The function slots of an engine declaration the table serves, each a JSON Pointer relative to the engine, in the
 * order the schema states them: the four catalog composers, the schema fold, the retry's two functions, the row mapper,
 * the two profile shape tests, the statistics builder and the capture builder of the agent overlay's dialect, the
 * reader of a request the statement language's declared form admits, the two functions a dialect row names for its
 * requests, the tree click's and Generate Query's, the seed check its connection string offer names, the
 * reader its SQL text's command redaction names, the confirmation reader its statement language names, the reader its
 * connection import names, then the function a dialect row names for a row action's request, then the check its
 * statement language's recommendation card names, then the reader its connection string's paste names, then the
 * function a dialect row names for Generate Count Query's request, then the two functions an SQL engine's statement
 * facts name for its requests, the tree click's and Generate Query's, then the SQL writing functions of its own a
 * package's engine may name, its result export's typed literal and type read from a sample and its inline edit's bound
 * edit, then the migration DDL functions of its own it may name, a column's definition, an index's and a foreign key's
 * drop and a column added, dropped or changed, then the key clause of its result export's CREATE TABLE, then the
 * function its container discovery names, then the inventory check its statement language's text request form names,
 * then the function its resource discovery names, then its plan's statement function and renderer and the summary its
 * agent overlay's plan reading names, then the function a dialect row names for Generate Test Data's request, which is
 * handed its own scope and Studio's value writer (`TestDataRequestFunction`), then the composer and the builder of the
 * agent overlay's column values. The list grows by capability, each new slot appended.
 */
export declare const FUNCTION_TABLE_SLOTS: readonly ["/agent/overlay/dialect/catalogRead/compose/columns", "/agent/overlay/dialect/catalogRead/compose/relations", "/agent/overlay/dialect/catalogRead/compose/indexes", "/agent/overlay/dialect/catalogRead/compose/statistics", "/agent/overlay/dialect/catalogRead/declaredSchema", "/agent/overlay/dialect/catalogRead/retry/matches", "/agent/overlay/dialect/catalogRead/retry/rewrite", "/agent/overlay/dialect/catalogRead/mapRows", "/agent/overlay/dialect/profileComposition/shapeTests/email", "/agent/overlay/dialect/profileComposition/shapeTests/digitRun", "/agent/overlay/dialect/statistics/build", "/agent/overlay/dialect/catalogCapture/build", "/statementLanguageData/agent/request/reader", "/editor/dialect/requestFunctions/table", "/editor/dialect/requestFunctions/select", "/connection/connectionString/seedCheck", "/sqlText/redaction/reader", "/statementLanguageData/confirmation/function", "/connection/import/importer", "/editor/dialect/requestFunctions/rowAction", "/statementLanguageData/agent/card/check", "/connection/connectionString/paste/reader", "/editor/dialect/requestFunctions/count", "/sqlStatements/requestFunctions/table", "/sqlStatements/requestFunctions/select", "/sqlWriting/export/typedLiteral", "/sqlWriting/export/declareFromSample", "/sqlWriting/inlineEdit/boundEdit", "/migrationDdl/columnDef", "/migrationDdl/dropIndex", "/migrationDdl/dropForeignKey", "/migrationDdl/addColumn", "/migrationDdl/dropColumn", "/migrationDdl/modifyColumn", "/sqlWriting/export/createTableKey/clause", "/discovery/connection", "/statementLanguageData/agent/request/inventoryCheck", "/resourceDiscovery/connection", "/editor/plan/statement", "/editor/plan/render", "/agent/overlay/dialect/planReading/summarise", "/editor/dialect/requestFunctions/insert", "/agent/overlay/dialect/columnValues/compose", "/agent/overlay/dialect/columnValues/build"];
export type FunctionTableSlot = (typeof FUNCTION_TABLE_SLOTS)[number];
/** A function a package exports in its table. Studio calls it synchronously, with `this` undefined. */
export type ProviderFunction = (...args: never[]) => unknown;
/** A package's function table: by engine id, then by the name its manifest states. */
export type ProviderFunctions = Readonly<Record<string, Readonly<Record<string, ProviderFunction>>>>;
/** One slot's name as an engine states it. */
export interface StatedFunctionName {
  readonly slot: FunctionTableSlot;
  readonly name: string;
}
/**
 * Where reading the slots stopped short of a name: an accessor, whose getter was not called, or a value of another type
 * than the schema states there, each at its JSON Pointer relative to the engine.
 */
export interface UnreadSlot {
  readonly kind: "accessor" | "unreadable";
  readonly pointer: string;
}
/**
 * The names `engine` states at the table's slots, in `FUNCTION_TABLE_SLOTS` order, a name stated at two slots once at
 * each, and where the read stopped short of one. A member that is absent or null on the way to a slot, a dialect of
 * null among them, states no name there, nor does a member stated as its word (`NAMED_SEGMENTS`), and at a slot that
 * also admits a shared name neither does a shared name at that slot nor a record stated there (`statesNoTableName`). Each member is read as an own data property; an accessor
 * or a value of another type is reported once, at its pointer, and nothing under it is read.
 */
export declare function readFunctionSlots(engine: unknown): {
  readonly names: readonly StatedFunctionName[];
  readonly unread: readonly UnreadSlot[];
};
/**
 * The most UTF-8 bytes a composed catalog statement may hold: about ten times the longest composition of Studio's own
 * engines, 1,665 bytes, measured 2026-11-30 over the agent dialect golden.
 */
export declare const COMPOSED_STATEMENT_MAX_BYTES = 16384;
/**
 * The most UTF-8 bytes a profile shape test may answer: a predicate over one column, a fragment of a profile statement
 * the statement fence then reads whole; the longest profile statement of Studio's own engines is 1,548 bytes.
 */
export declare const SHAPE_TEST_MAX_BYTES = 1024;
/**
 * The most characters a table name or a column name a statistics builder answers may hold: four times the longest
 * identifier an engine Studio serves names, so a qualified name of two identifiers and its quoting fit.
 */
export declare const ESTIMATE_NAME_MAX_CHARACTERS = 512;
/**
 * The most characters a name a capture builder answers may hold: a table's name and its kind, a column's, an index's,
 * and a foreign key's three names. Equal to `ESTIMATE_NAME_MAX_CHARACTERS`, since a statistics read's estimates are
 * keyed by the names a capture's tables carry.
 */
export declare const CAPTURE_NAME_MAX_CHARACTERS = 512;
/**
 * The most characters any other text a capture builder answers may hold: a column's type, base type, declared type,
 * default value and default expression, and an index's column, which may be an expression. Each is at most a fragment
 * of a catalog's own definition, so it takes the bound of a whole composed statement, `COMPOSED_STATEMENT_MAX_BYTES`.
 */
export declare const CAPTURE_TEXT_MAX_CHARACTERS = 16384;
/**
 * The most characters one value a column values builder lists may hold. A value to compare with is a word or a few, and
 * a composer whose engine may list a longer one leaves that column out.
 */
export declare const COLUMN_VALUE_MAX_CHARACTERS = 1024;
/**
 * The most UTF-16 code units the identity a request reader answers may hold, as `String.length` counts them: the largest
 * bound a request form may declare, so a reader may answer a request's own text as its identity.
 */
export declare const REQUEST_IDENTITY_MAX_CHARACTERS = 65536;
/**
 * What a request reader answers for one request: admitted, with the request's repair identity, the text two requests
 * share exactly where they are one read; or refused, by the code of one of the refusals its language declares for it.
 */
export type RequestReading = {
  readonly admitted: true;
  readonly identity: string;
} | {
  readonly admitted: false;
  readonly refusal: string;
};
/**
 * The most UTF-8 bytes a dialect's request function may answer: a request a tree click runs or Generate Query writes.
 * A Generate Query request written from a vector column carries a probe vector of the column's dimension, so its size
 * grows with it: the largest such request Studio's legacy vector generators wrote, over every dimension their engines
 * admit, is 1,507,505 bytes (one engine at 65,531 dimensions; the other two at most 1,507,384), measured 2026-12-02.
 * The bound is the next power of two above it, so every request those generators write is answered as it is
 * written.
 */
export declare const DIALECT_REQUEST_MAX_BYTES = 2097152;
/**
 * The most UTF-8 bytes a package's typed literal may answer for one cell: four times the 4 MiB body bound of the route
 * that hands Studio's server the rows of a result export (src/app/api/db/sql-writing/route.ts), so a cell of the
 * largest row that route reads is written whole whatever its literal doubles or escapes, as a binary literal's hex
 * doubles its bytes.
 */
export declare const SQL_LITERAL_MAX_BYTES = 16777216;
/**
 * The most UTF-16 code units the sentence of a cell a typed literal cannot write may hold, as `String.length` counts
 * them: the bound a seed refusal's sentence has, since Studio writes it into the comment that stands where the row's
 * INSERT would be.
 */
export declare const SQL_UNWRITABLE_MAX_CHARACTERS = 2000;
/**
 * The most UTF-16 code units a type read from a sample may hold: a declared type of an engine's catalog is a short
 * name and its arguments, and the bound keeps a CREATE TABLE line written from one within a screen's reading.
 */
export declare const SQL_DECLARED_TYPE_MAX_CHARACTERS = 4096;
/**
 * The most UTF-8 bytes a bound edit's right-hand side, a column definition or one migration statement may answer: the
 * bound of the text a command redaction reader keeps of a statement, far above any statement a migration writes for one
 * change.
 */
export declare const SQL_DDL_TEXT_MAX_BYTES = 65536;
/** The most statements a column change may answer for one column. */
export declare const SQL_DDL_STATEMENTS_MAX = 64;
/**
 * What a package's typed literal answers for one cell: the cell's literal; null, where the generic writer writes the
 * cell; or the sentence of what the cell holds that the engine has no literal for, which Studio writes into the comment
 * that stands where the row's INSERT would be (`{ unwritable }`), so the row is skipped and named instead.
 */
export type TypedLiteralAnswer = string | null | {
  readonly unwritable: string;
};
/**
 * The form of a package's typed literal (`sqlWriting.export.typedLiteral`): handed a cell, its column's declared type
 * or null where the result declared none, and Studio's generic writer for a scalar inside a composite value, it
 * answers the cell's literal (`TypedLiteralAnswer`). Called on Studio's server only, once per cell that is not null.
 */
export type TypedLiteralFunction = (value: unknown, declared: string | null, scalar: (value: unknown) => string) => TypedLiteralAnswer;
/**
 * The form of a package's type read from a sample (`sqlWriting.export.declareFromSample`): handed a column's declared
 * type and its first value that is not null (undefined where no row holds one), it answers the column's type in the
 * CREATE TABLE, or null to leave the declared type to Studio's completion. Called on Studio's server only.
 */
export type DeclareFromSampleFunction = (declared: string, sample: unknown) => string | null;
/**
 * The form of a package's bound edit (`sqlWriting.inlineEdit.boundEdit`): handed the text an edit writes, its column's
 * declared type or null where the result declared none, and Studio's binder, which binds a value and answers the
 * placeholder or literal that stands for it, it answers the SET right-hand side, or null to bind the text unchanged.
 * Called on Studio's server only.
 */
export type BoundEditFunction = (text: string, declared: string | null, bind: (value: string) => string) => string | null;
/**
 * The form of a package's CREATE TABLE key clause (`sqlWriting.export.createTableKey.clause`): handed the result export's
 * column names, each quoted as the engine quotes a name, in their order, it answers the key's definition, which Studio
 * writes as the CREATE TABLE's last line under the note `createTableKey.note` states. Called on Studio's server only.
 */
export type CreateTableKeyClauseFunction = (quotedColumns: readonly string[]) => string;
/**
 * What a dialect's request function reads of one of the object's columns: its name and the type its column reader
 * answered (`ColumnSchema.name` and `ColumnSchema.type`), and nothing else, since a request is written from those two
 * alone.
 */
export interface DialectRequestColumn {
  readonly name: string;
  readonly type: string;
}
/**
 * What a dialect's request function is told about the object it is handed beside the path and the columns:
 * - `namesKey`, true where the path names one key the key browser opened and never a group of keys, so a key named like
 *   the group the tree draws for a prefix (`cache:*`) is read as that key, and false for a tree click and Generate
 *   Query, whose path names the object the tree drew;
 * - `readRanges`, the pieces of the object's range the connection may read, as the engine's own tree answer listed them
 *   for the object (`DatabaseObject.readRanges`): left out where that answer listed none, so every piece of the object
 *   is readable, and an empty list where it listed no readable piece. They are the caller's copy of that answer, used to
 *   write the request's text and never a grant: what the request may read is decided by the engine when it runs;
 * - `readOnly`, true where the connection the request is written for is in read-only mode, which Studio reads from the
 *   connection it serves and never from the request, so a function writes no form that writes for such a connection;
 * - `sampleSize`, stated only where Studio asks Generate Query's function for the documents a column profile reads, the
 *   most it profiles: a function that can write a read of that many documents drawn from the whole object writes it,
 *   over the columns it is handed, whose `type` is then empty since the profile holds their names alone, and one that
 *   cannot writes the request it always writes. Left out for every other request.
 */
export interface DialectRequestScope {
  readonly namesKey: boolean;
  readonly readRanges?: readonly ObjectReadRange[];
  readonly readOnly: boolean;
  readonly sampleSize?: number;
}
/**
 * The form of a function at a request slot of a dialect row (`editor.dialect.requestFunctions`), the tree click's,
 * Generate Query's or Generate Count Query's, or of an SQL engine's statement facts (`sqlStatements.requestFunctions`),
 * the tree click's or Generate Query's: handed the
 * object's path, its columns as the caller holds them (an empty list where it holds none) and the request's scope
 * (`DialectRequestScope`), it answers the request's text, or null where it writes no request for the object. A package
 * types its function table's request functions with it; a function that reads no scope is written with two parameters
 * and is still one.
 */
export type DialectRequestFunction = (path: readonly string[], columns: readonly DialectRequestColumn[], scope: DialectRequestScope) => string | null;
/**
 * What a dialect's row action function is told beside the object's path and the action's id: `kind`, the object kind
 * of the row the action was run on, a kind the engine's object model declares the action for; and `readOnly`, true
 * where the connection the request is written for is in read-only mode, which Studio reads from the connection it
 * serves and never from the request, as `DialectRequestScope.readOnly` is read.
 */
export interface DialectRowActionScope {
  readonly kind: string;
  readonly readOnly: boolean;
}
/**
 * The form of a function at a dialect row's row action slot (`editor.dialect.requestFunctions.rowAction`): handed the
 * object's path, the id of one row action the engine's object model declares for the object's kind, and the scope
 * (`DialectRowActionScope`), it answers the request the action runs, or null where it writes none for the object. It
 * answers as a dialect's request function does, held to the same form and bound (`DIALECT_REQUEST_MAX_BYTES`); Studio
 * calls it only for an action the model declares for the kind it is handed.
 */
export type DialectRowActionFunction = (path: readonly string[], actionId: string, scope: DialectRowActionScope) => string | null;
/**
 * The arguments Studio hands a dialect's row action function: a frozen copy of `path`, `actionId`, and a frozen scope
 * built from `scope.kind` and `scope.readOnly` alone, so no other member of the caller's record reaches the package.
 * Studio calls it for every row action function call; a package's own test calls it to hand its function what Studio
 * hands.
 */
export declare function dialectRowActionArguments(path: readonly string[], actionId: string, scope: DialectRowActionScope): readonly [path: readonly string[], actionId: string, scope: DialectRowActionScope];
/**
 * The arguments Studio hands a dialect's request function: a frozen copy of `path`, a frozen list of a frozen
 * `{ name, type }` record per column, each built from those two members alone, so no other member of a column row
 * reaches the package, and a frozen scope built from `scope.namesKey`, `scope.readRanges`, `scope.readOnly` and
 * `scope.sampleSize` alone, its pieces a frozen list of frozen records each holding its arm's members alone, and no
 * `readRanges` or `sampleSize` member where the caller states none. Studio calls it for every request function call and always states the scope; a package's own
 * test calls it to hand its functions what Studio hands, and one that leaves `scope` out is handed the scope of a tree
 * click on a connection that is not read-only, whose path names no single key and whose pieces cover the object.
 *
 * @throws {TypeError} Where a piece of `scope.readRanges` is none of the three arms (`handedReadRange`).
 */
export declare function dialectRequestArguments(path: readonly string[], columns: readonly Pick<ColumnSchema, "name" | "type">[], scope?: DialectRequestScope): readonly [path: readonly string[], columns: readonly DialectRequestColumn[], scope: DialectRequestScope];
/** The most rows Generate Test Data asks a package to write: the dialog's largest offer. */
export declare const TEST_DATA_ROWS_MAX = 100;
/**
 * What Generate Test Data's function is told beside the object's path and its columns:
 * - `rows`, how many documents or rows the request writes, a whole number from 1 to `TEST_DATA_ROWS_MAX`, the dialog's
 *   choice;
 * - `unique`, the names of the columns under a unique constraint as the caller holds them (a primary key, each column of
 *   a unique index), each one of the columns handed, which Studio's value writer keeps distinct within the call;
 * - `readOnly`, true where the connection the request is written for is in read-only mode, read as
 *   `DialectRequestScope.readOnly` is read: from the connection Studio serves, never from the request.
 */
export interface TestDataRequestScope {
  readonly rows: number;
  readonly unique: readonly string[];
  readonly readOnly: boolean;
}
/**
 * Studio's value writer, handed to Generate Test Data's function: the text Studio's own test data generator picks for a
 * value, by the rules its SQL INSERT uses. `column` is the column whose values are kept distinct within the call where
 * it is one of the scope's `unique` columns; `name` is the name the rules read, which a package may shorten (a field's
 * last segment, say), an empty name being one no name rule reads; `type` is the type the rules read; `row` is the row
 * being written, 0 to `rows` - 1. Where the rules pick a column an INSERT leaves out (an auto-increment key) it answers
 * free text, since the package decides what to leave out. It answers only during the call it was handed to, and throws
 * a `TypeError` from then on.
 */
export type TestDataValueWriter = (column: string, name: string, type: string, row: number) => string;
/**
 * The form of the function at a dialect row's Generate Test Data slot (`editor.dialect.requestFunctions.insert`):
 * handed the object's path, its columns as the caller holds them (an empty list where it holds none), the scope
 * (`TestDataRequestScope`) and Studio's value writer (`TestDataValueWriter`), it answers the whole request the test
 * data dialog shows to copy or run, its values written in the engine's own form, or null where it writes none for the
 * object. It answers as a dialect's request function does, held to the same form and bound
 * (`DIALECT_REQUEST_MAX_BYTES`), and Studio runs the text as written.
 */
export type TestDataRequestFunction = (path: readonly string[], columns: readonly DialectRequestColumn[], scope: TestDataRequestScope, value: TestDataValueWriter) => string | null;
/**
 * The arguments Studio hands Generate Test Data's function: a frozen copy of `path`, a frozen list of a frozen
 * `{ name, type }` record per column, each built from those two members alone, a frozen scope built from
 * `scope.rows`, a frozen copy of `scope.unique` and `scope.readOnly` alone, and `value` as it is. Studio calls it for
 * every such call; a package's own test calls it to hand its function what Studio hands.
 *
 * @throws {TypeError} Where `scope.rows` is not a whole number from 1 to `TEST_DATA_ROWS_MAX`: a host defect, since
 * every caller outside Studio's process is held to that bound before its scope reaches here.
 */
export declare function testDataRequestArguments(path: readonly string[], columns: readonly Pick<ColumnSchema, "name" | "type">[], scope: TestDataRequestScope, value: TestDataValueWriter): readonly [path: readonly string[], columns: readonly DialectRequestColumn[], scope: TestDataRequestScope, value: TestDataValueWriter];
/** The most refusals a seed check may answer for one seed entry. */
export declare const SEED_REFUSALS_MAX = 64;
/**
 * The most UTF-16 code units a seed check's refusal sentence may hold, as `String.length` counts them: the bound the
 * manifest schema gives a seed-only refusal sentence, which a load refusal shows as a seed check's sentence is shown.
 */
export declare const SEED_REFUSAL_SENTENCE_MAX_CHARACTERS = 2000;
/**
 * What a seed check is handed, once per seed entry of its engine at each seed load, as Studio's own deep-frozen copy.
 * The members it reads are its engine's seed members: its declared connection fields, its declared seed-only names, its
 * connection string where its grant reads one, then `mcp`, `agentUser` and `agentPassword`, then `agentReadRoots`
 * where Studio's grant of the engine holds agent mode and MCP to read roots and the list passed Studio's form rule
 * (`READ_ROOTS_MAX` and `READ_ROOT_MAX_CHARACTERS`); each list below is in that order.
 * - `fields`: each of those members the entry writes whose value the file holds and that is not of the secret class,
 *   as the file writes it;
 * - `unjudged`: the names of those members the entry writes whose value the file does not hold, a credential reference
 *   Studio resolves after the load; a reference's text is never handed;
 * - `nonBlankSecrets`: the names of those members of the secret class (a password, a private key, a connection string,
 *   an agent password, a declared field Studio grants the secret class) the entry writes as a text that is not blank,
 *   absent or only white space being blank, a reference among them; a secret's value is never handed.
 */
export interface SeedCheckEntry {
  readonly fields: Readonly<Record<string, unknown>>;
  readonly unjudged: readonly string[];
  readonly nonBlankSecrets: readonly string[];
}
/**
 * One refusal a seed check answers: the field it refuses, one of the members its engine's seed entry may write,
 * whether or not the entry writes it, and a sentence of one line that never quotes a value of the entry.
 */
export interface SeedRefusal {
  readonly field: string;
  readonly sentence: string;
}
/**
 * The most UTF-8 bytes of the text a command redaction reader answers, the text the query event log keeps of a
 * statement: the limit of the log's `statement` column in every capture mode, so an answer past it is one the log
 * could never store.
 */
export declare const KEPT_STATEMENT_MAX_BYTES = 65536;
/**
 * The most UTF-8 bytes of a statement Studio hands a confirmation reader: past it Studio calls no reader and asks for a
 * confirmation of the statement. A reader runs in Studio's process with no worker and no timeout, so its cost is held
 * by the size of what it reads and, at author time, by the SDK's confirmation reader check (`checkConfirmationReader`
 * of `@libredb/provider-sdk/testing`), which holds it to a budget linear in the text up to this size: the slowest
 * reader Studio's own engines hold read a text of this size in about 0.53 seconds under Node and 0.23 under Bun
 * (measured 2026-12-03), the cost the statement analysis route already allows its own readers, and a console's largest
 * declared bound is this size.
 */
export declare const CONFIRMATION_TEXT_MAX_BYTES = 1048576;
/**
 * The most UTF-16 code units of the text a confirmation reader asks the person to type, as `String.length` counts
 * them: the largest bound a request form may declare, so a reader may ask for a key or a prefix of a statement as it is
 * written.
 */
export declare const CONFIRMATION_TYPED_TEXT_MAX_CHARACTERS = 65536;
/** The most targets a confirmation reader lists beside an ask for the connection's name. */
export declare const CONFIRMATION_TARGETS_MAX = 256;
/**
 * The most UTF-16 code units of one target a confirmation reader lists, as `String.length` counts them: a key, a
 * prefix or a lease the statement reaches, as the dialog lists it.
 */
export declare const CONFIRMATION_TARGET_MAX_CHARACTERS = 4096;
/**
 * The most UTF-16 code units of a confirmation reader's refusal sentence, as `String.length` counts them: the bound of
 * a seed check's refusal sentence, `SEED_REFUSAL_SENTENCE_MAX_CHARACTERS`, since both are shown as one line Studio did
 * not write.
 */
export declare const CONFIRMATION_REFUSAL_MAX_CHARACTERS = 2000;
/**
 * What a confirmation reader asks the person to type before a statement it names an operation of runs: the text
 * itself, or the connection's name with each target the statement reaches listed.
 */
export type ConfirmationTypedAsk = {
  readonly type: "text";
  readonly text: string;
} | {
  readonly type: "connection-name";
  readonly targets: readonly string[];
};
/**
 * What a statement language's confirmation reader answers for one statement:
 * - `operations`: the operations of its language's declared `confirmation.operations` the statement runs, none where
 *   it runs none of them, and, only where it names one, what the person types before it runs (`typed`);
 * - `unreadable`: the reader cannot tell what the statement runs, so Studio asks for a confirmation;
 * - `refusal`: the statement is refused before anything is sent, with the reader's sentence.
 */
export type ConfirmationReading = {
  readonly kind: "operations";
  readonly operations: readonly string[];
  readonly typed?: ConfirmationTypedAsk;
} | {
  readonly kind: "unreadable";
} | {
  readonly kind: "refusal";
  readonly sentence: string;
};
/**
 * What a confirmation reader is told of the connection its statement would run on, so it refuses here what its run would
 * refuse. Studio builds it with `confirmationConnection`, deep-frozen, and a package's own test does too.
 *
 * Told a connection, a reader answers what it answers without one, or a refusal: never fewer operations and never a
 * lighter ask, nor a heavier one. So a statement it refuses without one it refuses with every one, in the same words or
 * in others. A refusal's sentence quotes no value of `fields`. `checkConfirmationReader` of
 * `@libredb/provider-sdk/testing` holds a reader to the first rule.
 *
 * It holds no secret. `fields` holds no contract field, and a declared field Studio stores as secret is
 * left out: one declared `secret`, and one whose looser class Studio's grant does not list. A host path field is left
 * out too, as it is from the open's fields. `withheld` names each of them, so a reader never takes a field it was not
 * told for one that is not set.
 */
export interface ConfirmationConnection {
  /** The connection's own read-only mode: the open's `policy.refuseWrites`, never its `policy.readOnly`. */
  readonly readOnly: boolean;
  /** The id of the operator seed the connection came from, where it came from one: the open's `seedId`. */
  readonly seedId?: string;
  /** The values of the declared fields the connection sets, but those `withheld` names. */
  readonly fields: DeclaredFieldValues;
  /** The names of the declared fields left out of `fields`, whether or not the connection sets them. */
  readonly withheld: readonly string[];
}
/** What a host states of a connection for `confirmationConnection` to build what a confirmation reader is told. */
export interface ConfirmationConnectionFacts extends Pick<ConfirmationConnection, "readOnly" | "seedId"> {
  /**
   * Every field the engine declares for itself (`connection.declaredFields`), in its order, with the class the host
   * grants it, never the one it requests: `secret` where the grant does not list the class it asks for.
   */
  readonly fieldClasses: readonly {
    readonly field: string;
    readonly class: DeclaredConnectionField["class"];
  }[];
  /** The names of the engine's host path fields (`connection.hostPathFields`). */
  readonly hostPathFields: readonly string[];
  /** The connection's values, the contract's fields among them or not: those of the declared fields alone are read. */
  readonly values: ConnectionFieldValues;
}
/**
 * What Studio tells a confirmation reader of a connection, deep-frozen and built from `facts` alone: the values of the
 * declared fields the connection sets, a list copied, and in `withheld`, once, the name of each declared field that is
 * a host path field or is listed with any class but `public` and `identity`, whose value is not read. No other name of
 * `facts.values` reaches the package.
 *
 * @throws {TypeError} A host defect, naming the field and never its value: a contract field among `facts.fieldClasses`,
 * or a value that is no text, finite number, boolean or list of texts.
 */
export declare function confirmationConnection(facts: ConfirmationConnectionFacts): ConfirmationConnection;
/**
 * The form of a function at a statement language's confirmation slot: handed the statement's text and, by a host that
 * tells it, the connection, deep-frozen. A host that tells nothing hands the text alone, and the reader then answers
 * what the text says; a reader that takes the text alone is one too. Told a connection, it answers the same or a refusal
 * (`ConfirmationConnection`).
 */
export type ConfirmationReader = (text: string, connection?: ConfirmationConnection) => ConfirmationReading;
/**
 * The most UTF-8 bytes of the pasted text Studio hands a connection import's reader: the cap the connection dialog's
 * browser import has always read, and `CONFIRMATION_TEXT_MAX_BYTES`, the most of a text Studio hands any reader. A
 * reader runs in Studio's process with no worker and no timeout, so its cost is held by this size.
 */
export declare const CONNECTION_IMPORT_TEXT_MAX_BYTES = 1048576;
/** The most entries a connection import's reader may answer for one text. */
export declare const CONNECTION_IMPORT_ENTRIES_MAX = 1024;
/** The most refusal sentences a connection import's reader may answer for one text. */
export declare const CONNECTION_IMPORT_REFUSALS_MAX = 1024;
/** The most notice sentences one entry of a connection import may carry. */
export declare const CONNECTION_IMPORT_NOTICES_MAX = 16;
/** The most connection fields one entry of a connection import may fill. */
export declare const CONNECTION_IMPORT_FIELDS_MAX = 32;
/**
 * The most UTF-16 code units of an entry's name, as `String.length` counts them: the name is drawn on the entry's
 * button and becomes the connection's name where the person typed none.
 */
export declare const CONNECTION_IMPORT_NAME_MAX_CHARACTERS = 512;
/**
 * The most UTF-16 code units of one value an entry fills, a field's or an SSL setting's, as `String.length` counts
 * them: a certificate chain or a private key in PEM form fits many times over.
 */
export declare const CONNECTION_IMPORT_VALUE_MAX_CHARACTERS = 262144;
/**
 * The most UTF-16 code units of a notice or a refusal sentence, as `String.length` counts them: the bound of a seed
 * check's refusal sentence, `SEED_REFUSAL_SENTENCE_MAX_CHARACTERS`, since each is shown as one line Studio did not
 * write.
 */
export declare const CONNECTION_IMPORT_SENTENCE_MAX_CHARACTERS = 2000;
/**
 * The most UTF-16 code units of every text a connection import's answer holds, summed: each entry's name, field names
 * and values, SSL values and notices, and every refusal. Four times `CONNECTION_IMPORT_TEXT_MAX_BYTES`, since an entry
 * may repeat what several entries of the text share (a cluster's certificate named by many contexts): a bound on each
 * item alone would let a text of 105 kB answer 3.5 million characters, as a kubeconfig of 2,000 contexts sharing one
 * certificate authority does (measured 2026-12-04).
 */
export declare const CONNECTION_IMPORT_ANSWER_MAX_CHARACTERS = 4194304;
/**
 * The SSL settings one entry of a connection import may fill: the mode, one of the schema's `tlsMode` values, and the
 * three PEM texts. Whether the engine takes the mode is its caller's to read, since the reader's engine is not handed
 * to the check.
 */
export interface ConnectionImportSsl {
  readonly mode?: TlsMode;
  readonly caCert?: string;
  readonly clientCert?: string;
  readonly clientKey?: string;
}
/**
 * One entry a connection import's reader found in the pasted text: its name, the connection fields it fills by the
 * connection field name, the SSL settings it fills, and sentences about it, such as a setting that was not imported and
 * why, none of which quotes a value of the text.
 */
export interface ConnectionImportEntry {
  readonly name: string;
  readonly fields: Readonly<Record<string, string>>;
  readonly ssl?: ConnectionImportSsl;
  readonly notices: readonly string[];
}
/**
 * What a connection import's reader answers for one pasted text: the entries it found, and sentences about the text as
 * a whole or about an entry it could not read, none of which quotes a value of the text.
 */
export interface ConnectionImportAnswer {
  readonly entries: readonly ConnectionImportEntry[];
  readonly refusals: readonly string[];
}
/**
 * The form of a function at a connection import's slot (`connection.import.importer`): handed the pasted text alone, a
 * text of at most `CONNECTION_IMPORT_TEXT_MAX_BYTES` UTF-8 bytes, it answers the entries it found.
 */
export type ConnectionImportReader = (text: string) => ConnectionImportAnswer;
/**
 * The most UTF-8 bytes of a pasted text Studio hands a paste reader: a connection string, a URL or a keyword list,
 * which the connection dialog's Paste URL box holds on one line. A reader runs in Studio's process with no worker and
 * no timeout, so its cost is held by this size.
 */
export declare const CONNECTION_PASTE_TEXT_MAX_BYTES = 16384;
/** The most connection fields one paste reading may fill, the bound of a connection import's entry. */
export declare const CONNECTION_PASTE_FIELDS_MAX = 32;
/**
 * The most UTF-16 code units of one value a paste reading fills, as `String.length` counts them: no value read out of
 * a text is longer than the text, whose bound, `CONNECTION_PASTE_TEXT_MAX_BYTES`, this equals.
 */
export declare const CONNECTION_PASTE_VALUE_MAX_CHARACTERS = 16384;
/** The most notices, and apart from them the most cautions, one paste reading may carry. */
export declare const CONNECTION_PASTE_SENTENCES_MAX = 8;
/**
 * The most UTF-16 code units of a paste reading's notice, caution or refusal sentence, as `String.length` counts them:
 * the bound of a connection import's sentence, since each is drawn as one line Studio did not write.
 */
export declare const CONNECTION_PASTE_SENTENCE_MAX_CHARACTERS = 2000;
/**
 * What a paste reader answers for one pasted text:
 *
 * - `unclaimed`: the text is none it reads, although it starts with one of its declared claims; Studio then offers the
 *   text to the next reader that claims it.
 * - `read`: `fields`, the connection fields it filled by the connection field name, `sslMode` among them for a TLS
 *   mode, one of the schema's; `notices`, sentences the dialog shows beside a paste that was read, such as a parameter
 *   applied with a meaning its field does not show; and `cautions`, sentences about what it did not apply and why,
 *   which the dialog shows as a warning. No sentence quotes a value of the text.
 * - `refused`: the text is one it recognises and does not read, with the sentence the dialog shows; `discardPaste`
 *   where the text may hold a secret, so the dialog clears the paste box rather than keep the text to be corrected.
 */
export type PasteReading = {
  readonly outcome: "unclaimed";
} | {
  readonly outcome: "read";
  readonly fields: Readonly<Record<string, string>>;
  readonly notices: readonly string[];
  readonly cautions: readonly string[];
} | {
  readonly outcome: "refused";
  readonly sentence: string;
  readonly discardPaste: boolean;
};
/**
 * The form of a function at a connection string's paste slot (`connection.connectionString.paste.reader`): handed the
 * pasted text alone, trimmed, with its scheme lower-cased, a text of at most `CONNECTION_PASTE_TEXT_MAX_BYTES` UTF-8
 * bytes that starts with one of its paste's claims, it answers what it read. It is called synchronously on Studio's
 * server with `this` undefined, never in a browser.
 */
export type ConnectionPasteReader = (text: string) => PasteReading;
/**
 * What a recommendation card's check is handed: Studio's deep-frozen copy of the fields the card states, as the model
 * wrote them and the SDK's reader of a card's values read them (`readAgentCardValues`), each leaf a text by its name
 * and each group a record of its own stated fields, an optional leaf not written left out. Never the card's change, its
 * rationale, its evidence, the run or the connection.
 */
export interface AgentCardValues {
  readonly [name: string]: string | AgentCardValues;
}
/**
 * One refusal a card check answers: `code`, one of the codes its card declares it answers
 * (`checkRefusals.answered`), and `field`, where the refusal is of one value, the path of a leaf the card states, its
 * names from the top joined by dots. Studio answers the declared sentence of the code; nothing the check writes reaches
 * the model.
 */
export interface AgentCardCheckRefusal {
  readonly code: string;
  readonly field?: string;
}
/** What a card check answers: the card is accepted, or refused by 1 to `CARD_CHECK_REFUSALS_MAX` refusals. */
export type AgentCardCheck = {
  readonly accepted: true;
} | {
  readonly accepted: false;
  readonly refusals: readonly AgentCardCheckRefusal[];
};
/**
 * The form of a function at a statement language's card check slot (`statementLanguageData.agent.card.check`): handed
 * the card's values alone, it answers whether the card is one the engine reads. It is called synchronously in Studio's
 * process with `this` undefined, so it reads nothing but its argument and answers one card one way.
 */
export type AgentCardChecker = (values: AgentCardValues) => AgentCardCheck;
/** The most refusals a card check may answer for one card: one for each leaf a card may state. */
export declare const CARD_CHECK_REFUSALS_MAX = 16;
/**
 * What Studio hands an engine's discovery function (`discovery.connection`) for one container it recognised as one of
 * the engine's variants:
 *
 * - `variant`: the label of the variant it was recognised as.
 * - `matchedBy`: `image` where its image repository is one the variant lists, `env` where the variant's env match is
 *   present on an image CapRover built itself.
 * - `env`: of the engine's declared `envKeys`, each the container's environment holds with a value that is not empty,
 *   and no other key; a frozen record.
 * - `commandPasswordVariable`: the env key holding the password a container's command line gives after a
 *   `commandPasswordFlag` a bundled package declares: the value after the flag is first compared with the upper-case
 *   keys of the engines declaring that flag and the key whose value equals it is forwarded, so a password shaped like
 *   `$NAME` matches its own key and an empty or oversized value matches nothing; only if none matches is it read as a
 *   `$NAME` or `${NAME}` reference naming one of the keys the exporter forwards; either way, Studio hands the function
 *   the key only where it is one of the engine's declared `envKeys`, and null otherwise.
 */
export interface DiscoveredContainer {
  readonly variant: string;
  readonly matchedBy: "image" | "env";
  readonly env: Readonly<Record<string, string>>;
  readonly commandPasswordVariable: string | null;
}
/**
 * What a discovery function answers for one container:
 *
 * - `connection`: the connection's fields by the connection field name, 1 to `DISCOVERED_FIELDS_MAX`, each a text of 1
 *   to `DISCOVERED_VALUE_MAX_CHARACTERS` code units; never `host`, `port` or `connectionString`, since Studio connects
 *   the discovered host on the engine's default port. Whether each is a field its engine's connection takes is Studio's
 *   to read, since the engine is not handed here.
 * - `missing`: the env key whose value the connection needs and the container lacks, which Studio names as the reason
 *   it skipped the service; one of the engine's declared `envKeys`.
 * - `not-matched`: the container is none of the engine's after all, so Studio ignores it as an unknown image.
 */
export type DiscoveredConnection = {
  readonly kind: "connection";
  readonly fields: Readonly<Record<string, string>>;
} | {
  readonly kind: "missing";
  readonly key: string;
} | {
  readonly kind: "not-matched";
};
/**
 * The form of a function at a container discovery's slot (`discovery.connection`): handed the container alone, it
 * answers its connection. It is called synchronously on Studio's server with `this` undefined.
 */
export type DiscoveredConnectionFunction = (container: DiscoveredContainer) => DiscoveredConnection;
/** The most fields a discovered connection may fill: a user, a password, a database and a few an engine adds. */
export declare const DISCOVERED_FIELDS_MAX = 8;
/** The most UTF-16 code units of one value a discovered connection fills, as `String.length` counts them. */
export declare const DISCOVERED_VALUE_MAX_CHARACTERS = 1024;
/**
 * What Studio hands an engine's resource discovery function (`resourceDiscovery.connection`) for one row of a resource
 * the cluster's discovery export listed under one of the engine's kinds, frozen with every list it holds:
 *
 * - `kind`: the slug of the kind the resource was listed under.
 * - `namespace`, `name`: the resource's.
 * - `user`: the row's user, for a kind that states `users`; null otherwise.
 * - `values`: the kind's declared fields the export kept, by field id, and no other: a `boolean` field as a boolean, a
 *   list field (`each`) as the list of its members' texts, any other field as its text; a user field that states
 *   `absent` always holds a value, its own or that text.
 * - `supplied`: whether the row's Secret is the one the resource's author named (`secret.supplied`) rather than the
 *   operator's.
 * - `secret`: of the kind's `secret.kept` keys, each the exported Secret holds with a value that is not empty, and no
 *   other key.
 * - `service`: `<service name>.<namespace>.svc`, the Service the exporter checked for the row.
 * - `clusterDomain`: the cluster's DNS domain, which a name the Secret holds may end with.
 */
export interface DiscoveredResource {
  readonly kind: string;
  readonly namespace: string;
  readonly name: string;
  readonly user: string | null;
  readonly values: Readonly<Record<string, string | boolean | readonly string[]>>;
  readonly supplied: boolean;
  readonly secret: Readonly<Record<string, string>>;
  readonly service: string;
  readonly clusterDomain: string;
}
/**
 * What a resource discovery function answers for one row:
 *
 * - `connection`: the connection's fields, held as a discovered container's are (1 to `DISCOVERED_FIELDS_MAX` texts,
 *   never `host`, `port` or `connectionString`); `port`, an integer of 1 to 65535, left out for the engine's default
 *   port (`connection.defaults.port`); and `member`, the name of the pod of the Service the connection dials, an RFC
 *   1123 subdomain of at most 253 characters, left out to dial the Service itself. Studio writes the host from the
 *   Service it checked, `<member>.<service>`, so no answer names a host, and refuses a host that is no DNS name by its
 *   own rule, naming the label or the length at fault. Whether each field is one its engine's connection takes is Studio's to read.
 * - `missing`: a key of the kind's `secret.kept` the Secret lacks, which Studio names as the reason it skipped the row.
 * - `refused`: the id of one of the engine's declared `resourceDiscovery.refusals`, whose sentence Studio shows with
 *   its slots filled from names, never from a Secret value.
 */
export type ResourceConnection = {
  readonly kind: "connection";
  readonly fields: Readonly<Record<string, string>>;
  readonly port?: number;
  readonly member?: string;
} | {
  readonly kind: "missing";
  readonly key: string;
} | {
  readonly kind: "refused";
  readonly id: string;
};
/**
 * The form of a function at a resource discovery's slot (`resourceDiscovery.connection`): handed one row alone, it
 * answers its connection. It is called synchronously on Studio's server with `this` undefined.
 */
export type ResourceConnectionFunction = (resource: DiscoveredResource) => ResourceConnection;
/**
 * One object of the inventory an inventory check is handed: an object the run's captured inventory lists that a request
 * can name, by its `name`, its `path` where the capture states one (a nested object's names from the top, the object's
 * own name last), its `kind` where the capture states one, and its `columns`, each by its name and type, empty where
 * the capture lists none.
 */
export interface InventoryCheckObject {
  readonly name: string;
  readonly path: readonly string[] | null;
  readonly kind: string | null;
  readonly columns: readonly {
    readonly name: string;
    readonly type: string;
  }[];
}
/**
 * What an inventory check is handed beside the request's text: Studio's deep-frozen copy of the objects the run's
 * captured inventory lists that a request can name, and whether that inventory claims to be complete.
 */
export interface InventoryCheckInventory {
  /** False where the capture says a bound bit or a container went unread: an absence is then no evidence. */
  readonly complete: boolean;
  readonly objects: readonly InventoryCheckObject[];
}
/**
 * What an inventory check answers for one text:
 *
 * - `unread`: the text names nothing the check can read; a plan draft is then not one the check applies to, and a
 *   request passes.
 * - `checked`: `notListed`, every name the text reads that the inventory does not list, whether or not the inventory is
 *   complete, each as the text writes it, of any character; and `problem`, a sentence in the package's words where it
 *   can decide from the inventory that the read would answer nothing, null otherwise. A package states a problem only
 *   where it honours `complete`, since an absence from an incomplete inventory is no evidence. Studio refuses the
 *   request with the sentence, shown as the provider's text, before anything is sent.
 */
export type InventoryCheckAnswer = {
  readonly kind: "unread";
} | {
  readonly kind: "checked";
  readonly notListed: readonly string[];
  readonly problem: string | null;
};
/**
 * The form of a function at a statement language's inventory check slot
 * (`statementLanguageData.agent.request.inventoryCheck`): handed a request or a plan draft's text and the run's
 * inventory, it answers the names the text reads that the inventory does not list and whether the read would answer
 * nothing. It is called synchronously in Studio's process with `this` undefined, so it reads nothing but its arguments.
 */
export type InventoryCheckFunction = (text: string, inventory: InventoryCheckInventory) => InventoryCheckAnswer;
/** The most names an inventory check may answer as not listed for one text. */
export declare const INVENTORY_CHECK_NAMES_MAX = 256;
/** The most UTF-16 code units of one name an inventory check answers as not listed, as `String.length` counts them. */
export declare const INVENTORY_CHECK_NAME_MAX_CHARACTERS = 512;
/** The most UTF-16 code units of the problem an inventory check answers, as `String.length` counts them. */
export declare const INVENTORY_CHECK_PROBLEM_MAX_CHARACTERS = 4096;
/**
 * What a plan's statement function answers: the statement that asks the engine's plan of the statement it was handed,
 * or a decline with the sentence a person reads, null where it has none.
 */
export type PlanStatementAnswer = {
  readonly statement: string;
} | {
  readonly declined: string | null;
};
/**
 * A plan's statement function (`editor.plan.statement`): handed the explain format Studio asks the plan in, the
 * statement a person asked the plan of, which Studio hands only where it leads with SELECT or WITH under the engine's
 * grammar, the mode, and a frozen copy of the engine record's statement grammar, it answers the statement that asks the
 * plan or a decline. Studio sends a built statement on the engine's session as the run does.
 */
export type PlanStatementFunction = (format: string, statement: string, mode: PlanMode, grammar: SqlGrammar) => PlanStatementAnswer;
/**
 * A plan's renderer (`editor.plan.render`): handed the explain format and the rows its plan request answered, frozen, as
 * their JSON text reads, it answers the plan the view draws, or null for rows it cannot read.
 */
export type PlanRenderFunction = (format: string, rows: readonly Readonly<Record<string, unknown>>[]) => Plan | null;
/**
 * An agent overlay's plan summary (`agent.overlay.dialect.planReading.summarise`): handed the rows the engine's
 * estimating plan answered, frozen, it answers the access the agent weighs.
 */
export type PlanSummaryFunction = (rows: readonly Readonly<Record<string, unknown>>[]) => AgentPlanSummary;
/**
 * How many UTF-8 bytes a built plan statement may add to the statement it plans: the longest prefix a builder adds is
 * 40 bytes (measured 2026-12-07 over 1,824 built statements of every built format Studio held, both modes), so 256
 * leaves room for any prefix and refuses a statement that carries more than one.
 */
export declare const PLAN_STATEMENT_SLACK_BYTES = 256;
/**
 * The most UTF-16 code units of a plan statement's decline sentence: the longest Studio held was 255 (measured
 * 2026-12-07 over the explain goldens of every format), about eight times less.
 */
export declare const PLAN_DECLINE_MAX_CHARACTERS = 2000;
/** The most steps a drawn plan holds: the largest golden plan held 66 (measured 2026-12-07), about 300 times less. */
export declare const PLAN_STEPS_MAX = 20000;
/**
 * The most steps deep a drawn plan is, its root one deep: the deepest golden plan was 66 (measured 2026-12-07, a case
 * of one reader's own depth cut at 64), about four times less, and no reader that cuts its own depth reaches it.
 */
export declare const PLAN_DEPTH_MAX = 256;
/**
 * The most UTF-16 code units of a step's label, target or index, and of a costed plan's finding title or insight label
 * and value, the bound of a step's detail: a reader writes what distinguishes a step into its label, so a step that
 * reads a wide table names each column there. The longest label a shipped reader drew of a real plan held 24,414, a
 * scan of 500 columns with a filter and an order (measured 2026-12-08), and the longest golden one 97.
 */
export declare const PLAN_LABEL_MAX_CHARACTERS = 65536;
/**
 * The most UTF-16 code units of a step's detail or filter, and of a costed plan's finding description: the longest
 * golden one held 245 (measured 2026-12-07), about 270 times less.
 */
export declare const PLAN_DETAIL_MAX_CHARACTERS = 65536;
/**
 * The most UTF-8 bytes of a drawn plan's raw value as its JSON text: the largest golden one was 3,625 (measured
 * 2026-12-07), and the bound is a connection import's answer's.
 */
export declare const PLAN_RAW_MAX_BYTES = 4194304;
/** The most findings a costed plan holds: the most a golden plan held was 1 (measured 2026-12-07). */
export declare const PLAN_FINDINGS_MAX = 256;
/** The most insights a costed plan holds: the most a golden plan held was 3 (measured 2026-12-07). */
export declare const PLAN_INSIGHTS_MAX = 16;
/** The most UTF-16 code units of a plan's processed amount: the longest golden one held 4 (measured 2026-12-07). */
export declare const PLAN_PROCESSED_MAX_CHARACTERS = 64;
/**
 * The answer form of each slot whose answer the SDK states: a composed statement, a retry's match (whether a database
 * error is the one the retry answers, a boolean) and its rewrite (the statement to send instead, a composed
 * statement), a shape test's fragment, a schema name, the catalog rows a row mapper turns a catalog read's rows into, the estimates of a statistics read, the tables
 * of a catalog capture, a request reading, a dialect's request
 * (a tree click's, Generate Query's, a row action's, Generate Count Query's or Generate Test Data's, the last handed
 * Studio's value writer beside its scope) or an SQL engine's (a tree click's or
 * Generate Query's), a text or null where the function writes no request for the
 * object it was handed, a seed check's refusals, the text the query event log keeps of a statement, a confirmation
 * reading, a connection import's entries, a card check, a paste reading, a typed literal, a type read from a sample, a
 * bound edit's right-hand side, a column definition, one migration statement, the statements of a column change, a
 * CREATE TABLE's key clause, a discovered connection, an inventory check's answer, a resource connection, a plan
 * statement or its decline, a drawn plan, a plan summary, or the values of columns.
 */
export declare const FUNCTION_ANSWER_FORMS: Readonly<{
  readonly "/agent/overlay/dialect/catalogRead/compose/columns": "statement";
  readonly "/agent/overlay/dialect/catalogRead/compose/relations": "statement";
  readonly "/agent/overlay/dialect/catalogRead/compose/indexes": "statement";
  readonly "/agent/overlay/dialect/catalogRead/compose/statistics": "statement";
  readonly "/agent/overlay/dialect/catalogRead/declaredSchema": "schema";
  readonly "/agent/overlay/dialect/catalogRead/retry/matches": "match";
  readonly "/agent/overlay/dialect/catalogRead/retry/rewrite": "statement";
  readonly "/agent/overlay/dialect/catalogRead/mapRows": "catalog-rows";
  readonly "/agent/overlay/dialect/profileComposition/shapeTests/email": "fragment";
  readonly "/agent/overlay/dialect/profileComposition/shapeTests/digitRun": "fragment";
  readonly "/agent/overlay/dialect/statistics/build": "estimates";
  readonly "/agent/overlay/dialect/catalogCapture/build": "tables";
  readonly "/statementLanguageData/agent/request/reader": "request-reading";
  readonly "/editor/dialect/requestFunctions/table": "request";
  readonly "/editor/dialect/requestFunctions/select": "request";
  readonly "/connection/connectionString/seedCheck": "seed-refusals";
  readonly "/sqlText/redaction/reader": "kept-statement";
  readonly "/statementLanguageData/confirmation/function": "confirmation-reading";
  readonly "/connection/import/importer": "connection-import";
  readonly "/editor/dialect/requestFunctions/rowAction": "request";
  readonly "/statementLanguageData/agent/card/check": "card-check";
  readonly "/connection/connectionString/paste/reader": "paste-reading";
  readonly "/editor/dialect/requestFunctions/count": "request";
  readonly "/sqlStatements/requestFunctions/table": "request";
  readonly "/sqlStatements/requestFunctions/select": "request";
  readonly "/sqlWriting/export/typedLiteral": "typed-literal";
  readonly "/sqlWriting/export/declareFromSample": "declared-type";
  readonly "/sqlWriting/inlineEdit/boundEdit": "bound-edit";
  readonly "/migrationDdl/columnDef": "ddl-fragment";
  readonly "/migrationDdl/dropIndex": "ddl-statement";
  readonly "/migrationDdl/dropForeignKey": "ddl-statement";
  readonly "/migrationDdl/addColumn": "ddl-statement";
  readonly "/migrationDdl/dropColumn": "ddl-statement";
  readonly "/migrationDdl/modifyColumn": "ddl-statements";
  readonly "/sqlWriting/export/createTableKey/clause": "ddl-fragment";
  readonly "/discovery/connection": "discovered-connection";
  readonly "/statementLanguageData/agent/request/inventoryCheck": "inventory-check";
  readonly "/resourceDiscovery/connection": "resource-connection";
  readonly "/editor/plan/statement": "plan-statement";
  readonly "/editor/plan/render": "plan";
  readonly "/agent/overlay/dialect/planReading/summarise": "plan-summary";
  readonly "/editor/dialect/requestFunctions/insert": "request";
  readonly "/agent/overlay/dialect/columnValues/compose": "statement";
  readonly "/agent/overlay/dialect/columnValues/build": "column-values";
}>;
/** A slot whose answer form the SDK states. */
export type AnsweredFunctionSlot = keyof typeof FUNCTION_ANSWER_FORMS;
/** What each answer form reads as, once held to it. */
interface AnswerForms {
  readonly statement: string;
  readonly match: boolean;
  readonly fragment: string;
  readonly schema: string;
  readonly "catalog-rows": AgentCatalogRows;
  readonly estimates: ReadonlyMap<string, AgentTableEstimate>;
  readonly "column-values": AgentColumnValues;
  readonly tables: ReadonlyMap<string, CapturedTable>;
  readonly "request-reading": RequestReading;
  readonly request: string | null;
  readonly "seed-refusals": readonly SeedRefusal[];
  readonly "kept-statement": string;
  readonly "confirmation-reading": ConfirmationReading;
  readonly "connection-import": ConnectionImportAnswer;
  readonly "card-check": AgentCardCheck;
  readonly "paste-reading": PasteReading;
  readonly "typed-literal": TypedLiteralAnswer;
  readonly "declared-type": string | null;
  readonly "bound-edit": string | null;
  readonly "ddl-fragment": string;
  readonly "ddl-statement": string;
  readonly "ddl-statements": readonly string[];
  readonly "discovered-connection": DiscoveredConnection;
  readonly "inventory-check": InventoryCheckAnswer;
  readonly "resource-connection": ResourceConnection;
  readonly "plan-statement": PlanStatementAnswer;
  readonly plan: Plan | null;
  readonly "plan-summary": AgentPlanSummary;
}
/** The answer of a function at `Slot`, once held to its form. */
export type FunctionAnswer<Slot extends AnsweredFunctionSlot> = AnswerForms[(typeof FUNCTION_ANSWER_FORMS)[Slot]];
/**
 * Why an answer is refused: a promise, where every slot answers synchronously; a value of another form; an empty text;
 * a text, a list or a map past its bound; a request holding a control character other than a line feed, or a seed
 * refusal's sentence, a confirmation refusal or a connection import's name or sentence holding any control character;
 * or either holding a format character or a line or paragraph separator.
 */
export type FunctionAnswerRefusal = "thenable" | "wrong-form" | "empty" | "over-bound" | "control-character" | "format-character";
/** An answer held to its slot's form: the value Studio reads, or why it is refused. */
export type FunctionAnswerCheck<Slot extends AnsweredFunctionSlot> = {
  readonly kind: "read";
  readonly answer: FunctionAnswer<Slot>;
} | {
  readonly kind: "refused";
  readonly refusal: FunctionAnswerRefusal;
};
/**
 * `answer`, what the function at `slot` answered when it was called with copies of `args`, held to the slot's form and
 * bound: a composed statement, a retry's rewrite among them, a text of at least one and at most
 * `COMPOSED_STATEMENT_MAX_BYTES` UTF-8 bytes; a retry's match, a boolean; a shape test, a text of at least one and at most `SHAPE_TEST_MAX_BYTES` bytes; a schema name, a text of at least one and at
 * most `MAX_CATALOG_SELECTOR_LENGTH` characters; a statistics read's estimates as `estimatesOf` reads them, against the
 * rows the builder was called with, `args[0]`; a catalog capture's tables as `tablesOf` reads them, against the
 * rows of every kind the builder was called with, `args[0]`, a map of lists; a request reading as `readingOf` reads it;
 * a dialect's request as `requestRefusal` reads it, null read as the function's decline; a seed check's refusals
 * as `seedRefusalsOf` reads them; the text a command redaction reader keeps of a statement, a text of at least one
 * and at most `KEPT_STATEMENT_MAX_BYTES` UTF-8 bytes; a confirmation reading as `confirmationReadingOf` reads it; a
 * connection import's entries as `connectionImportOf` reads them; a card check as `cardCheckOf` reads it; a paste
 * reading as `pasteReadingOf` reads it; a discovered connection as `discoveredConnectionOf` reads it; an inventory
 * check's answer as `inventoryCheckOf` reads it; a resource connection as `resourceConnectionOf` reads it; a plan
 * statement as `planStatementOf` reads it, against the statement and the grammar the function was handed, `args[1]` and
 * `args[3]`; a drawn plan as `drawnPlanOf` reads it; a plan summary as `planSummaryOf` reads it; and the values of
 * columns as `columnValuesOf` reads them, against the rows and the most values of a column the builder was called with,
 * `args[0]` and `args[1]`.
 * `args` are the caller's own arguments,
 * never the copies the function held: a function can write into a map it was handed, so a bound read from that map
 * would be the function's to move. A promise is refused as `thenable`, whatever the slot. Calls no function of the
 * answer, and never throws for an answer that holds no Proxy, whose traps are the package's own code.
 *
 * @throws {TypeError} For a plan statement checked with `args` that hold no statement text and grammar record where the
 * function was handed them, a defect of the caller's.
 */
export declare function checkFunctionAnswer<Slot extends AnsweredFunctionSlot>(slot: Slot, answer: unknown, args: readonly unknown[]): FunctionAnswerCheck<Slot>;
export {};