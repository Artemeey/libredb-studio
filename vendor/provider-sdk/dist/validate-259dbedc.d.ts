import { EngineDeclaration, ProviderManifest } from "./manifest-types.generated-3e8c6b11.js";
/** Every rule a schema refusal can name: the schema's own first, then the code rules. */
export declare const SCHEMA_REFUSAL_RULES: readonly ["unknown-key", "missing-key", "wrong-type", "value-not-allowed", "pattern-mismatch", "out-of-range", "too-few", "too-many", "duplicate", "no-variant", "default-stated", "engine-id-duplicate", "compatibility-engine-missing", "compatibility-engine-undeclared", "compatibility-endpoint-untested", "refused-field-declared", "refused-field-duplicate", "refused-field-reserved", "superseding-field-undeclared", "seed-only-field-undeclared", "host-path-field-undeclared", "host-path-field-secret", "field-undeclared", "field-not-declared", "declared-field-reserved", "declared-field-duplicate", "declared-field-unlisted", "declared-field-label-missing", "operator-only-field-listed", "operator-only-field-not-seed-only", "declared-secret-control", "declared-secret-cache-key", "declared-secret-fingerprint", "declared-secret-agent-identity", "declared-cosmetic-class", "declared-cosmetic-framed", "declared-advanced-control", "declared-advanced-icon", "dialog-entry-duplicate", "options-missing", "options-not-select", "option-value-duplicate", "shown-when-chained", "shown-when-value-not-an-option", "absent-value-not-an-option", "absent-value-unread", "absent-value-missing", "host-uri-schemes-without-host", "host-endpoint-without-host", "host-endpoint-with-port", "host-endpoint-with-host-uri-schemes", "host-endpoint-with-url-form", "host-endpoint-scheme-duplicate", "host-endpoint-special-scheme", "host-reading-without-host", "host-reading-with-ssh-tunnel", "host-reading-with-host-endpoint", "host-reading-with-host-uri-schemes", "billed-compute-field-not-taken", "billed-compute-names-nothing", "credential-warning-field-undeclared", "no-secret-warning-duplicate", "env-proxy-variable", "state-directory-environment-undeclared", "metadata-endpoint-env-undeclared", "field-rule-duplicate", "field-rule-empty", "pattern-invalid", "pattern-not-portable", "pattern-end-escaped", "read-query-forms-without-paging", "read-query-forms-two-pagings", "mcp-read-past-not-one", "mcp-read-past-fill-missing", "mcp-read-past-fill-unknown", "sql-statements-without-sql", "written-in-beside-language-data", "sql-requests-beside-dialect", "function-name-shared", "sql-statements-empty", "writing-forms-empty", "select-row-bound-unread", "temporal-literal-empty", "completion-quoting-unread", "char-range-inverted", "local-file-string-unchecked", "connection-string-accepted-unread", "scheme-without-paste", "url-form-formats-differ", "url-form-scheme-duplicate", "scheme-outside-url-form", "url-form-field-undeclared", "url-form-tls-mode-unlisted", "tls-mode-order", "fence-alias-engine-id", "fence-alias-duplicate", "fence-alias-generic", "engine-id-generic", "explain-alternatives-without-format", "explain-alternative-declared", "plan-without-format", "wrapper-group-count", "type-name-duplicate", "composite-literals-empty", "composite-name-duplicate", "composite-map-arrays-without-array", "statement-read-unexposed", "agent-credential-form-missing", "agent-credential-without-form", "denied-file-access-unread", "masking-exemption-unanchored", "write-reach-summary-differs", "editor-write-path-unproven", "metadata-operation-duplicate", "metadata-column-duplicate", "maintenance-spec-unlisted", "maintenance-spec-duplicate", "maintenance-spec-missing", "maintenance-spec-unplaced", "maintenance-typed-confirmation-unasked", "maintenance-typed-target-unasked", "maintenance-description-undrawn", "maintenance-preview-unplaced", "agent-reading-panel-not-offered", "agent-overlay-unspoken", "agent-dialect-missing", "agent-dialect-unspoken", "agent-dialect-without-sql-writing", "statement-language-name-differs", "statement-language-data-sql", "confirmation-operations-unread", "confirmation-function-unpaired", "console-route-without-console", "console-route-operations", "console-route-text-bound", "statement-language-agent-unspoken", "request-key-undeclared", "request-key-unruled", "request-key-ruled-twice", "request-reader-unpaired", "request-reader-refusal-repeated", "request-read-duplicate", "request-reads-without-selector", "request-integer-range-empty", "request-integer-default-outside", "request-name-range-reversed", "request-name-range-not-one-character", "request-name-length-empty", "request-name-refused-unreachable", "agent-text-fill-unknown", "agent-tool-not-offered", "agent-analysis-rule-answer-unnamed", "agent-mcp-description-over-bound", "agent-mcp-description-engines-unfilled", "agent-reading-id-duplicate", "agent-reading-id-reserved", "agent-reading-tool-duplicate", "agent-reading-tool-studio", "agent-reading-workflow-duplicate", "agent-reading-field-duplicate", "agent-reading-field-reserved", "agent-reading-field-length-unpaired", "agent-reading-request-field-without-reader", "agent-reading-request-field-repeated", "agent-reading-refusal-duplicate", "agent-reading-refusal-studio", "agent-reading-event-duplicate", "agent-reading-event-studio", "agent-reading-verifier-misnamed", "agent-reading-shortfall-unpaired", "agent-reading-shortfall-duplicate", "agent-reading-shortfall-studio", "agent-reading-text-over-bound", "agent-reading-call-not-offered", "agent-reading-call-unused", "agent-card-change-studio", "agent-card-reading-not-stated", "agent-card-reading-not-cited", "agent-card-field-duplicate", "agent-card-field-reserved", "agent-card-field-length-unpaired", "agent-card-leaves-over-bound", "agent-card-refusal-repeated", "agent-card-fill-not-taken", "agent-card-text-over-bound", "statistics-without-catalog-read", "catalog-capture-without-catalog-read", "column-values-without-catalog-capture", "capture-kind-word-duplicate", "plan-estimate-prefix-executes", "plan-reading-without-estimate", "object-model-missing", "object-level-duplicate", "object-level-order", "object-kind-duplicate", "object-kind-unstated", "object-kind-open-named", "object-row-activation-duplicate", "object-source-inconsistent", "object-source-not-offered", "object-key-scan-missing", "object-key-scan-not-offered", "key-scan-count-inverted", "key-scan-levels-separator", "key-scan-levels-spelling", "key-scan-root-kind-container", "key-scan-root-kind-unlisted", "key-scan-database-level", "key-scan-database-field", "object-edit-without-source", "object-edit-no-kind", "object-edit-path-absent", "object-content-not-offered", "object-content-no-kind", "object-content-versions-inconsistent", "object-upload-not-offered", "object-upload-no-kind", "object-upload-path-absent", "agent-walk-none-reads-containers", "agent-walk-none-schema-diff", "agent-walk-none-unlisted", "server-level-field-undeclared", "server-level-field-role", "server-level-field-repeated", "server-level-alias-role", "server-level-model-unstated", "server-level-catalog-declared", "server-level-key-scan", "server-level-local-file", "container-field-role", "container-field-required", "container-field-server-level", "container-field-local-file", "container-field-model-unstated", "login-container-unlisted", "login-container-server-level", "login-container-field-role", "request-member-duplicate", "request-template-unaddressed", "dialect-requests-twice", "dialect-request-count", "row-actions-unwritten", "row-action-function-unused", "console-route-method-undeclared", "console-route-duplicate", "console-route-params-mismatch", "console-key-duplicate", "console-query-words", "tokenizer-with-console", "tokenizer-pattern-outside-subset", "tokenizer-pattern-matches-empty", "tokenizer-pattern-too-large", "tokenizer-state-duplicate", "tokenizer-state-undeclared", "tokenizer-state-shape", "tokenizer-transition-twice", "tokenizer-word-list-duplicate", "tokenizer-word-list-undeclared", "tokenizer-word-twice", "completion-without-tokenizer", "completion-kind-undeclared", "completion-reader-count", "completion-arguments-reader", "completion-list-duplicate", "completion-list-undeclared", "completion-state-undeclared", "completion-state-shape", "completion-join-shape", "completion-escape-twice", "completion-command-duplicate", "completion-flag-value-shape", "completion-too-large", "address-list-undeclared", "address-list-segments", "execute-sessions-honours-mismatch", "caution-id-duplicate", "caution-value-duplicate", "caution-slot-undeclared", "caution-value-unslotted", "caution-sentence-one-unread", "caution-sentence-one-unslotted", "migration-decline-fill-unknown", "migration-ddl-without-sql-writing", "column-removal-kind-undeclared", "create-table-key-type-unlisted", "icon-stroke-unfilled", "sample-without-local-file", "discovery-without-default-port", "discovery-image-duplicate", "discovery-env-match-undeclared", "discovery-env-match-duplicate", "discovery-label-duplicate", "discovery-variant-unmatched", "discovery-tls-mode-unlisted", "resource-discovery-without-default-port", "resource-kind-slug-duplicate", "resource-kind-resource-duplicate", "resource-kind-label-duplicate", "resource-field-id-duplicate", "resource-field-id-slot", "resource-field-reference-unknown", "resource-field-absent-misplaced", "resource-template-slot-unknown", "resource-secret-key-repeated", "resource-supplied-key-unkept", "resource-supplied-secret-untyped", "resource-default-user-beside-fields", "resource-refusal-id-duplicate", "resource-refusal-slot-unknown", "resource-pointer-outside-spec"];
export type SchemaRefusalRule = (typeof SCHEMA_REFUSAL_RULES)[number];
/** A manifest the schema, or a rule it cannot state, refuses: the rule, where, and for a key its name. */
export interface SchemaRefusal {
  readonly code: "PROVIDER_SCHEMA_INVALID";
  readonly rule: SchemaRefusalRule;
  /** A JSON Pointer into the value validated; the empty string is its top level. */
  readonly pointer: string;
  /** The key, for an unknown or a missing one. */
  readonly key?: string;
}
/** A manifest built against a contract this schema does not serve, named by the contract it declares. */
export interface ContractRefusal {
  readonly code: "PROVIDER_CONTRACT_UNSUPPORTED";
  readonly contract: string;
}
export type ManifestRefusal = SchemaRefusal | ContractRefusal;
export type ManifestVerdict = {
  readonly admitted: true;
  readonly manifest: ProviderManifest;
} | {
  readonly admitted: false;
  readonly refusals: readonly ManifestRefusal[];
};
export type EngineVerdict = {
  readonly admitted: true;
  readonly engine: EngineDeclaration;
} | {
  readonly admitted: false;
  readonly refusals: readonly SchemaRefusal[];
};
export interface ManifestValidator {
  /** The contract this schema serves, `MAJOR.MINOR`. */
  readonly contract: string;
  /** Reads a whole manifest. */
  readonly validate: (value: unknown) => ManifestVerdict;
  /** Reads one engine declaration, `#/$defs/engineDeclaration`, with the rules of its own connection. */
  readonly validateEngine: (value: unknown) => EngineVerdict;
}
/** Thrown when the schema bytes given are not the schema this SDK was built with. */
export declare class ManifestSchemaDigestError extends Error {
  readonly expected: string;
  readonly actual: string;
  constructor(expected: string, actual: string);
}
/**
 * The values Studio fills into each text of a statement language's agent part, by the text's group and name under
 * `statementLanguageData.agent.text`: rows, the most rows a read answers; seconds, the most seconds a read runs; noun,
 * what the inventory calls one of its objects; allowed, the most rows a refused read may ask for. A text names only its
 * own values in a fill, which `agentTextRefusals` holds; core fills each text from this table. `dataAnalysis` is an
 * optional group, read only where a text states it. The table is frozen whole, each text's list of fills included.
 */
