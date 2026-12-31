import { AgentCredentialFormClaim, AgentCuratedReading, AgentLanguageText, AgentMcpLeastTimeout, AgentMcpTool, AgentReadingRefusal, AgentRequestEnumeration, AgentRequestInteger, AgentRequestKeyCheck, AgentRequestName, AgentRequestObjectForm, AgentRequestRead, AgentRequestRefusedNames, AgentRequestTextForm, AgentTextPlanPosture, AgentTextPosture, AgentWalkScope, AgentWalkWhenNoDefault, Calls, ConsoleCalls, EngineGrant, ExecuteCall, ExecuteRequestField, Facets, GrantAgentCredential, GrantAgentReading, GrantClaims, GrantConnectionFieldClass, GrantKeywordSequence, GrantMaskingExemptColumns, GrantReasons, KindGroup, KindRowAction, KindUpload, MaintenanceOperation, MaintenanceSpec, MonacoLanguageId, ObjectKind, ObjectKindId, ObjectModel, ServerLevel, StatementConfirmation, StatementLanguageAgent, StatementLanguageData } from "../manifest-types.generated-3e8c6b11.js";
/** A declared object kind with each member it may leave out composed, and whether it has source. */
export interface ComposedObjectKind extends Omit<ObjectKind, "sourceLanguage" | "hasColumns" | "acceptsSourceEdits" | "hasContent" | "hasContentVersions" | "takesUpload" | "childKinds" | "attachedTo" | "acceptsRowWrites" | "countIsListing" | "group" | "servedWhereOpenNames"> {
  /** Whether an object of the kind has a definition the engine reads back: whether the kind states a source language. */
  readonly hasSource: boolean;
  readonly sourceLanguage: MonacoLanguageId | null;
  readonly hasColumns: boolean;
  readonly acceptsSourceEdits: boolean;
  readonly hasContent: boolean;
  readonly hasContentVersions: boolean;
  readonly takesUpload: KindUpload | null;
  readonly childKinds: readonly ObjectKindId[];
  readonly attachedTo: ObjectKindId | null;
  readonly acceptsRowWrites: boolean;
  readonly countIsListing: boolean;
  readonly group: KindGroup | null;
}
/** A declared agent walk scope with the containers it reads besides the default and its fallback composed. */
export interface ComposedWalkScope extends Omit<AgentWalkScope, "alsoWalk" | "whenNoDefault"> {
  readonly alsoWalk: NonNullable<AgentWalkScope["alsoWalk"]>;
  readonly whenNoDefault: AgentWalkWhenNoDefault | null;
}
/** A declared row action with whether activating a row of its kinds runs it composed. */
export interface ComposedRowAction extends Omit<KindRowAction, "activates"> {
  readonly activates: boolean;
}
/** A declared object model with each fact it may leave out composed at its none. */
export interface ComposedObjectModel extends Omit<ObjectModel, "objectKinds" | "rowActions" | "tablesNeedContainer" | "agentWalkScope" | "maskedNameKinds"> {
  /** The kinds every session of the engine serves, in declaration order. */
  readonly objectKinds: readonly ComposedObjectKind[];
  /**
   * The kinds a session serves only where its open names them (`servedWhereOpenNames`), in declaration order; an empty
   * list where the model states none. A session's model (`sessionObjectModel`) moves the ones its open names into its
   * `objectKinds`, so every reader of a model reads the kinds its session serves there.
   */
  readonly openNamedKinds: readonly ComposedObjectKind[];
  readonly rowActions: readonly ComposedRowAction[];
  readonly tablesNeedContainer: boolean;
  readonly agentWalkScope: ComposedWalkScope | null;
  readonly maskedNameKinds: readonly ObjectKindId[];
}
/**
 * `model`, an object model an engine declares, with each fact it may leave out composed at its none, and its kinds
 * split into the ones every session serves (`objectKinds`) and the ones only a session whose open names them serves
 * (`openNamedKinds`). Frozen.
 */
export declare function composeObjectModel(model: ObjectModel): ComposedObjectModel;
/** The id of the level a server-level connection's model states above the engine's own levels: the server's databases. */
export declare const SERVER_LEVEL_CONTAINER_ID = "catalog";
/**
 * `model`, an engine's composed object model, with the server level `level` put above its container levels, its id
 * `SERVER_LEVEL_CONTAINER_ID` and its words the level's, every other member by reference: the model a connection that
 * reaches the whole server answers. Frozen.
 *
 * @throws {Error} Naming `server-level-catalog-declared`, where `model` states a level of that id already, which the
 * validator refuses for an engine that states a server level.
 */
