import { absentReading } from "./absent-readings.js";

// src/manifest/compose.ts
/**
* The compositions of a manifest segment that the SDK's own readers and Studio both read, so a package's process and
* Studio read one statement under one reading.
*
* An engine's declared object model is composed once here (`composeObjectModel`), with each fact the declaration may
* leave out read at its none from the table of absent readings (`absentReading`): its row actions, none where no row
* offers an action; whether a bare table name needs a container, false where a bare name resolves; the kinds whose
* names it masks for machine readers, none where it masks none; for each kind, its source language, null where the kind
* has no source, whether it has columns, accepts source edits, has content, reads older versions of it, accepts row
* writes or counts by listing, false where it states none of them, the files it takes, null where it takes none, its child kinds, none where none nests, the kind it
* hangs off, null where it hangs off its container, and its group, null where the kind's folder is drawn in its
* container; and, for its agent walk, the containers it reads besides the default, none where it names none, and its
* reading where no default is marked, null where it reads nothing more. A composed kind also says whether it has source
* (`hasSource`), which is whether it states a source language, the one statement of that fact. An opened session holds
* the composed model, so the session's request checks (`checkTreeRequest`, `checkSourceRequest`, `checkEditRequest`,
* `checkContentRequest`, `checkUploadRequest` in ../calls/session.ts) read no authored kind, in Studio's host core and in the SDK's testing
* kit alike; Studio's capabilities of a record and the agent's view of an engine read it too. The client catalog keeps
* the model as the declaration states it.
*
* An engine's maintenance is composed here too (`composeMaintenance`): its maintenance list and its specs, none where
* the facets leave them out, and for each spec its placements, false where it does not place the operation there, and
* its title and description, null where it states none. A session's maintenance is the composed one, so the session's
* maintenance checks (`checkMaintenanceRunRequest`, `checkMaintenancePreviewRequest`, `sessionMaintenance`) and Studio's
* reading of it read no authored spec.
*
* A package's calls are composed here too (`composeCalls`): the request fields its console execute honours, none where
* execute leaves them out. A session's calls are the composed ones, so the session's request checks
* (`checkExecuteRequest`, `checkRefinement`, `sessionCalls`) and Studio's offers read no authored execute.
*
* An engine's statement language data is composed here too (`composeStatementLanguageData`): none, null, where the
* engine leaves it out, as an engine that speaks SQL or no statement language does, and otherwise the data with each
* member it may leave out at its none: whether its reader decides alone and whether the safety analysis may read its
* statements, false where it states neither; its agent part's MCP statement tool, null where it states none, and that
* tool's least timeout, null where the shared least holds, and whether its answers carry warnings and whether it
* withholds a connection's database setting, false where it states neither; its agent-mode posture's plan posture, null
* where the shared one holds; each curated reading's refusals, none where it answers none; and, under the common checks
* and each read's checks of an object request form, each integer rule's default, null where a read takes none, and
* each name rule's refused texts, none where a refused group names no text a name holds anywhere. Studio's server catalog and its client
* catalog's projection, and the SDK's testing kit, read the composed data, so no reader tests an authored member against
* null. A grant's language digest is taken over the authored declaration instead (./digests.ts), never over a composed
* one.
*
* An engine's grant is composed here too (`composeEngineGrant`): every member of its grants written in the grant
* register's row order, each member a grant may leave out at its none where it leaves it out, the value under which
* the row grants nothing for it: whether the engine keeps one handle per file, may be exposed to MCP clients, may have
* a statement run by one, may have its catalog read admitted as a command, has agent statements executed, has its
* vocabulary decide alone or is handed a metadata endpoint, false where it states none of these; its exempt masking
* column, seed agent credential, statement language, one-session reason and language digest, null where it states
* none, a language digest left out reviewing no statement language data; and its host path fields, agent readings,
* exempt forms and field classes, none where it states none; and its review notes as stated, none where it states
* none. Studio builds a first-party package's register row from the composed grant
* (src/lib/provider-host/manifest-grants.ts), so the register reads every member of the row and reads no authored
* grant.
*
* The object model of a connection that reaches the whole server is composed here too (`composeServerLevelModel`): the
* engine's composed model with its server level put above its container levels as the level `catalog`
* (`SERVER_LEVEL_CONTAINER_ID`), which the validator refuses a server-level engine's own model to state
* (`server-level-catalog-declared`). The host decides per connection whether a connection reaches the whole server, so
* the level is put on here and never by `composeObjectModel`.
*
* The form of a seed agent credential is read here too (`seedAgentCredentialForm`): the form the engine's agent
* credential form claim names, null for a claim of none, which takes no agent credential. A manifest states the seed
* credential's superseding fields only, so Studio's claim requests and the validator read its form from this one map.
*
* It imports the generated types and the leaf table of absent readings only, so it is published as its own leaf
* subpath, `@libredb/provider-sdk/compose`: a provider package composes its own manifest's model through it, and reads
* the same composed kinds a session holds, without the validator in its bundle.
*/
/** `kind`, an object kind an engine declares, with each member it may leave out composed at its none. Frozen. */
function composeObjectKind(declared) {
	const { servedWhereOpenNames: _served, ...kind } = declared;
	const sourceLanguage = kind.sourceLanguage ?? absentReading("engines[].objects.objectKinds[].sourceLanguage");
	return Object.freeze({
		...kind,
		hasSource: sourceLanguage !== null,
		sourceLanguage,
		hasColumns: kind.hasColumns ?? absentReading("engines[].objects.objectKinds[].hasColumns"),
		acceptsSourceEdits: kind.acceptsSourceEdits ?? absentReading("engines[].objects.objectKinds[].acceptsSourceEdits"),
		hasContent: kind.hasContent ?? absentReading("engines[].objects.objectKinds[].hasContent"),
		hasContentVersions: kind.hasContentVersions ?? absentReading("engines[].objects.objectKinds[].hasContentVersions"),
		takesUpload: kind.takesUpload ?? absentReading("engines[].objects.objectKinds[].takesUpload"),
		childKinds: kind.childKinds ?? absentReading("engines[].objects.objectKinds[].childKinds"),
		attachedTo: kind.attachedTo ?? absentReading("engines[].objects.objectKinds[].attachedTo"),
		acceptsRowWrites: kind.acceptsRowWrites ?? absentReading("engines[].objects.objectKinds[].acceptsRowWrites"),
		countIsListing: kind.countIsListing ?? absentReading("engines[].objects.objectKinds[].countIsListing"),
		group: kind.group ?? absentReading("engines[].objects.objectKinds[].group")
	});
}
/** Whether `kind` is served only by a session whose open names it, read at its absent reading where it says nothing. */
function openNamed(kind) {
	return kind.servedWhereOpenNames ?? absentReading("engines[].objects.objectKinds[].servedWhereOpenNames");
}
/**
* `model`, an object model an engine declares, with each fact it may leave out composed at its none, and its kinds
* split into the ones every session serves (`objectKinds`) and the ones only a session whose open names them serves
* (`openNamedKinds`). Frozen.
*/
function composeObjectModel(model) {
	const { objectKinds, rowActions, tablesNeedContainer, agentWalkScope, maskedNameKinds, ...stated } = model;
	return Object.freeze({
		...stated,
		objectKinds: Object.freeze(objectKinds.filter((kind) => !openNamed(kind)).map(composeObjectKind)),
		openNamedKinds: Object.freeze(objectKinds.filter(openNamed).map(composeObjectKind)),
		rowActions: Object.freeze((rowActions ?? absentReading("engines[].objects.rowActions")).map((action) => Object.freeze({
			...action,
			activates: action.activates ?? absentReading("engines[].objects.rowActions[].activates")
		}))),
		tablesNeedContainer: tablesNeedContainer ?? absentReading("engines[].objects.tablesNeedContainer"),
		agentWalkScope: agentWalkScope === null ? null : Object.freeze({
			mode: agentWalkScope.mode,
			alsoWalk: agentWalkScope.alsoWalk ?? absentReading("engines[].objects.agentWalkScope.alsoWalk"),
			whenNoDefault: agentWalkScope.whenNoDefault ?? absentReading("engines[].objects.agentWalkScope.whenNoDefault")
		}),
		maskedNameKinds: maskedNameKinds ?? absentReading("engines[].objects.maskedNameKinds")
	});
}
/** The id of the level a server-level connection's model states above the engine's own levels: the server's databases. */
const SERVER_LEVEL_CONTAINER_ID = "catalog";
/**
* `model`, an engine's composed object model, with the server level `level` put above its container levels, its id
* `SERVER_LEVEL_CONTAINER_ID` and its words the level's, every other member by reference: the model a connection that
* reaches the whole server answers. Frozen.
*
* @throws {Error} Naming `server-level-catalog-declared`, where `model` states a level of that id already, which the
* validator refuses for an engine that states a server level.
*/
function composeServerLevelModel(model, level) {
	if (model.containerLevels.some(({ id }) => id === "catalog")) throw new Error(`The object model already states a ${SERVER_LEVEL_CONTAINER_ID} level, so the server level cannot be put above it (server-level-catalog-declared).`);
	const server = Object.freeze({
		id: SERVER_LEVEL_CONTAINER_ID,
		label: level.label,
		labelPlural: level.labelPlural
	});
	return Object.freeze({
		...model,
		containerLevels: Object.freeze([server, ...model.containerLevels])
	});
}
/**
* `spec`, a maintenance spec an engine declares, with each member it may leave out composed at its none, every member
* in the schema's order. Frozen.
*/
function composeMaintenanceSpec(spec) {
	return Object.freeze({
		operation: spec.operation,
		label: spec.label,
		perEntity: spec.perEntity ?? absentReading("engines[].facets.maintenanceSpecs[].perEntity"),
		global: spec.global ?? absentReading("engines[].facets.maintenanceSpecs[].global"),
		title: spec.title ?? absentReading("engines[].facets.maintenanceSpecs[].title"),
		description: spec.description ?? absentReading("engines[].facets.maintenanceSpecs[].description"),
		confirmation: spec.confirmation,
		preview: spec.preview,
		kinds: spec.kinds
	});
}
/** The maintenance `facets`, an engine's declared facets, offers, with each member it may leave out composed. Frozen. */
function composeMaintenance(facets) {
	const specs = facets.maintenanceSpecs ?? absentReading("engines[].facets.maintenanceSpecs");
	return Object.freeze({
		maintenance: Object.freeze([...facets.maintenance ?? absentReading("engines[].facets.maintenance")]),
		maintenanceSpecs: Object.freeze(specs.map((spec) => composeMaintenanceSpec(spec)))
	});
}
/**
* `calls`, a package's declared calls, with each member they may leave out composed at its none: the request fields its
* console execute honours, none where execute leaves them out. Its console and execute are new frozen objects, every
* member in the schema's order; every other segment is the declared one.
*/
function composeCalls(calls) {
	const { execute } = calls.console;
	return Object.freeze({
		...calls,
		console: Object.freeze({
			...calls.console,
			execute: Object.freeze({
				honours: Object.freeze([...execute.honours ?? absentReading("calls.console.execute.honours")]),
				...execute.sessions === void 0 ? {} : { sessions: execute.sessions }
			})
		})
	});
}
/**
* `checks`, key checks of a request form, each with its rule composed: an integer rule with its default, `none` where
* it states none; a name rule with each refused group's texts, `noTexts` where it states none; and an enumeration as
* stated, never given a default. Frozen.
*/
function composeChecks(checks, none, noTexts) {
	const composeRule = (rule) => {
		if (rule.kind === "integer") return Object.freeze({
			...rule,
			default: rule.default ?? none
		});
		if (rule.kind === "name") {
			const refused = rule.refused.map((group) => Object.freeze({
				...group,
				contains: group.contains ?? noTexts
			}));
			return Object.freeze({
				...rule,
				refused: Object.freeze(refused)
			});
		}
		return rule;
	};
	return Object.freeze(checks.map((check) => Object.freeze({
		...check,
		rule: composeRule(check.rule)
	})));
}
/**
* `form`, a declared request form, composed: an object form's common checks and each read's checks, each integer
* rule's default and each name rule's refused texts at the absent reading of its list (`composeChecks`); a text form
* as stated.
*/
function composeRequestForm(form) {
	if (form.kind !== "json-object") return form;
	const readDefault = absentReading("engines[].statementLanguageData.agent.request.reads[].checks[].rule.default");
	const readTexts = absentReading("engines[].statementLanguageData.agent.request.reads[].checks[].rule.refused[].contains");
	return Object.freeze({
		...form,
		common: composeChecks(form.common, absentReading("engines[].statementLanguageData.agent.request.common[].rule.default"), absentReading("engines[].statementLanguageData.agent.request.common[].rule.refused[].contains")),
		reads: Object.freeze(form.reads.map((read) => Object.freeze({
			...read,
			checks: composeChecks(read.checks, readDefault, readTexts)
		})))
	});
}
/** `mcp`, a declared MCP statement tool, with its least timeout and its two claims composed. */
function composeMcpTool(mcp) {
	return Object.freeze({
		...mcp,
		leastTimeout: mcp.leastTimeout ?? absentReading("engines[].statementLanguageData.agent.mcp.leastTimeout"),
		answersWarnings: mcp.answersWarnings ?? absentReading("engines[].statementLanguageData.agent.mcp.answersWarnings"),
		withholdsDatabase: mcp.withholdsDatabase ?? absentReading("engines[].statementLanguageData.agent.mcp.withholdsDatabase")
	});
}
/** `text`, a declared agent text, with its posture's plan composed: null where it states none. */
function composeText(text) {
	const { posture } = text;
	return Object.freeze({
		...text,
		posture: Object.freeze({
			...posture,
			plan: posture.plan ?? absentReading("engines[].statementLanguageData.agent.text.posture.plan")
		})
	});
}
/** `reading`, a curated reading, with its refusals composed: none where it leaves them out. */
function composeReading(reading) {
	return Object.freeze({
		...reading,
		refusals: reading.refusals ?? absentReading("engines[].statementLanguageData.agent.readings[].refusals")
	});
}
/**
* `agent`, a declared agent part, composed: its request form, its text, its MCP tool, null where it states none, and
* its readings.
*/
function composeAgent(agent) {
	const { request, text, mcp, readings, ...stated } = agent;
	return Object.freeze({
		...stated,
		request: composeRequestForm(request),
		text: composeText(text),
		mcp: mcp === void 0 ? absentReading("engines[].statementLanguageData.agent.mcp") : composeMcpTool(mcp),
		...readings === void 0 ? {} : { readings: Object.freeze(readings.map((reading) => composeReading(reading))) }
	});
}
function composeStatementLanguageData(data) {
	if (data === void 0) return absentReading("engines[].statementLanguageData");
	const { confirmation, agent } = data;
	return Object.freeze({
		...data,
		confirmation: Object.freeze({
			...confirmation,
			decidesAlone: confirmation.decidesAlone ?? absentReading("engines[].statementLanguageData.confirmation.decidesAlone"),
			safetyAnalysis: confirmation.safetyAnalysis ?? absentReading("engines[].statementLanguageData.confirmation.safetyAnalysis")
		}),
		agent: agent === null ? null : composeAgent(agent)
	});
}
/**
* `grant`, the grant an engine's manifest states, composed: one object of every grant member in the order of the
* schema's `grantClaims`, which is the grant register's row order, so a member the schema gains and this function
* does not write fails the typecheck here, each member the grant leaves out at its absent reading; and its review
* notes as stated, left out where it states none. Frozen; each stated member's value is the stated one, by reference.
*/
function composeEngineGrant(grant) {
	const { grants, reasons } = grant;
	const composed = Object.freeze({
		writeReach: grants.writeReach,
		readsFileAccessPosture: grants.readsFileAccessPosture,
		deniedFileAccessRefusal: grants.deniedFileAccessRefusal,
		singleWriterFile: grants.singleWriterFile ?? absentReading("engines[].grants.grants.singleWriterFile"),
		readRootsRequired: grants.readRootsRequired,
		agentCredentialForm: grants.agentCredentialForm,
		maskingExemptColumns: grants.maskingExemptColumns ?? absentReading("engines[].grants.grants.maskingExemptColumns"),
		exposable: grants.exposable ?? absentReading("engines[].grants.grants.exposable"),
		statementRead: grants.statementRead ?? absentReading("engines[].grants.grants.statementRead"),
		metadataReadChangesState: grants.metadataReadChangesState,
		agentCredentialRequired: grants.agentCredentialRequired,
		opensLocalFile: grants.opensLocalFile,
		hostPathFields: grants.hostPathFields ?? absentReading("engines[].grants.grants.hostPathFields"),
		serverLevelWithoutDatabase: grants.serverLevelWithoutDatabase,
		sshTunnel: grants.sshTunnel,
		agentCredential: grants.agentCredential ?? absentReading("engines[].grants.grants.agentCredential"),
		statementLanguage: grants.statementLanguage ?? absentReading("engines[].grants.grants.statementLanguage"),
		agentReadings: grants.agentReadings ?? absentReading("engines[].grants.grants.agentReadings"),
		catalogReadCommandShaped: grants.catalogReadCommandShaped ?? absentReading("engines[].grants.grants.catalogReadCommandShaped"),
		servesOneSession: grants.servesOneSession ?? absentReading("engines[].grants.grants.servesOneSession"),
		agentExecution: grants.agentExecution ?? absentReading("engines[].grants.grants.agentExecution"),
		ownWords: grants.ownWords,
		redaction: grants.redaction,
		readsSqlText: grants.readsSqlText,
		confirmExemptForms: grants.confirmExemptForms ?? absentReading("engines[].grants.grants.confirmExemptForms"),
		decidesAlone: grants.decidesAlone ?? absentReading("engines[].grants.grants.decidesAlone"),
		grammarSha256: grants.grammarSha256,
		languageSha256: grants.languageSha256 ?? absentReading("engines[].grants.grants.languageSha256"),
		connectionFieldClasses: grants.connectionFieldClasses ?? absentReading("engines[].grants.grants.connectionFieldClasses"),
		metadataEndpoint: grants.metadataEndpoint ?? absentReading("engines[].grants.grants.metadataEndpoint")
	});
	return Object.freeze(reasons === void 0 ? { grants: composed } : {
		grants: composed,
		reasons
	});
}
/** The seed agent credential form each agent credential form claim takes, but none, which takes no agent credential. */
const SEED_AGENT_CREDENTIAL_FORMS = Object.freeze({
	pair: "pair",
	"dedicated-user": "dedicated-pair",
	token: "secret",
	"service-account-key": "secret"
});
/**
* The form of the seed agent credential an engine whose agent credential form claim is `claim` takes: a user and a
* password (`pair`) for `pair`, a user other than the connection's own and its password (`dedicated-pair`) for
* `dedicated-user`, and a password alone (`secret`) for `token` and `service-account-key`; null for `none`, under which
* every agent acquisition is refused, so the engine's seeds take no agent credential.
*/
function seedAgentCredentialForm(claim) {
	return claim === "none" ? null : SEED_AGENT_CREDENTIAL_FORMS[claim];
}

export { SERVER_LEVEL_CONTAINER_ID, composeCalls, composeEngineGrant, composeMaintenance, composeObjectModel, composeServerLevelModel, composeStatementLanguageData, seedAgentCredentialForm };