export declare const AGENT_TEXT_FILLS: Readonly<{
  readonly copy: Readonly<{
    subject: readonly [];
    noun: readonly [];
    writes: readonly [];
    reached: readonly [];
    defect: readonly [];
  }>;
  readonly investigation: Readonly<{
    classifierDescription: readonly [];
    objective: readonly [];
    toolDescription: readonly [];
    toolRule: readonly [];
  }>;
  readonly dataAnalysis: Readonly<{
    classifierDescription: readonly [];
    objective: readonly [];
    toolRule: readonly [];
  }>;
  readonly posture: Readonly<{
    qualifier: readonly ["rows", "seconds"];
    title: readonly ["rows", "seconds"];
    body: readonly ["rows", "seconds"];
    handover: readonly ["rows", "seconds"];
  }>;
  readonly grounding: Readonly<{
    omissionAdvice: readonly [];
    ungrounded: readonly ["noun"];
  }>;
  readonly advice: Readonly<{
    rowCap: readonly ["allowed"];
    shape: readonly [];
  }>;
}>;
/**
 * The values Studio fills into each text of a statement language's MCP statement tool, by the text's name under
 * `statementLanguageData.agent.mcp.text`: engines, the served engines' names; limits, the result limits every statement
 * tool shares; shown, the number of rows a cut result returned. A text names only its own values in a fill, which
 * `agentTextRefusals` holds as it holds `AGENT_TEXT_FILLS`; core fills each text from this table. A table of its own,
 * since the tool may be null where every group of `AGENT_TEXT_FILLS` is required. `readPastByCount` and `readPastByCut`
 * are not texts but a text for each count, and for each cut and count, held by their own table,
 * `AGENT_MCP_READ_PAST_FILLS`. Frozen whole, each list included.
 */