export declare function composeServerLevelModel(model: ComposedObjectModel, level: ServerLevel): ComposedObjectModel;
/** A declared maintenance spec with its placements, title and description composed at their none where it leaves them out. */
export interface ComposedMaintenanceSpec extends Omit<MaintenanceSpec, "perEntity" | "global" | "title" | "description"> {
  readonly perEntity: boolean;
  readonly global: boolean;
  readonly title: string | null;
  readonly description: string | null;
}
/** An engine's declared maintenance, its list and its specs, each composed at its none where the facets leave it out. */
export interface ComposedMaintenance {
  readonly maintenance: readonly MaintenanceOperation[];
  readonly maintenanceSpecs: readonly ComposedMaintenanceSpec[];
}
/** The maintenance `facets`, an engine's declared facets, offers, with each member it may leave out composed. Frozen. */
export declare function composeMaintenance(facets: Facets): ComposedMaintenance;
/** A console execute with the request fields it honours composed at none where it leaves them out. */
export interface ComposedExecuteCall extends Omit<ExecuteCall, "honours"> {
  readonly honours: readonly ExecuteRequestField[];
}
/** The console's calls with their execute composed (`ComposedExecuteCall`). */
export interface ComposedConsoleCalls extends Omit<ConsoleCalls, "execute"> {
  readonly execute: ComposedExecuteCall;
}
/** A package's calls with each member they may leave out composed: the request fields its console execute honours. */
export interface ComposedCalls extends Omit<Calls, "console"> {
  readonly console: ComposedConsoleCalls;
}
/**
 * `calls`, a package's declared calls, with each member they may leave out composed at its none: the request fields its
 * console execute honours, none where execute leaves them out. Its console and execute are new frozen objects, every
 * member in the schema's order; every other segment is the declared one.
 */
export declare function composeCalls(calls: Calls): ComposedCalls;
/** A statement confirmation with its two claims composed: false where the data leaves a claim out. */
export interface ComposedStatementConfirmation extends Omit<StatementConfirmation, "decidesAlone" | "safetyAnalysis"> {
  readonly decidesAlone: boolean;
  readonly safetyAnalysis: boolean;
}
/** An integer rule with its default composed: null where a read takes none. */
export interface ComposedAgentRequestInteger extends Omit<AgentRequestInteger, "default"> {
  readonly default: number | null;
}
/** A refused group of a name rule with its texts composed: none where it refuses no text a name holds anywhere. */
export interface ComposedAgentRequestRefusedNames extends Omit<AgentRequestRefusedNames, "contains"> {
  readonly contains: readonly string[];
}
/** A name rule with each of its refused groups composed (`ComposedAgentRequestRefusedNames`). */
export interface ComposedAgentRequestName extends Omit<AgentRequestName, "refused"> {
  readonly refused: readonly ComposedAgentRequestRefusedNames[];
}
/**
 * A key's value rule with an integer rule's default and a name rule's refused groups composed
 * (`ComposedAgentRequestInteger`, `ComposedAgentRequestName`).
 */
export type ComposedAgentRequestRule = AgentRequestEnumeration | ComposedAgentRequestInteger | ComposedAgentRequestName;
/** A key check with its rule composed (`ComposedAgentRequestRule`). */
export interface ComposedAgentRequestKeyCheck extends Omit<AgentRequestKeyCheck, "rule"> {
  readonly rule: ComposedAgentRequestRule;
}
/** A read of an object request form with each of its key checks composed. */
export interface ComposedAgentRequestRead extends Omit<AgentRequestRead, "checks"> {
  readonly checks: readonly ComposedAgentRequestKeyCheck[];
}
/** An object request form with its common checks and its reads composed. */
export interface ComposedAgentRequestObjectForm extends Omit<AgentRequestObjectForm, "common" | "reads"> {
  readonly common: readonly ComposedAgentRequestKeyCheck[];
  readonly reads: readonly ComposedAgentRequestRead[];
}
/** A request form composed: an object form's integer rules with their defaults, and a text form as stated. */
export type ComposedAgentRequestForm = ComposedAgentRequestObjectForm | AgentRequestTextForm;
/** A curated reading with its refusals composed: none where it answers none. */
export interface ComposedAgentCuratedReading extends Omit<AgentCuratedReading, "refusals"> {
  readonly refusals: readonly AgentReadingRefusal[];
}
/**
 * An MCP statement tool with the three members it may leave out composed: its least timeout, null where the shared
 * least holds, and whether its answers carry the provider's warnings and whether it withholds a connection's database
 * setting, false where it states neither.
 */
