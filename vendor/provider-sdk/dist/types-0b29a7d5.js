// src/calls/types.ts
/** The provider contract this SDK's calls serve, the one the manifest schema names. */
const PROVIDER_CONTRACT = "0.1";
/**
* The optional console facets, the keys of `$defs/consoleCalls` other than `execute`, in schema order. Each is the path
* to its function under the implementation's `console`, and the manifest's `calls.console` declares each as offered or
* not.
*/
const CONSOLE_FACETS = Object.freeze([
	"cancel",
	"endScope",
	"transaction"
]);
/**
* The actions a `console.transaction` request names: open a transaction on the session, commit it, roll it back, or
* read the session state, which changes nothing.
*/
const TRANSACTION_ACTIONS = Object.freeze([
	"begin",
	"commit",
	"rollback",
	"state"
]);
/**
* The optional object facets, the keys of `$defs/objectsCalls`, in schema order. Each is the path to its function under
* the implementation's `objects`, and the manifest's `calls.objects` declares each as offered or not; `keyScan`,
* `edit`, `content` and `upload`, added to the schema later, may be left out, which reads as not offered.
*/
const OBJECTS_FACETS = Object.freeze([
	"tree",
	"source",
	"keyScan",
	"edit",
	"content",
	"upload"
]);
/**
* The actions an `objects.edit` request names: plan an edit of one part from the reader's text, read the text the part
* holds now, and apply a plan Studio sealed.
*/
const EDIT_ACTIONS = Object.freeze([
	"plan",
	"current",
	"apply"
]);
/**
* The actions an `objects.content` request names: state the size and the revision of one object's stored bytes, and
* read one range of that revision.
*/
const CONTENT_ACTIONS = Object.freeze(["stat", "read"]);
/**
* The actions an `objects.upload` request names: look at what a file would replace; put a file whole; and, for a file
* one part cannot hold, begin an upload in parts, put one part, finish the object from its parts, and abort the upload.
*/
const UPLOAD_ACTIONS = Object.freeze([
	"look",
	"whole",
	"begin",
	"part",
	"finish",
	"abort"
]);
/**
* The actions an `objects.tree` request names: list the containers under a parent, count each kind's objects in one
* container, list one kind's objects in one container, describe one object, and describe every object of one kind in
* one container in one read.
*/
const TREE_ACTIONS = Object.freeze([
	"containers",
	"count",
	"list",
	"describe",
	"describeMany"
]);
/**
* The maintenance facets, the keys of `$defs/maintenanceCalls`, in schema order. Each is the path to its function under
* the implementation's `maintenance`, and the manifest's `calls.maintenance` declares each as offered or not.
*/
const MAINTENANCE_FACETS = Object.freeze(["run", "preview"]);
/** The maintenance operations, `$defs/maintenanceOperation`, in schema order: the vocabulary an engine's list names. */
const MAINTENANCE_OPERATIONS = Object.freeze([
	"vacuum",
	"analyze",
	"reindex",
	"kill",
	"optimize",
	"check",
	"compact",
	"defragment",
	"disarm",
	"load",
	"release"
]);
/**
* The monitoring facets, the keys of `$defs/monitoringCalls`, in schema order. Each is the path to its function under
* the implementation's `monitoring`, and the manifest's `calls.monitoring` declares each as offered or not.
*/
const MONITORING_FACETS = Object.freeze(["panel", "poolStats"]);
/**
* The Test Connection facets, the keys of `$defs/testConnectionCalls`, in schema order. Each is the path to its function
* under the implementation's `testConnection`, and the manifest's `calls.testConnection` declares each as offered or
* not; the segment, added to the schema later, may be left out, which reads as no facet offered.
*/
const TEST_CONNECTION_FACETS = Object.freeze(["check"]);
/**
* The agent facets, the keys of `$defs/agentCalls`, in schema order. Each is the path to its function under the
* implementation's `agent`, and the manifest's `calls.agent` declares each as offered or not; the segment, added to
* the schema later, may be left out, which reads as no facet offered.
*/
const AGENT_FACETS = Object.freeze(["reading"]);
/**
* The call that serves each agent reading, `$defs/agentReading`, in schema order: the monitoring panel of
* `$defs/monitoringPanels` whose `monitoring.panel` call reads it, or null for `health`, which the mandatory health
* call serves. An engine's reading is admitted where that call is offered.
*/
const AGENT_READING_PANELS = Object.freeze({
	sessions: "activeSessions",
	"slow-queries": "slowQueries",
	"table-stats": "tables",
	"index-stats": "indexes",
	storage: "storage",
	health: null
});
/** The optional request fields of console execute, `$defs/executeRequestField`, in schema order. */
const EXECUTE_REQUEST_FIELDS = Object.freeze([
	"params",
	"offset",
	"readOnly",
	"plan"
]);
/**
* The modes of a read-only execute: `execute` runs the statement and answers its rows, and
* `estimate-plan` answers the engine's estimated plan for it, never running it, or refuses. A request without a mode
* executes the statement.
*/
const READ_ONLY_MODES = Object.freeze(["execute", "estimate-plan"]);
/** The most read roots Studio hands an open (`OpenContext.agentReadRoots`): a longer list is refused before the open. */
const READ_ROOTS_MAX = 64;
/**
* The most UTF-16 code units one read root Studio hands an open may hold, as `String.length` counts them: a longer root
* is refused before the open.
*/
const READ_ROOT_MAX_CHARACTERS = 1024;

export { AGENT_FACETS, AGENT_READING_PANELS, CONSOLE_FACETS, CONTENT_ACTIONS, EDIT_ACTIONS, EXECUTE_REQUEST_FIELDS, MAINTENANCE_FACETS, MAINTENANCE_OPERATIONS, MONITORING_FACETS, OBJECTS_FACETS, PROVIDER_CONTRACT, READ_ONLY_MODES, READ_ROOTS_MAX, READ_ROOT_MAX_CHARACTERS, TEST_CONNECTION_FACETS, TRANSACTION_ACTIONS, TREE_ACTIONS, UPLOAD_ACTIONS };