export declare const AGENT_MCP_TEXT_FILLS: Readonly<{
  readonly title: readonly [];
  readonly description: readonly ["engines", "limits"];
  readonly fewerFields: readonly [];
  readonly readPast: readonly ["shown"];
  readonly rowOverCap: readonly [];
}>;
/**
 * The values Studio fills into each text of a declared way past a cut result,
 * `statementLanguageData.agent.mcp.text.readPastByCount` and `statementLanguageData.agent.mcp.text.readPastByCut.<cut>`,
 * by the count the text is for: one, the text for one row
 * returned, none; many, the text for any other count, shown, the number of rows returned, which it must fill
 * (`mcp-read-past-fill-missing`). A text names no other value (`mcp-read-past-fill-unknown`); core fills each text
 * from this table. Frozen whole, each list included.
 */
export declare const AGENT_MCP_READ_PAST_FILLS: Readonly<{
  readonly one: readonly [];
  readonly many: readonly ["shown"];
}>;
/**
 * The most UTF-16 code units a declared MCP statement tool's description may take up to the notice Studio closes it
 * with, each fill counted at the longest value Studio fills it with: `engines` at an engine's display name bound, the
 * schema's `displayName` maxLength, since a declared language is served on the one engine its row grants it; `limits` at
 * the longest result limits clause Studio fills. Studio's census, tests/unit/mcp/descriptions.test.ts, holds this bound,
 * the notice and the space before it inside the 2,048 characters it keeps every statement tool's description to.
 * Frozen whole.
 */