export interface ComposedAgentMcpTool extends Omit<AgentMcpTool, "leastTimeout" | "answersWarnings" | "withholdsDatabase"> {
  readonly leastTimeout: AgentMcpLeastTimeout | null;
  readonly answersWarnings: boolean;
  readonly withholdsDatabase: boolean;
}
/** An agent-mode posture with its plan posture composed: null where the shared plan posture holds. */
export interface ComposedAgentTextPosture extends Omit<AgentTextPosture, "plan"> {
  readonly plan: AgentTextPlanPosture | null;
}
/** An agent text with its posture composed (`ComposedAgentTextPosture`). */
export interface ComposedAgentLanguageText extends Omit<AgentLanguageText, "posture"> {
  readonly posture: ComposedAgentTextPosture;
}
/** An agent part with its request form, its text, its MCP statement tool and its readings composed. */
export interface ComposedStatementLanguageAgent extends Omit<NonNullable<StatementLanguageAgent>, "request" | "text" | "mcp" | "readings"> {
  readonly request: ComposedAgentRequestForm;
  readonly text: ComposedAgentLanguageText;
  readonly mcp: ComposedAgentMcpTool | null;
  readonly readings?: readonly ComposedAgentCuratedReading[];
}
/**
 * An engine's statement language data with each member it may leave out composed: its confirmation's two claims, and
 * its agent part, null where agent mode sends the language no statement.
 */
export interface ComposedStatementLanguageData extends Omit<StatementLanguageData, "confirmation" | "agent"> {
  readonly confirmation: ComposedStatementConfirmation;
  readonly agent: ComposedStatementLanguageAgent | null;
}
/**
 * `data`, the statement language data an engine declares, composed: null, its absent reading, where the engine leaves
 * it out; otherwise the data with its confirmation's two claims, false where it leaves one out, and its agent part
 * composed (`composeAgent`), null where agent mode sends the language no statement. Frozen where it composes a member;
 * every member it does not compose is the declared one, by reference.
 */
export declare function composeStatementLanguageData(data: StatementLanguageData): ComposedStatementLanguageData;
export declare function composeStatementLanguageData(data: StatementLanguageData | undefined): ComposedStatementLanguageData | null;
/** The members of a grant this module writes in their register type, the value the grant register reads. */
type ComposedGrantMember = "singleWriterFile" | "maskingExemptColumns" | "exposable" | "statementRead" | "hostPathFields" | "agentCredential" | "statementLanguage" | "agentReadings" | "catalogReadCommandShaped" | "servesOneSession" | "agentExecution" | "confirmExemptForms" | "decidesAlone" | "languageSha256" | "connectionFieldClasses" | "metadataEndpoint";
/** A grant's claims composed: every member stated, each in the grant register's row type. */
export interface ComposedGrantClaims extends Omit<GrantClaims, ComposedGrantMember> {
  readonly singleWriterFile: boolean;
  readonly maskingExemptColumns: NonNullable<GrantMaskingExemptColumns> | null;
  readonly exposable: boolean;
  readonly statementRead: boolean;
  readonly hostPathFields: readonly string[];
  readonly agentCredential: NonNullable<GrantAgentCredential> | null;
  readonly statementLanguage: string | null;
  readonly agentReadings: readonly GrantAgentReading[];
  readonly catalogReadCommandShaped: boolean;
  readonly servesOneSession: string | null;
  readonly agentExecution: boolean;
  readonly confirmExemptForms: readonly GrantKeywordSequence[];
  readonly decidesAlone: boolean;
  readonly languageSha256: string | null;
  readonly connectionFieldClasses: readonly GrantConnectionFieldClass[];
  readonly metadataEndpoint: boolean;
}
/** An engine's grant composed: its claims (`ComposedGrantClaims`) and its review notes as stated. */
export interface ComposedEngineGrant {
  readonly grants: ComposedGrantClaims;
  readonly reasons?: GrantReasons;
}
/**
 * `grant`, the grant an engine's manifest states, composed: one object of every grant member in the order of the
 * schema's `grantClaims`, which is the grant register's row order, so a member the schema gains and this function
 * does not write fails the typecheck here, each member the grant leaves out at its absent reading; and its review
 * notes as stated, left out where it states none. Frozen; each stated member's value is the stated one, by reference.
 */
export declare function composeEngineGrant(grant: EngineGrant): ComposedEngineGrant;
/** The form of a seed agent credential, in the vocabulary of a grant's `agentCredential.form`. */
export type SeedAgentCredentialForm = GrantAgentCredential["form"];
/**
 * The form of the seed agent credential an engine whose agent credential form claim is `claim` takes: a user and a
 * password (`pair`) for `pair`, a user other than the connection's own and its password (`dedicated-pair`) for
 * `dedicated-user`, and a password alone (`secret`) for `token` and `service-account-key`; null for `none`, under which
 * every agent acquisition is refused, so the engine's seeds take no agent credential.
 */
export declare function seedAgentCredentialForm(claim: AgentCredentialFormClaim): SeedAgentCredentialForm | null;
export {};