export declare const AGENT_MCP_DESCRIPTION_BOUND: Readonly<{
  maxLength: 1800;
  fillLengths: Readonly<{
    engines: 64;
    limits: 160;
  }>;
}>;
/**
 * Every tool Studio's agent mode may offer a run, in any workflow and any statement language: the names a rule text is
 * read against (`agentToolsNamedIn`). It holds tools no declared language is offered, so a rule naming one is refused,
 * never read as plain text. Studio's census, tests/unit/lib/agent/tool-offer-census.test.ts, holds it equal to the
 * tools Studio's agent defines. Frozen.
 */
export declare const AGENT_TOOL_NAMES: readonly ["inspect_schema", "run_read_query", "inspect_plan", "profile_table", "compare_plans", "recommend_change", "inspect_operations", "present_answer", "compose_report"];
/** A tool of Studio's agent mode, by name. */
type AgentToolVocabularyName = (typeof AGENT_TOOL_NAMES)[number];
/**
 * The tools Studio's own agent defines, in every workflow and every statement language: names no curated reading's tool
 * may take (`agent-reading-tool-studio`), since a reading's tool is defined beside them in its workflow; nor may it take
 * a name reserved for one (`AGENT_RESERVED_TOOL_NAMES`). Studio's census,
 * tests/unit/lib/agent/tool-offer-census.test.ts, holds it equal to the tools Studio's agent defines less the ones a
 * language pack defines. Frozen.
 */
export declare const AGENT_STUDIO_TOOL_NAMES: readonly ["inspect_schema", "run_read_query", "inspect_plan", "profile_table", "compare_plans", "recommend_change", "inspect_operations", "present_answer", "compose_report"];
/** Names Studio's agent may define and no package may take. A name here is no claim that Studio defines it yet. */
export declare const AGENT_RESERVED_TOOL_NAMES: readonly ["search_schema", "describe_tables", "read_result"];
/**
 * The kinds of the events Studio's own run ledger stores, the names no curated reading's event may take
 * (`agent-reading-event-studio`), since a stored event is told apart by its kind alone. Among them is
 * `declared-evidence`, the kind Studio stores a curated reading's event under, its spelling beside it, so no reading
 * spells its event as that tag. Studio's census,
 * tests/unit/lib/agent/tool-offer-census.test.ts, holds it equal to the kinds Studio's agent defines less the ones a
 * language pack defines. Frozen.
 */
export declare const AGENT_STUDIO_EVENT_KINDS: readonly ["run-started", "run-paused", "run-resumed", "driver-resolved", "context-captured", "context-reused", "context-unavailable", "statement-drafted", "tool-invoked", "tool-completed", "tool-refused", "report-composed", "table-profiled", "plan-comparison", "recommendation", "call-held", "call-declined", "model-stopped-saying", "guidance-issued", "closing-statement", "plan-statement-drafted", "answer-composed", "declared-evidence", "run-finished"];
/**
 * The codes Studio's own readings are refused with, the codes no curated reading's refusal may take
 * (`agent-reading-refusal-studio`), since a stored refusal is told apart by its code alone. Studio's census,
 * tests/unit/lib/agent/tool-offer-census.test.ts, holds it equal to the reading refusal codes Studio's agent defines
 * less the ones a language pack defines. Frozen.
 */
export declare const AGENT_STUDIO_READING_REFUSAL_CODES: readonly ["KIND_UNSUPPORTED_BY_PROVIDER", "READING_OVER_BUDGET"];
/**
 * The shortfalls Studio's own goal rules report, the ids no curated reading's shortfall may take
 * (`agent-reading-shortfall-studio`), since a stored verdict names a shortfall by its id alone. Studio's census,
 * tests/unit/lib/agent/tool-offer-census.test.ts, holds it equal to the shortfalls Studio's agent defines less the ones
 * a language pack defines. Frozen.
 */
export declare const AGENT_STUDIO_SHORTFALLS: readonly ["no-report", "empty-evidence", "no-plan", "no-statement", "no-plan-comparison", "no-plan-evidence", "no-plan-cited", "no-table-profile", "no-reading", "no-answer", "answer-uncited", "cancelled"];
/**
 * The change words Studio's own recommendation card records, the words no declared card's change may take
 * (`agent-card-change-studio`): Studio's reference card is read in every workflow that offers recommend_change on
 * Studio's own definition, and a stored recommendation is told apart by its change word. A language pack's own word is
 * not one of them, since a stored word is read within the run's statement language. Studio's census,
 * tests/unit/lib/agent/tool-offer-census.test.ts, holds it equal to the change words Studio's reference card admits.
 * Frozen.
 */
export declare const AGENT_STUDIO_CARD_CHANGES: readonly ["index", "rewrite"];
/**
 * The values Studio fills into each text of a recommendation card, by the text: `requiredLeaves` true where the text
 * takes each required leaf the card states, by its path, and `leafGroups` true where it also takes each group whose
 * fields are all leaves, written by Studio's one rule (the schema's `agentCardTimeline`). toolDescription,
 * `tool.description`, what the model is told of recommend_change; recorded and priorProgress, `text.recorded` and
 * `text.priorProgress`, what it is told once a card is recorded and when a run resumes; headline and caveat, the lines
 * of `timeline`; quoted, `timeline.quoted`, the change as the person reads it. An optional leaf, which a card may leave
 * unwritten, and a group holding a group fill no text. A text names only its own values in a fill, which
 * `recommendationCardRefusals` holds; core fills each text from this table. Frozen whole, each row included.
 */
export declare const AGENT_CARD_TEXT_FILLS: Readonly<{
  readonly toolDescription: Readonly<{
    requiredLeaves: false;
    leafGroups: false;
  }>;
  readonly recorded: Readonly<{
    requiredLeaves: true;
    leafGroups: false;
  }>;
  readonly priorProgress: Readonly<{
    requiredLeaves: true;
    leafGroups: false;
  }>;
  readonly headline: Readonly<{
    requiredLeaves: false;
    leafGroups: false;
  }>;
  readonly caveat: Readonly<{
    requiredLeaves: false;
    leafGroups: false;
  }>;
  readonly quoted: Readonly<{
    requiredLeaves: true;
    leafGroups: true;
  }>;
}>;
/**
 * The values Studio fills into each text of a curated reading that takes one, by the text: `fields` true where the
 * text takes the value of each input field the reading states, by the field's name, and `values` the other values it
 * takes. label, `text.label`, what the timeline calls one reading; overCeiling, `text.overCeiling`, the advice past the
 * row ceiling, filled with ceiling, the reading's ceiling; overBudget, `text.overBudget`, the advice past the run's
 * byte budget, filled with allowed, the bytes the run may carry; evidenceTimeline, the headline and the detail of
 * `evidence.timeline`, filled with rows, the rows the reading answered; evidencePriorProgress,
 * `evidence.priorProgress`, filled with artifact, the reading's artifact id; refusalTimeline and refusalPriorProgress,
 * the same texts of a refusal's `event`, which holds no artifact. Every other text of a reading takes no fill. A text
 * names only its own values in a fill, which `curatedReadingRefusals` holds; core fills each text from this table.
 * Frozen whole, each list included.
 */
export declare const AGENT_READING_TEXT_FILLS: Readonly<{
  readonly label: Readonly<{
    fields: true;
    values: readonly [];
  }>;
  readonly overCeiling: Readonly<{
    fields: false;
    values: readonly ["ceiling"];
  }>;
  readonly overBudget: Readonly<{
    fields: false;
    values: readonly ["allowed"];
  }>;
  readonly evidenceTimeline: Readonly<{
    fields: true;
    values: readonly ["rows"];
  }>;
  readonly evidencePriorProgress: Readonly<{
    fields: true;
    values: readonly ["artifact"];
  }>;
  readonly refusalTimeline: Readonly<{
    fields: true;
    values: readonly [];
  }>;
  readonly refusalPriorProgress: Readonly<{
    fields: true;
    values: readonly [];
  }>;
}>;
/**
 * The tools Studio's agent mode offers each workflow of an engine's declared statement language, by workflow. A
 * declared language's text states two rules: the investigation's, `agent.text.investigation.toolRule`, which with the
 * investigation's tool description and the omission advice names only the investigation's tools, and, where the text
 * states the data analysis group, that workflow's, `agent.text.dataAnalysis.toolRule`, which names only the data
 * analysis tools and names present_answer; the ungrounded planning sentences, read in a plan, which is offered none,
 * name no tool (`agentToolTextRefusals`). The operations rule is Studio's own, and the data analysis workflow is offered
 * only to a language whose text states its group. Studio's census, tests/unit/lib/agent/tool-offer-census.test.ts,
 * holds each list equal to the tools Studio offers that workflow. Frozen whole, each list included.
 */
export declare const AGENT_WORKFLOW_TOOLS: Readonly<{
  readonly investigation: readonly ["run_read_query", "compose_report"];
  readonly operations: readonly ["inspect_operations", "recommend_change", "compose_report"];
  readonly "data-analysis": readonly ["run_read_query", "present_answer", "compose_report"];
}>;
/**
 * The tools of `AGENT_TOOL_NAMES` that `text`, a rule text, names, in the vocabulary's order: each name as a whole word,
 * except one written as an absence, the whole word "no" in any letter case before it ("there is no inspect_schema",
 * "No inspect_schema" at a sentence start), which says what a run does not hold. A tool name is lower-case letters and
 * underscores, so it is written into the expression as it stands and matched as written.
 */
export declare function agentToolsNamedIn(text: string): AgentToolVocabularyName[];
/**
 * The tools Studio offers a curated reading's workflow besides the reading's own tool, and besides `CARD_TOOL` in the
 * workflow of the reading the language's recommendation card names: the workflow's run_read_query is the language's
 * declared statement read, and its report is Studio's compose_report.
 */
export declare const AGENT_READING_WORKFLOW_TOOLS: readonly ["run_read_query", "compose_report"];
/**
 * A validator for the schema in `schemaBytes`, which must be the schema this SDK was built with.
 *
 * @throws {ManifestSchemaDigestError} When the bytes' SHA-256 is not `MANIFEST_SCHEMA_SHA256`, before they are parsed.
 */
export declare function compileManifestValidator(schemaBytes: Uint8Array): ManifestValidator;
/**
 * A refusal in one sentence for people, naming where it is and, for a key, which, quoted as a JSON string so the
 * sentence stays one line; never a value of the manifest.
 */
export declare function refusalSentence(refusal: ManifestRefusal): string;
export {};