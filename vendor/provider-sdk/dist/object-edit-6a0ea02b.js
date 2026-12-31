import { absentReading } from "./manifest/absent-readings.js";
import { compactRecord } from "./records-0d9c8173.js";
import { encodeValue } from "./codec-f4061510.js";
import { PAGE_MAX_BYTES, utf8Length } from "./results-63d0829d.js";
import { AGENT_FACETS, AGENT_READING_PANELS, CONSOLE_FACETS, EXECUTE_REQUEST_FIELDS, MAINTENANCE_FACETS, MAINTENANCE_OPERATIONS, MONITORING_FACETS, OBJECTS_FACETS, PROVIDER_CONTRACT, TEST_CONNECTION_FACETS } from "./types-0b29a7d5.js";
import { MAX_CATALOG_SELECTOR_LENGTH } from "./composed-sql-d79fc56a.js";
import { countCodeStatements, readLeadingKeyword } from "./statement-splitter-b03d2729.js";
import { PACKAGE_MIGRATION_DDL_SLOTS, PACKAGE_SQL_WRITING_SLOTS, SHARED_MIGRATION_DDL_FUNCTIONS, SHARED_SQL_WRITING_FUNCTIONS } from "./sql-writing-f3954964.js";

// src/calls/records.ts
/** `value` as a record of fields, when it is an object that is not an array; otherwise undefined. */
function fieldsOf(value) {
	return typeof value === "object" && value !== null && !Array.isArray(value) ? value : void 0;
}
/** Whether `value` is a plain object: one whose prototype is `Object.prototype` or none. */
function isPlainRecord(value) {
	if (fieldsOf(value) === void 0) return false;
	const prototype = Object.getPrototypeOf(value);
	return prototype === Object.prototype || prototype === null;
}
/** `key` as one reference token of a JSON Pointer. */
function token(key) {
	return key.replaceAll("~", "~0").replaceAll("/", "~1");
}
/** `key` appended to the JSON Pointer `pointer` as one reference token. */
function pointerTo(pointer, key) {
	return `${pointer}/${typeof key === "number" ? key : token(key)}`;
}
/**
* The own property `key` of `target`, read by its descriptor, so a getter is never called and an inherited property is
* never read. A `target` that is not an object has no property.
*/
function readOwn(target, key) {
	if (typeof target !== "object" || target === null) return { kind: "absent" };
	const descriptor = Object.getOwnPropertyDescriptor(target, key);
	if (descriptor === void 0) return { kind: "absent" };
	if (!("value" in descriptor)) return { kind: "accessor" };
	return {
		kind: "data",
		value: descriptor.value
	};
}
/** The value a read found, or undefined when the property is absent or an accessor. */
function valueOf(read) {
	return read.kind === "data" ? read.value : void 0;
}
/** `Uint8Array`'s own name and length, read from a value's internal slots, which no own property and no proxy changes. */
const TYPED_ARRAY = Object.getPrototypeOf(Uint8Array.prototype);
const typedArrayName = Object.getOwnPropertyDescriptor(TYPED_ARRAY, Symbol.toStringTag)?.get;
const typedArrayLength = Object.getOwnPropertyDescriptor(TYPED_ARRAY, "length")?.get;
/** Whether `value` is a `Uint8Array`, a subclass such as a Buffer included, by its internal slots. */
function isBytes(value) {
	return typedArrayName?.call(value) === "Uint8Array";
}
/** How many bytes `value` holds now, by its internal slots, so an own `length` is never read. */
function bytesLength(value) {
	return typedArrayLength?.call(value);
}

// src/calls/object-content.ts
/**
* An object content call's bounds and the reading of its request's own members.
*
* `objects.content` hands over an object's stored bytes in ranges, so memory stays flat on both sides and each range has
* a deadline of its own. A `stat` request asks what a reader is about to take: the size, and the package's own text for
* the revision those bytes are. A `read` request then names that revision, the size `stat` answered for it and one
* range, and the host holds each answer to exactly `min(length, size - offset)` bytes (`contentRangeBytes`).
*
* The size is in the request because the end of the object is the one thing that makes a shorter answer right. A check
* that knew only the length would have to take every short answer on the package's word, and a file cut in the middle
* would read as a whole one. With the size the host already holds, the host decides how long the answer is, and a short
* range is refused by name wherever it is not the object's last. The size is the revision's, whatever the object holds
* now, so a package that can no longer read exactly that revision's bytes answers `{ changed: true }` and no bytes.
*
* Browser-safe: it imports types and the defensive readers only.
*/
/**
* The most bytes one `read` request asks for: 4 MiB. Measured over loopback on 1 GiB, one range after another, 1 MiB
* read 315 MiB/s, this 462 and 16 MiB 729, the process's peak memory 152, 172 and 203 MiB.
*/
const CONTENT_CHUNK_MAX_BYTES = 4194304;
/**
* The most UTF-16 code units each text of a content request and answer holds, as `String.length` counts them; none is
* empty. The characters are not held here, a control character and a lone surrogate included: the host cleans a text
* before it puts it anywhere, such as into a header.
*/
const CONTENT_TEXT_MAX = Object.freeze({
	version: 1024,
	revision: 2048,
	fileName: 1024,
	mediaType: 1024
});
/** Whether `value` is a text of 1 to `max` UTF-16 code units. */
function isContentText(value, max) {
	return typeof value === "string" && value !== "" && value.length <= max;
}
/** Whether `value` is a count of bytes: a non-negative safe integer. */
function isByteCount(value) {
	return typeof value === "number" && Number.isSafeInteger(value) && value >= 0;
}
/** Whether `request` names a version: its own `version` is there, and is no data property of the value `undefined`. */
function namesContentVersion(request) {
	const version = memberOf$1(request, "version");
	return version.kind !== "absent" && !(version.kind === "data" && version.value === void 0);
}
/** The own property `key` of `request`, one whose reading throws read as an accessor, which no member may be. */
function memberOf$1(request, key) {
	try {
		return readOwn(request, key);
	} catch {
		return { kind: "accessor" };
	}
}
/**
* The names of the members of `request`, a content request, that are not what its action takes, in the request type's
* order: an `action` that is neither `stat` nor `read`, with nothing more read; a stat's `version`, where it has one,
* and a read's `revision`, each a text within its `CONTENT_TEXT_MAX`; a read's `size`, a count; its `offset`, a count
* below the size, held to the size only where that is a count, so an empty object has no range to read; and its
* `length`, a whole number from 1 to `CONTENT_CHUNK_MAX_BYTES`. A range may end past the object's end, which cuts its
* answer. Each member is read by its own descriptor, so a getter is never called and nothing throws. The path and the
* kind are held to the object model by `checkContentRequest`.
*/
function contentRequestFaults(request) {
	const action = valueOf(memberOf$1(request, "action"));
	if (action === "stat") {
		const version = valueOf(memberOf$1(request, "version"));
		return !namesContentVersion(request) || isContentText(version, CONTENT_TEXT_MAX.version) ? [] : ["version"];
	}
	if (action !== "read") return ["action"];
	const faults = [];
	if (!isContentText(valueOf(memberOf$1(request, "revision")), CONTENT_TEXT_MAX.revision)) faults.push("revision");
	const size = valueOf(memberOf$1(request, "size"));
	if (!isByteCount(size)) faults.push("size");
	const offset = valueOf(memberOf$1(request, "offset"));
	if (!isByteCount(offset) || isByteCount(size) && offset >= size) faults.push("offset");
	const length = valueOf(memberOf$1(request, "length"));
	if (!isByteCount(length) || length < 1 || length > 4194304) faults.push("length");
	return faults;
}
/**
* How many bytes `request`, a read `contentRequestFaults` finds nothing in, is answered with: its length, cut only by
* the object's end.
*/
function contentRangeBytes(request) {
	return Math.min(request.length, request.size - request.offset);
}

// src/calls/object-upload.ts
/**
* An object upload call's bounds and the reading of its request's own members.
*
* `objects.upload` puts one file under an object's name, whole where it fits one part and otherwise in parts, each in a
* call of its own, so memory stays flat on both sides and a part has a deadline of its own. The package keeps nothing
* between two calls: what it must know again it writes into the text its `begin` answers, which the host hands back with
* every later call.
*
* Every part but the last holds exactly `UPLOAD_PART_BYTES`, so a part's number says where it stands and the file's size
* says how many there are. A part request carries the size for the reason a content read does: the end of the file is
* the one thing that makes a shorter part right, so with it a short part is refused by name wherever it is not the last
* (`uploadPartBytes`). A finish carries both the size and the receipts, so one with a part missing is refused by name.
*
* Browser-safe: it imports types and the defensive readers only.
*/
/** The bytes of every part but the last, and the most one `whole` request carries: 8 MiB. */
const UPLOAD_PART_BYTES = 8388608;
/** The most parts one upload has, so the most receipts its finish carries. */
const UPLOAD_PARTS_MAX = 1e4;
/**
* The most UTF-16 code units each text of an upload request and answer holds, as `String.length` counts them; none is
* empty, and a `sentence`, which is a `replaced`, a `refused` or a notice, is not blank. A sentence is held to a Test
* Connection caution's length, since a dialog shows it. The characters are not held here, a control character and a lone
* surrogate included: the package checks a media type before it sends it, and the host cleans a sentence before it shows
* it.
*/
const UPLOAD_TEXT_MAX = Object.freeze({
	revision: 2048,
	mediaType: 1024,
	upload: 2048,
	receipt: 256,
	sentence: 4096
});
/** The most notices an upload that is done answers: the bound of a Test Connection check's cautions. */
const UPLOAD_NOTICES_MAX = 16;
/** Whether `value` is a text of 1 to `max` UTF-16 code units. */
function isUploadText(value, max) {
	return typeof value === "string" && value !== "" && value.length <= max;
}
/** The own property `key` of `target`, one whose reading throws read as an accessor, which no member may be. */
function memberOf(target, key) {
	try {
		return readOwn(target, key);
	} catch {
		return { kind: "accessor" };
	}
}
/** The actions of an upload in parts, sent only for a kind whose largest file one part cannot hold. */
const PART_ACTIONS = Object.freeze([
	"begin",
	"part",
	"finish",
	"abort"
]);
/** Whether `request` is one of an upload in parts of a kind whose files, of at most `maxBytes`, all fit one part. */
function uploadNeedsNoParts(request, maxBytes) {
	return maxBytes <= 8388608 && PART_ACTIONS.includes(valueOf(memberOf(request, "action")));
}
/** Whether `value` is a whole number from `least` to `most`. */
function isWithin(value, least, most) {
	return typeof value === "number" && Number.isSafeInteger(value) && value >= least && value <= most;
}
const ARRAY_BUFFER = ArrayBuffer.prototype;
const typedArrayBuffer = Object.getOwnPropertyDescriptor(Object.getPrototypeOf(Uint8Array.prototype), "buffer")?.get;
const bufferResizable = Object.getOwnPropertyDescriptor(ARRAY_BUFFER, "resizable")?.get;
const bufferDetached = Object.getOwnPropertyDescriptor(ARRAY_BUFFER, "detached")?.get;
/**
* How many bytes `value` holds, where it is a `Uint8Array`, a subclass such as a Buffer or a view into a larger buffer
* included, whose count cannot change after it is read; undefined otherwise. Memory shared with another thread and a
* resizable buffer can hold another count when the package reads them, and a buffer transferred away reads as no bytes,
* which would put an empty object in the file's place. Read from the internal slots, so an own `length` or `buffer` is
* never read and nothing the value holds is called.
*/
function uploadBytesLength(value) {
	if (!isBytes(value)) return void 0;
	const buffer = typedArrayBuffer?.call(value);
	try {
		if (bufferResizable?.call(buffer) !== false || bufferDetached?.call(buffer) !== false) return void 0;
	} catch {
		return;
	}
	return bytesLength(value);
}
/**
* Whether `value` is what a look answered of the target: exactly `{ state: "absent" }`, or exactly
* `{ state: "revision", revision }` with a text within its `UPLOAD_TEXT_MAX`, so a record that says both is neither.
*/
function isExpected(value) {
	try {
		if (!isPlainRecord(value)) return false;
		const state = valueOf(readOwn(value, "state"));
		const members = Reflect.ownKeys(value).length;
		if (state === "absent") return members === 1;
		const revision = valueOf(readOwn(value, "revision"));
		return state === "revision" && members === 2 && isUploadText(revision, UPLOAD_TEXT_MAX.revision);
	} catch {
		return false;
	}
}
/** Whether `value` is a list of exactly `count` receipts, each a text within its `UPLOAD_TEXT_MAX`, read by descriptor. */
function isReceipts(value, count) {
	try {
		if (!Array.isArray(value) || value.length !== count) return false;
		for (let index = 0; index < count; index += 1) if (!isUploadText(valueOf(readOwn(value, String(index))), UPLOAD_TEXT_MAX.receipt)) return false;
		return true;
	} catch {
		return false;
	}
}
/** The members each action's request has, and it has no other: the SDK's `UploadRequest` forms. */
const REQUEST_MEMBERS = Object.freeze({
	look: Object.freeze([
		"action",
		"path",
		"kind"
	]),
	whole: Object.freeze([
		"action",
		"path",
		"kind",
		"expected",
		"mediaType",
		"bytes"
	]),
	begin: Object.freeze([
		"action",
		"path",
		"kind",
		"expected",
		"mediaType",
		"size"
	]),
	part: Object.freeze([
		"action",
		"path",
		"kind",
		"upload",
		"size",
		"number",
		"bytes"
	]),
	finish: Object.freeze([
		"action",
		"path",
		"kind",
		"upload",
		"expected",
		"size",
		"receipts"
	]),
	abort: Object.freeze([
		"action",
		"path",
		"kind",
		"upload"
	])
});
/** The own keys of `request` `members` does not name, a symbol by its text; undefined where they cannot be listed. */
function unstatedKeys(request, members) {
	try {
		return Reflect.ownKeys(request).filter((key) => typeof key === "symbol" || !members.includes(key)).map(String);
	} catch {
		return;
	}
}
/** How many parts a file of `size` bytes has. */
function partsOf(size) {
	return Math.ceil(size / UPLOAD_PART_BYTES);
}
/**
* How many bytes part `number`, counted from 1, of a file of `size` bytes holds: `UPLOAD_PART_BYTES`, cut only by the
* file's end. The host cuts the file by it, and `checkUploadRequest` holds each part to it. `size` and `number` are ones
* a part request may carry; it checks neither.
*/
function uploadPartBytes(part) {
	return Math.min(UPLOAD_PART_BYTES, part.size - (part.number - 1) * UPLOAD_PART_BYTES);
}
/**
* The names of the members of `request`, an upload request of a kind that takes files of at most `maxBytes`, that are
* not what its action takes, in the request type's order: an `action` outside `UPLOAD_ACTIONS`, with nothing more read;
* `expected`, one of its two closed forms; `mediaType`, a text or null; `upload`, a text; a whole's `bytes`, none up to
* one part's and at most `maxBytes`; a begin's and a finish's `size`, over one part's bytes, since a smaller file goes
* whole, and at most `maxBytes` and what `UPLOAD_PARTS_MAX` parts hold, and a part's the same; a part's `number`, from 1
* to the last part its size has, held only where the size is one; a part's `bytes`, exactly that part's
* (`uploadPartBytes`), held only where the number is one too; and a finish's `receipts`, one for each part of its size,
* held only where the size is one. After them comes each own key the action's form does not state, a symbol by its
* text, whatever it holds, so a request is never a mix of two forms; a request whose keys cannot be listed states none
* of its form's members, so each of them is named. Each member is read by its own descriptor, so a getter is never
* called and nothing throws. The path and the kind are held to the object model by `checkUploadRequest`.
*/
function uploadRequestFaults(request, maxBytes) {
	const most = Math.min(maxBytes, UPLOAD_PARTS_MAX * UPLOAD_PART_BYTES);
	const member = (key) => valueOf(memberOf(request, key));
	const faults = [];
	const hold = (key, admitted) => {
		if (!admitted) faults.push(key);
	};
	const holdUpload = () => hold("upload", isUploadText(member("upload"), UPLOAD_TEXT_MAX.upload));
	const holdExpected = () => hold("expected", isExpected(member("expected")));
	const holdMediaType = () => {
		const mediaType = member("mediaType");
		hold("mediaType", mediaType === null || isUploadText(mediaType, UPLOAD_TEXT_MAX.mediaType));
	};
	const action = member("action");
	switch (action) {
		case "look": break;
		case "whole":
			holdExpected();
			holdMediaType();
			hold("bytes", isWithin(uploadBytesLength(member("bytes")), 0, Math.min(UPLOAD_PART_BYTES, most)));
			break;
		case "begin":
			holdExpected();
			holdMediaType();
			hold("size", isWithin(member("size"), 8388609, most));
			break;
		case "part": {
			holdUpload();
			const size = member("size");
			const sized = isWithin(size, 8388609, most);
			hold("size", sized);
			if (!sized) break;
			const number = member("number");
			const numbered = isWithin(number, 1, partsOf(size));
			hold("number", numbered);
			if (numbered) hold("bytes", uploadBytesLength(member("bytes")) === uploadPartBytes({
				size,
				number
			}));
			break;
		}
		case "finish": {
			holdUpload();
			holdExpected();
			const size = member("size");
			const sized = isWithin(size, 8388609, most);
			hold("size", sized);
			if (sized) hold("receipts", isReceipts(member("receipts"), partsOf(size)));
			break;
		}
		case "abort":
			holdUpload();
			break;
		default: return ["action"];
	}
	const unstated = unstatedKeys(request, REQUEST_MEMBERS[action]);
	return unstated === void 0 ? REQUEST_MEMBERS[action] : [...faults, ...unstated];
}

// src/calls/source.ts
/**
* The most UTF-16 code units one part's text, or one sentence of a source document, holds: a text past it is cut by
* `boundSourceAnswer`, and a sentence past it is refused, since no mark can state its cut.
*/
const SOURCE_CHARACTER_LIMIT = 1e6;
/**
* The most parts one source document holds. The largest document a shipped engine answers has four parts (an object
* store's object), so the bound is twice it: no correct provider reaches it, and a document past it is refused, since
* no mark can state a cut part.
*/
const SOURCE_PART_LIMIT = 8;
/** The one sentence a source text cut at `limit` characters is marked with. */
function sourceBoundTruncationReason(limit) {
	return `the source read was bounded at ${limit.toLocaleString("en-US")} characters by its caller`;
}
/**
* `text` under the bound `limit`: the text itself, never marked, where it fits or no bound is given, and otherwise its
* first `limit` code units, marked with `limit` and `sourceBoundTruncationReason`. A cut that would end between the two
* halves of a surrogate pair drops the pair whole, so the text never ends in half a character; the mark still names
* `limit`, the bound that was asked for.
*/
function applySourceBound(text, limit) {
	if (limit === void 0 || text.length <= limit) return { text };
	const cut = text.slice(0, limit);
	const last = cut.charCodeAt(cut.length - 1);
	return {
		text: last >= 55296 && last <= 56319 ? cut.slice(0, -1) : cut,
		truncated: {
			limit,
			reason: sourceBoundTruncationReason(limit)
		}
	};
}
/** Whether `json`, which has no space between its values, holds at most `limit` code units once it is indented by two. */
function indentedFits(json, limit) {
	let length = json.length;
	if (length > limit) return false;
	let depth = 0;
	for (const [each] of json.matchAll(/"[^"\\]*(?:\\.[^"\\]*)*"|\[\]|\{\}|[[\]{},:]/g)) {
		if (each === "[" || each === "{") depth += 1;
		else if (each === "]" || each === "}") depth -= 1;
		else if (each === ":") length += 1;
		if (each.length === 1 && each !== ":") length += 1 + 2 * depth;
		if (length > limit) return false;
	}
	return true;
}
/**
* `value`, which JSON can write, as JSON text: indented by two where that takes at most `limit` UTF-16 code units, and
* on one line where it would take more. The indentation is counted before it is written, since a small value nested
* deeply takes many times its own size with it. The text on one line may itself be longer than `limit`: it is not cut
* here, so its caller bounds it, with `applySourceBound` or a sentence in its place.
*/
function indentedJson(value, limit = SOURCE_CHARACTER_LIMIT) {
	const json = JSON.stringify(value);
	return indentedFits(json, limit) ? JSON.stringify(value, null, 2) : json;
}
/**
* `part` as `checkSourceAnswer` read it: the part itself where every own member holds a value, and otherwise a new part
* of only its members that do. The check reads an own member whose value is `undefined` as absent, whether it is an
* optional member of the part's form or a member of another form (an in-process answer keeps such members, where a
* codec drops them), so after this a part is its sentence form exactly where it has `unavailable`, as the check chose.
*/
function definedPart(part) {
	const keys = Object.getOwnPropertyNames(part);
	const record = part;
	if (keys.every((key) => record[key] !== void 0)) return part;
	return Object.fromEntries(keys.filter((key) => record[key] !== void 0).map((key) => [key, record[key]]));
}
/**
* `part` as the check read it (`definedPart`), with its text cut at `SOURCE_CHARACTER_LIMIT` (`applySourceBound`) and
* marked with that bound, where it is a readable part whose text is past the bound: a mark the provider already set
* keeps its sentence, the bound's sentence joined to it after "; ". Every other part whose every member holds a value
* is answered by reference.
*/
function boundPart(answered) {
	const part = definedPart(answered);
	if ("unavailable" in part || part.text.length <= 1e6) return part;
	const reason = sourceBoundTruncationReason(SOURCE_CHARACTER_LIMIT);
	return {
		...part,
		text: applySourceBound(part.text, SOURCE_CHARACTER_LIMIT).text,
		truncated: {
			limit: SOURCE_CHARACTER_LIMIT,
			reason: part.truncated === void 0 ? reason : `${part.truncated.reason}; ${reason}`
		}
	};
}
/**
* `document`, an answer `checkSourceAnswer` read, cut to the source bounds: a new document whose readable parts
* past `SOURCE_CHARACTER_LIMIT` are cut and marked (`boundPart`), each part without the members it holds with no value
* (`definedPart`), and whose other parts, its path and its kind are the answer's own, by reference. Only a text is
* cut: a document of more parts than `SOURCE_PART_LIMIT`, or with a sentence past the character bound, is refused by
* the answer check, since no mark can state those cuts. The answer is never mutated.
*/
function boundSourceAnswer(document) {
	const [first, ...rest] = document.parts;
	return {
		path: document.path,
		kind: document.kind,
		parts: [boundPart(first), ...rest.map((part) => boundPart(part))]
	};
}

// src/calls/answers.ts
/**
* The host's reading of what a console execute, cancel and end of scope, an object tree call, an object source call, a
* monitoring call, a health call and a maintenance call answered.
*
* The host passes an execute answer's result list, its first result's columns with each column's vector shape, its row
* count, its execution time and its warnings on to the caller, so it reads each of them once, here, before it pumps a
* row: a member that is missing where the SDK requires it, behind an accessor, or not of the SDK's type there is
* refused by name as `execute-answer-unreadable`, never read as any value. The answer's other members are not read
* here: the pump reads the first result's rows, the host walks its JSON texts after them, a statement sent inside a
* transaction has its session state read by `checkTransactionStatement`, and every other result is closed unread.
*
* The host passes a tree answer on to the caller whole, by reference, so `checkTreeAnswer` reads all of it once, here,
* against the form its request's action answers: every record and every list closed over the members the SDK's object
* tree types state, a key outside them refused by name, and a value of another type, more details than the request's
* limit or `needsConfiguration` with a `parent` or beside a container refused at its pointer as `tree-answer-unreadable`.
* Each record's form is declared against its SDK type, one entry per member, so a member added to a tree type fails
* typecheck here until its form names it, as the frame reader's shapes do.
*
* The host passes a source answer on whole too, so `checkSourceAnswer` reads it once, here, against the SDK's closed
* source document: the request's own path and kind, one to `SOURCE_PART_LIMIT` parts, each one of its three forms, told
* apart by an own `unavailable`, every text and sentence filled, every sentence at most `SOURCE_CHARACTER_LIMIT` long,
* and no part id twice, each refused at its pointer as `source-answer-unreadable`. A text past the character bound is
* not refused: the host cuts it (`boundSourceAnswer`).
*
* The host passes a monitoring panel, pool statistics, health, maintenance run and maintenance preview answer on to the
* caller whole, by reference, too, so each is read all at once, here, by its own check against the SDK's type closed,
* the same way as a tree answer: `checkPanelAnswer` against its request's panel's form, a record of that panel alone,
* its slow queries and sessions at most the request's `limit` long, `checkPoolStatsAnswer`, `checkHealthAnswer`,
* `checkMaintenanceRunAnswer`, whose rows need their fields, each row's keys among them and each value in the value
* codec's domain, and `checkMaintenancePreviewAnswer`, each refusing as its own rule. Every count is a non-negative safe
* integer, every time, ratio and rate a finite non-negative number, an overview metric's number any finite one, and
* every date a valid `Date`.
*
* The host passes a key scan page on to the caller whole too, so `checkKeyScanAnswer` reads it once, here, against its
* request and the engine's key scan shape: a closed record of the SDK's `KeyScanAnswer`, its keys distinct, filled,
* well-formed and under the request's count and pattern, its cursor in the shape's spelling, its descriptors short
* words of answered keys, its total the shape's, and the page's text at most `PAGE_MAX_BYTES`, each refused at its
* pointer as `key-scan-answer-unreadable`; a refusal inside `types` points at the record, never at a key, since a key
* is the engine's data.
*
* The host passes an object content answer on in its own copy, so `checkContentAnswer` reads it once, here, against the
* form of its request's action: a stat's size and texts within their bounds or the sentence for bytes the package does
* not hand over, and a range of exactly as many bytes as the request's length and the object's size make it or the word
* that the revision can no longer be read, each refused at its pointer as `content-answer-unreadable`.
*
* The host passes an object upload answer on in its own copy too, so `checkUploadAnswer` reads it once, here, against
* the form of its request's action, an upload that is done stating exactly the size its request put, each refused at its
* pointer by the rule of the action: `upload-write-answer-unreadable` of a whole and a finish,
* `upload-begin-answer-unreadable` of a begin and `upload-answer-unreadable` of the others.
*
* The host passes an agent reading's answer on to the run whole, by reference, so `checkAgentReadingAnswer` reads it
* once, here, against its closed forms for the reading and its request: rows of one cell for each column, each in the
* value codec's domain, a refusal by one of the reading's declared codes, or `over-ceiling`, which rows past the
* request's `maxRows` read as too, before any of them is read. A declared refusal is answered as the check's own frozen
* record with the reading's row for its code (`DeclaredAgentReadingAnswer`), never as the package's object.
*
* The host passes what a result source says as it closes on beside the execute answer it completes, so
* `checkSourceEnd` reads it once, here, as a closed record, for the pump, each refused as `close-answer-unreadable`.
*
* The host passes a cancel's `cancelled` and an end of scope's `openTransaction` on to the caller, so
* `checkCancelAnswer` and `checkEndScopeAnswer` read each answer once, here, as a closed record of that one member, a
* boolean and one of `none` and `rolled-back`, each refusing as its own rule, so a malformed outcome is never read as
* a cancel that did not happen or as no open transaction.
*
* Every check reads every member once, with one set of readers. Each list's length is read once, from its own data
* descriptor, and a length that is no count, or a list longer than its bound, `ANSWER_LIST_MAX` for its member or a
* `describeMany` or slow queries or active sessions panel request's `limit`, is refused at the list before any item is
* read; a list's first hole is refused at
* its index and ends the list's reading, so a sparse list of any length is read in as many steps as it holds items
* before its first hole. A reading that throws, a revoked Proxy or a trap that throws, is refused at the pointer being
* read, so no check ever throws.
*
* Each check answers an `AnswerCheck`: the answer itself, by reference, typed as the form it was read as, where it
* refuses nothing, and its refusals alone otherwise, so a caller past the check reads the answer typed with no cast of
* its own. An agent reading's `over-ceiling` for rows past the request's `maxRows`, and its declared refusal with the
* reading's row, are the check's own frozen records instead, and so is every object content answer and
* every object upload answer.
*
* Each reader reads the answer by its own property descriptors: a getter is never called but refused, an inherited
* property is never read, and no refusal carries a value of the answer. Two values are read as their own reader reads
* them: a maintenance run row's cell, by the value codec, which reads a nested record's members as it writes them, and
* the iterator of a result's JSON texts, as a walk asks for it. An optional member present as an own data property
* whose value is `undefined` reads as absent, in every answer, since the SDK's optional types admit it, and so does a
* member of another arm of a union in a tree or a source answer; a required member present so is missing.
*/
/**
* The check of `answer` that found `refusals`: refused where there are any, and otherwise the answer read as `Answer`,
* the form the refusals' reader held it to, which is what makes the type true; no other function in the SDK types an
* answer by its check.
*/
function checked(answer, refusals) {
	if (refusals.length > 0) return {
		kind: "refused",
		refusals
	};
	return {
		kind: "read",
		answer
	};
}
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
const ANSWER_LIST_MAX = Object.freeze({
	results: 65536,
	warnings: 65536,
	columns: 65536,
	containers: 1048576,
	path: 65536,
	referencedPath: 3,
	kinds: 65536,
	objects: 1048576,
	readRanges: 65536,
	indexes: 65536,
	foreignKeys: 65536,
	exclusionConstraints: 65536,
	details: 1048576,
	slowQueries: 65536,
	activeSessions: 65536,
	tables: 1048576,
	storage: 65536,
	rows: 1048576,
	fields: 65536,
	facts: 65536,
	provenLoss: 65536,
	steps: 65536,
	segments: 65536,
	arguments: 65536,
	trailing: 65536,
	session: 65536,
	consequences: 65536,
	keys: 65536,
	metrics: 12,
	stats: 64
});
/** The most UTF-16 code units each text of an overview metric may hold, as `String.length` counts them. */
const OVERVIEW_METRIC_TEXT_MAX = Object.freeze({
	id: 64,
	label: 64,
	value: 128,
	detail: 512
});
/** The members a warning can have: its message, and its optional code and severity. */
const WARNING_MEMBERS = Object.freeze([
	"message",
	"code",
	"severity"
]);
/** The bounds of a statement figure's texts, in UTF-16 code units, as `OVERVIEW_METRIC_TEXT_MAX` counts an overview's. */
const STAT_TEXT_MAX = Object.freeze({
	key: 64,
	label: 120,
	value: 120,
	unit: 16,
	hint: 240
});
/** Refuses the member at `pointer`, or, where `name` is given, the key `name` there, a key its form cannot have. */
function refuse$1(out, pointer, name) {
	out.list.push(name === void 0 ? {
		rule: out.rule,
		pointer
	} : {
		rule: out.rule,
		pointer,
		name
	});
}
/**
* `form`, with a throw while it reads its value, a revoked Proxy or a trap that throws, refused at the value's pointer,
* so no reading of an answer throws past its check. Every form that reads more than the value's type is guarded.
*/
function guarded$1(form) {
	return (value, pointer, out) => {
		try {
			form(value, pointer, out);
		} catch {
			refuse$1(out, pointer);
		}
	};
}
/** The own property `key` of `target` (`readOwn`), or undefined, its pointer `at` refused, when reading it throws. */
function readAt(target, key, at, out) {
	try {
		return readOwn(target, key);
	} catch {
		refuse$1(out, at);
		return;
	}
}
/**
* Whether `target`, an object that does not own `key`, inherits it: whether any object on its prototype chain owns
* `key`, read by descriptor, so no getter is called. A reading that throws, a revoked Proxy or a trap that throws, is
* refused at `at`, and false is answered for it.
*/
function inheritsAt(target, key, at, out) {
	if (typeof target !== "object" || target === null) return false;
	try {
		for (let link = Object.getPrototypeOf(target); link !== null; link = Object.getPrototypeOf(link)) if (Object.getOwnPropertyDescriptor(link, key) !== void 0) return true;
		return false;
	} catch {
		refuse$1(out, at);
		return false;
	}
}
/**
* The optional member `key` of `target`, at `at`, read as `form` where it is an own data value. One whose value is
* `undefined` reads as absent, and an accessor is refused, and so is a member `target` does not own but inherits
* (`inheritsAt`), since a reader of `target[key]` would find a value `form` never read.
*/
function optionalAt(target, key, at, out, form) {
	const read = readAt(target, key, at, out);
	if (read === void 0) return;
	if (read.kind === "absent") {
		if (inheritsAt(target, key, at, out)) refuse$1(out, at);
	} else if (read.kind === "accessor") refuse$1(out, at);
	else if (read.value !== void 0) form(read.value, at, out);
}
/** Whether `value` is a count: a non-negative safe integer. */
function isCount(value) {
	return typeof value === "number" && Number.isSafeInteger(value) && value >= 0;
}
/**
* The length of the list at `pointer`, read once from its own data descriptor, so no `get` is run and no conversion
* of it is made: a length that is not a count (`isCount`), or whose reading throws (`readAt`), is refused at the list,
* and undefined is answered for either. Every later use of the length reads the number this answers.
*/
function lengthOf(list, pointer, out) {
	const read = readAt(list, "length", pointer, out);
	if (read === void 0) return void 0;
	if (read.kind === "data" && isCount(read.value)) return read.value;
	refuse$1(out, pointer);
}
/** Whether `key` is an index of a list of `length` items: a canonical array index below the length. */
function isIndexOf$1(key, length) {
	return /^(0|[1-9][0-9]*)$/.test(key) && Number(key) < length;
}
/**
* A list of `item` at most `bound` long: an own data array, refused at the list otherwise, whose length is read once
* (`lengthOf`) and refused at the list where it is no count or past `bound`, before any item is read. Each index is
* then read in order as an own data element of `item`, an accessor refused at its index, and the first hole is
* refused at its index and ends the reading of the list. Where `closed`, an own key that is neither an index nor
* `length` is refused by name, as a record's key outside its form is. `counted`, where given, is told the length of a
* list within its bound.
*/
function listForm(item, bound, closed, counted) {
	return guarded$1((value, pointer, out) => {
		if (!Array.isArray(value)) {
			refuse$1(out, pointer);
			return;
		}
		const items = value;
		const length = lengthOf(items, pointer, out);
		if (length === void 0) return;
		if (length > bound) {
			refuse$1(out, pointer);
			return;
		}
		counted?.(length);
		for (let index = 0; index < length; index++) {
			const at = pointerTo(pointer, index);
			const read = readAt(items, String(index), at, out);
			if (read === void 0) continue;
			if (read.kind === "absent") {
				refuse$1(out, at);
				return;
			}
			if (read.kind === "data") item(read.value, at, out);
			else refuse$1(out, at);
		}
		if (!closed) return;
		for (const key of Object.getOwnPropertyNames(items)) if (key !== "length" && !isIndexOf$1(key, length)) refuse$1(out, pointerTo(pointer, key), key);
	});
}
/**
* The warning at `pointer`, the SDK's `Warning`: no plain record, refused once at its pointer; any own key but its
* message, code and severity, named; a message that is missing, an accessor or not text; a code that is an accessor or
* neither text nor a number; a severity that is an accessor or not text.
*/
const warningForm = guarded$1((warning, pointer, out) => {
	if (!isPlainRecord(warning)) {
		refuse$1(out, pointer);
		return;
	}
	for (const key of Object.getOwnPropertyNames(warning)) if (!WARNING_MEMBERS.includes(key)) refuse$1(out, pointerTo(pointer, key), key);
	const messageAt = pointerTo(pointer, "message");
	const message = readAt(warning, "message", messageAt, out);
	if (message !== void 0 && (message.kind !== "data" || typeof message.value !== "string")) refuse$1(out, messageAt);
	const codeAt = pointerTo(pointer, "code");
	const code = readAt(warning, "code", codeAt, out);
	if (code !== void 0 && (code.kind === "accessor" || code.kind === "data" && code.value !== void 0 && typeof code.value !== "string" && typeof code.value !== "number")) refuse$1(out, codeAt);
	const severityAt = pointerTo(pointer, "severity");
	const severity = readAt(warning, "severity", severityAt, out);
	if (severity !== void 0 && (severity.kind === "accessor" || severity.kind === "data" && severity.value !== void 0 && typeof severity.value !== "string")) refuse$1(out, severityAt);
});
/**
* The first result's columns, or the ones a batch adds to them, a list that can key a row (`listForm`, bounded by what
* `seen`, the names the result has so far, leaves of `ANSWER_LIST_MAX.columns`): a column that is no object, or whose
* name is missing, an accessor, not text or empty, refused at the name's pointer, and a name an earlier column of the
* result already has, refused at the later column's name. A column whose name is read then has its vector shape read
* (`optionalAt`, `vectorShapeForm`). A fresh form for each list, which adds the names it reads to `seen`.
*/
function columnListForm(seen = /* @__PURE__ */ new Set()) {
	const column = (value, pointer, out) => {
		const at = pointerTo(pointer, "name");
		const name = readAt(value, "name", at, out);
		if (name === void 0) return;
		if (name.kind !== "data" || typeof name.value !== "string" || name.value === "" || seen.has(name.value)) {
			refuse$1(out, at);
			return;
		}
		seen.add(name.value);
		optionalAt(value, "vector", pointerTo(pointer, "vector"), out, vectorShapeForm);
	};
	return listForm(column, ANSWER_LIST_MAX.columns - seen.size, false);
}
/**
* `columns`, the ones a batch adds to a result whose columns are named `names` so far, read as the first result's are:
* the list itself, typed, its names added to `names`, where nothing is refused, and its refusals as `batch-malformed`,
* pointed into the batch, otherwise. Never throws.
*/
function checkNewColumns(columns, names) {
	const out = {
		rule: "batch-malformed",
		list: []
	};
	columnListForm(names)(columns, "/newColumns", out);
	return checked(columns, out.list);
}
/** What a result or its end states of itself, as that its rows are sparse or a bound ended them: true, its only value. */
const statedForm = (value, pointer, out) => {
	if (value !== true) refuse$1(out, pointer);
};
/** A result's JSON texts: an object that can be walked. No text is asked for here: the host reads each as it walks them. */
const jsonTextsForm = guarded$1((value, pointer, out) => {
	if (typeof value !== "object" || value === null || typeof Reflect.get(value, Symbol.iterator) !== "function") refuse$1(out, pointer);
});
/**
* The result list at `pointer`: an own data array, refused at the list otherwise, whose length is read once
* (`lengthOf`) and refused at the list where it is no count or past `ANSWER_LIST_MAX.results`. Only its first result
* is read, as an own data element: its columns (`columnListForm`), an own row count that is an accessor or not a
* count, and, each where it states one (`optionalAt`), that its rows are sparse and that its statement runs whole
* (`statedForm`) and its JSON texts (`jsonTextsForm`). A row count, a statement or texts it does not have are not
* refused: a provider gives each only where its result has it. A first result that is no object, a hole or an accessor,
* has no columns. No later result is read.
*/
const resultsForm = guarded$1((value, pointer, out) => {
	if (!Array.isArray(value)) {
		refuse$1(out, pointer);
		return;
	}
	const results = value;
	const length = lengthOf(results, pointer, out);
	if (length === void 0) return;
	if (length > ANSWER_LIST_MAX.results) {
		refuse$1(out, pointer);
		return;
	}
	if (length === 0) return;
	const firstAt = pointerTo(pointer, 0);
	const first = readAt(results, "0", firstAt, out);
	if (first === void 0) return;
	const source = first.kind === "data" ? first.value : void 0;
	const columnsAt = pointerTo(firstAt, "columns");
	const columns = readAt(source, "columns", columnsAt, out);
	if (columns !== void 0) {
		if (columns.kind === "data") columnListForm()(columns.value, columnsAt, out);
		else refuse$1(out, columnsAt);
	}
	const rowCountAt = pointerTo(firstAt, "rowCount");
	const rowCount = readAt(source, "rowCount", rowCountAt, out);
	if (rowCount !== void 0 && (rowCount.kind === "accessor" || rowCount.kind === "data" && rowCount.value !== void 0 && !isCount(rowCount.value))) refuse$1(out, rowCountAt);
	optionalAt(source, "sparseRows", pointerTo(firstAt, "sparseRows"), out, statedForm);
	optionalAt(source, "runsWhole", pointerTo(firstAt, "runsWhole"), out, statedForm);
	optionalAt(source, "jsonTexts", pointerTo(firstAt, "jsonTexts"), out, jsonTextsForm);
});
/** The warning list: each warning (`warningForm`), bounded by `ANSWER_LIST_MAX.warnings` (`listForm`). */
const warningListForm = listForm(warningForm, ANSWER_LIST_MAX.warnings, false);
/** One `QueryStat` at `pointer`: a closed record whose texts fit their bounds and whose key is unique in `seen`. */
function statForm(seen) {
	const boundedText = (max, filled) => (value, pointer, out) => {
		if (typeof value !== "string" || value.length > max || filled && value.length === 0) refuse$1(out, pointer);
	};
	return recordForm({
		key: required((value, pointer, out) => {
			if (typeof value !== "string" || value.length === 0 || value.length > STAT_TEXT_MAX.key || seen.has(value)) {
				refuse$1(out, pointer);
				return;
			}
			seen.add(value);
		}),
		label: required(boundedText(STAT_TEXT_MAX.label, true)),
		value: required((value, pointer, out) => {
			if (!(typeof value === "number" && Number.isFinite(value) || typeof value === "string" && value.length <= STAT_TEXT_MAX.value)) refuse$1(out, pointer);
		}),
		unit: optional(boundedText(STAT_TEXT_MAX.unit, false)),
		hint: optional(boundedText(STAT_TEXT_MAX.hint, false)),
		inline: optional(statedForm)
	});
}
/**
* Every way `answer`, what a console execute answered, is not readable where the host reads it, in this order: the
* result list at `/results` (`resultsForm`); the execution time at `/executionTimeMs`, a finite non-negative number;
* the warning list at `/warnings` (`warningListForm`). A member that is missing, an accessor or not of its type is
* refused at its pointer, a key a warning cannot have is named, and no refusal carries a value. An answer that is no
* object has none of its members. A reading that throws, a revoked Proxy or a trap that throws, is refused at the
* pointer being read, so this never throws.
*/
function executeAnswerRefusals(answer) {
	const out = {
		rule: "execute-answer-unreadable",
		list: []
	};
	const results = readAt(answer, "results", "/results", out);
	if (results !== void 0) {
		if (results.kind === "data") resultsForm(results.value, "/results", out);
		else refuse$1(out, "/results");
	}
	const executionTimeMs = readAt(answer, "executionTimeMs", "/executionTimeMs", out);
	if (executionTimeMs !== void 0 && (executionTimeMs.kind !== "data" || typeof executionTimeMs.value !== "number" || !Number.isFinite(executionTimeMs.value) || executionTimeMs.value < 0)) refuse$1(out, "/executionTimeMs");
	const warnings = readAt(answer, "warnings", "/warnings", out);
	if (warnings !== void 0) {
		if (warnings.kind === "data") warningListForm(warnings.value, "/warnings", out);
		else refuse$1(out, "/warnings");
	}
	optionalAt(answer, "stats", "/stats", out, listForm(statForm(/* @__PURE__ */ new Set()), ANSWER_LIST_MAX.stats, false));
	return out.list;
}
/**
* `answer`, what a console execute answered, read where the host reads it (`executeAnswerRefusals`): the answer itself,
* typed as the SDK's `ExecuteAnswer`, where no member the host reads here is refused, and the refusals otherwise. The
* members it does not read are read where the module's docblock says. Never throws.
*/
function checkExecuteAnswer(answer) {
	return checked(answer, executeAnswerRefusals(answer));
}
/** Text. */
const textForm = (value, pointer, out) => {
	if (typeof value !== "string") refuse$1(out, pointer);
};
/** A boolean. */
const flagForm = (value, pointer, out) => {
	if (typeof value !== "boolean") refuse$1(out, pointer);
};
/** A count: a non-negative safe integer, as an execute answer's row count is read. */
const countForm = (value, pointer, out) => {
	if (!isCount(value)) refuse$1(out, pointer);
};
/** A column's provenance: the one word the SDK states, `"sampled"`. */
const provenanceForm = (value, pointer, out) => {
	if (value !== "sampled") refuse$1(out, pointer);
};
/** A tree answer's list of `item`, closed over its indexes and `length`, at most `bound` long (`listForm`). */
function treeListForm(item, bound, counted) {
	return listForm(item, bound, true, counted);
}
const required = (form) => ({ required: form });
const optional = (form) => ({ optional: form });
/** `shape`, declared against the SDK type `T`, as the members of one arm of a union (`chosenForm`). */
function armOf(shape) {
	return shape;
}
/**
* A closed record of `members`, read in the answer's order: a plain record, refused once at its pointer otherwise.
* Each own key is read in the answer's order: a key `members` does not name is refused by name, except a key of
* `absentKeys` whose value is `undefined`, which reads as absent; an accessor is refused at its pointer, and a data
* member is read as its form, except an optional member whose value is `undefined`, which reads as absent. A required
* member the record does not have is then refused at its pointer, in the members' order.
*/
function closedForm(members, absentKeys) {
	return guarded$1((value, pointer, out) => {
		if (!isPlainRecord(value)) {
			refuse$1(out, pointer);
			return;
		}
		const keys = Object.getOwnPropertyNames(value);
		for (const key of keys) {
			const at = pointerTo(pointer, key);
			const member = Object.hasOwn(members, key) ? members[key] : void 0;
			const read = readAt(value, key, at, out);
			if (read === void 0) continue;
			if (member === void 0) {
				if (!(absentKeys.includes(key) && read.kind === "data" && read.value === void 0)) refuse$1(out, at, key);
			} else if (read.kind !== "data") refuse$1(out, at);
			else if ("required" in member) member.required(read.value, at, out);
			else if (read.value !== void 0) member.optional(read.value, at, out);
		}
		for (const [key, member] of Object.entries(members)) if ("required" in member && !keys.includes(key)) refuse$1(out, pointerTo(pointer, key));
	});
}
/** A closed record of the SDK type `T`, read as `shape` names its members (`closedForm`). */
function recordForm(shape) {
	return closedForm(shape, []);
}
/** A column's vector kinds, element types and sparse cell encodings: the vocabularies of the SDK's `VectorColumnShape`. */
const VECTOR_KINDS = Object.freeze({
	dense: true,
	sparse: true,
	multi: true
});
const VECTOR_DTYPES = Object.freeze({
	float32: true,
	float64: true,
	float16: true,
	bfloat16: true,
	int8: true,
	uint8: true,
	binary: true
});
const SPARSE_ENCODINGS = Object.freeze({
	"index-map": true,
	"indices-values": true
});
/** Null, or a count (`isCount`). */
const nullOrCountForm = (value, pointer, out) => {
	if (value !== null && !isCount(value)) refuse$1(out, pointer);
};
/**
* A column's vector shape, the SDK's `VectorColumnShape` closed (`recordForm`): its kind, element type and sparse
* encoding each one of its vocabulary's words, and its dimension null or a count. A shape whose record is read with no
* refusal is then held to its pairing: a sparse column states its encoding, refused at `sparseEncoding` where it does
* not, and a dense or multi column states none, refused there where it does. Each member is read once, so the pairing
* reads the values the record's forms read.
*/
const vectorShapeForm = guarded$1((value, pointer, out) => {
	let kind;
	let sparseEncoding;
	const before = out.list.length;
	const kindForm = wordForm(VECTOR_KINDS);
	const encodingForm = wordForm(SPARSE_ENCODINGS);
	recordForm({
		kind: required((read, at, into) => {
			kind = read;
			kindForm(read, at, into);
		}),
		dtype: required(wordForm(VECTOR_DTYPES)),
		dimension: required(nullOrCountForm),
		sparseEncoding: optional((read, at, into) => {
			sparseEncoding = read;
			encodingForm(read, at, into);
		})
	})(value, pointer, out);
	if (out.list.length !== before) return;
	if (kind === "sparse" !== (sparseEncoding !== void 0)) refuse$1(out, pointerTo(pointer, "sparseEncoding"));
});
/**
* A record of one of the closed forms of a union's arms, chosen by the first of `arms` whose key the record has as its
* own accessor or as its own data property with a value, `otherwise` when it has none of them. A member of another
* arm present with the value `undefined` reads as absent in the arm chosen, as an optional member does, so no
* undefined member chooses an arm or is refused in one; one with a value is refused by name, as any key the arm cannot
* have.
*/
function chosenForm(arms, otherwise) {
	const all = [...arms.map(([, members]) => members), otherwise];
	const keysOf = (members) => [...new Set(all.flatMap((other) => Object.keys(other)).filter((key) => !Object.hasOwn(members, key)))];
	const forms = arms.map(([key, members]) => [key, closedForm(members, keysOf(members))]);
	const fallback = closedForm(otherwise, keysOf(otherwise));
	return guarded$1((value, pointer, out) => {
		const chosen = forms.find(([key]) => {
			const read = readOwn(value, key);
			return read.kind === "accessor" || read.kind === "data" && read.value !== void 0;
		});
		(chosen === void 0 ? fallback : chosen[1])(value, pointer, out);
	});
}
/** A path: its segments, each text. */
const pathForm = treeListForm(textForm, ANSWER_LIST_MAX.path);
/** Text that is not empty. */
const nameForm = (value, pointer, out) => {
	if (typeof value !== "string" || value === "") refuse$1(out, pointer);
};
/**
* A foreign key's referenced table's path: one to `ANSWER_LIST_MAX.referencedPath` segments, none empty, since an
* empty path wrote `REFERENCES ` naming no table.
*/
const referencedPathForm = guarded$1((value, pointer, out) => {
	if (Array.isArray(value) && value.length === 0) refuse$1(out, pointer);
	else treeListForm(nameForm, ANSWER_LIST_MAX.referencedPath)(value, pointer, out);
});
/** The SDK's `Container`. */
const containerForm = recordForm({
	path: required(pathForm),
	name: required(textForm),
	level: required(countForm),
	isSessionDefault: optional(flagForm),
	kinds: optional(treeListForm(textForm, ANSWER_LIST_MAX.kinds))
});
/** The SDK's `KindCount`: the engine's sentence when it has an own `unavailable` with a value, a count otherwise. */
const kindCountForm = chosenForm([["unavailable", armOf({ unavailable: required(textForm) })]], armOf({
	count: required(countForm),
	sampledFrom: optional(textForm)
}));
/** A count answer's counts: a plain record whose every own key is a kind, any text, and every value a `KindCount`. */
const countsForm = guarded$1((value, pointer, out) => {
	if (!isPlainRecord(value)) {
		refuse$1(out, pointer);
		return;
	}
	for (const key of Object.getOwnPropertyNames(value)) {
		const at = pointerTo(pointer, key);
		const read = readAt(value, key, at, out);
		if (read === void 0) continue;
		if (read.kind === "data") kindCountForm(read.value, at, out);
		else refuse$1(out, at);
	}
});
/** The SDK's `ObjectReadRange`: one key, every key under a prefix, or a range, told apart by their own keys. */
const readRangeForm = chosenForm([["key", armOf({ key: required(textForm) })], ["prefix", armOf({ prefix: required(textForm) })]], armOf({
	start: required(textForm),
	end: required(textForm)
}));
/** The SDK's `DatabaseObject`. */
const objectForm = recordForm({
	path: required(pathForm),
	name: required(textForm),
	kind: required(textForm),
	status: optional(textForm),
	rowCount: optional(countForm),
	sizeBytes: optional(countForm),
	readRanges: optional(treeListForm(readRangeForm, ANSWER_LIST_MAX.readRanges))
});
/** The SDK's `ColumnSchema`. */
const columnForm = recordForm({
	name: required(textForm),
	type: required(textForm),
	baseType: optional(textForm),
	declaredType: optional(textForm),
	nullable: required(flagForm),
	isPrimary: required(flagForm),
	defaultValue: optional(textForm),
	defaultExpression: optional(textForm),
	provenance: optional(provenanceForm),
	projectable: optional(flagForm)
});
/** The kinds of constraint an index states as its owner. */
const INDEX_CONSTRAINTS = Object.freeze({
	"primary-key": true,
	unique: true,
	"foreign-key": true,
	exclusion: true
});
const indexListForm = treeListForm(recordForm({
	name: required(textForm),
	columns: required(treeListForm(textForm, ANSWER_LIST_MAX.columns)),
	unique: required(flagForm),
	constraint: optional(wordForm(INDEX_CONSTRAINTS))
}), ANSWER_LIST_MAX.indexes);
const indexesUnavailableForm = recordForm({ unavailable: required(textForm) });
/** An object's indexes: a list of the SDK's `IndexSchema`, or the engine's sentence where the read was refused. */
const indexesForm = guarded$1((value, pointer, out) => {
	(Array.isArray(value) ? indexListForm : indexesUnavailableForm)(value, pointer, out);
});
/** The SDK's `ObjectDetail`. */
const detailForm = recordForm({
	path: required(pathForm),
	columns: required(treeListForm(columnForm, ANSWER_LIST_MAX.columns)),
	indexes: required(indexesForm),
	foreignKeys: required(treeListForm(recordForm({
		columnName: required(textForm),
		referencedTable: required(textForm),
		referencedPath: optional(referencedPathForm),
		referencedColumn: required(textForm)
	}), ANSWER_LIST_MAX.foreignKeys)),
	exclusionConstraints: optional(treeListForm(recordForm({
		name: required(textForm),
		definition: required(textForm)
	}), ANSWER_LIST_MAX.exclusionConstraints))
});
const countAnswerForm = recordForm({ counts: required(countsForm) });
const listAnswerForm = recordForm({ objects: required(treeListForm(objectForm, ANSWER_LIST_MAX.objects)) });
const describeAnswerForm = recordForm({ detail: required(detailForm) });
const truncatedForm = recordForm({
	limit: required(countForm),
	reason: required(textForm)
});
/**
* Every way `answer`, what an `objects.tree` call answered `request`, is not its action's form, as
* `tree-answer-unreadable` at a pointer into the answer: a `containers` request answers `TreeContainersAnswer`, a
* `count` request `TreeCountAnswer`, a `list` request `TreeListAnswer`, a `describe` request `TreeDescribeAnswer` and a
* `describeMany` request `ObjectDetailBatch`, each record and each list closed over the members the SDK's object tree
* types state, every count a non-negative safe integer, and every list at most its bound long: a `describeMany`
* request's `limit` for its details where it sends one, and its member's `ANSWER_LIST_MAX` otherwise. It also refuses
* `needsConfiguration` sent with a `parent` or beside a container, from the sentence and the container
* list's length its forms read, so every member is read once. An optional member present as an own `undefined` reads
* as absent, as does a member of another arm of a union; a getter is refused, never called, an inherited property is
* never read, and no refusal carries a value. A reading that throws, a revoked Proxy or a trap that throws, is refused
* at the pointer being read, so this never throws. An action no form exists for is not this check's, and answers no
* refusal.
*/
function treeAnswerRefusals(request, answer) {
	const out = {
		rule: "tree-answer-unreadable",
		list: []
	};
	switch (request.action) {
		case "containers": {
			const read = {
				listed: 0,
				sentence: false
			};
			recordForm({
				containers: required(treeListForm(containerForm, ANSWER_LIST_MAX.containers, (length) => {
					read.listed = length;
				})),
				needsConfiguration: optional((value, pointer, into) => {
					textForm(value, pointer, into);
					read.sentence = typeof value === "string";
				})
			})(answer, "", out);
			if (read.sentence && (request.parent !== void 0 || read.listed > 0)) refuse$1(out, "/needsConfiguration");
			break;
		}
		case "count":
			countAnswerForm(answer, "", out);
			break;
		case "list":
			listAnswerForm(answer, "", out);
			break;
		case "describe":
			describeAnswerForm(answer, "", out);
			break;
		case "describeMany": recordForm({
			details: required(treeListForm(detailForm, request.limit ?? ANSWER_LIST_MAX.details)),
			truncated: optional(truncatedForm)
		})(answer, "", out);
	}
	return out.list;
}
/**
* `answer`, what an `objects.tree` call answered `request`, read against its action's form (`treeAnswerRefusals`):
* the answer itself, typed as that form (`TreeAnswerOf`), where nothing is refused, and the refusals otherwise. Never
* throws.
*/
function checkTreeAnswer(request, answer) {
	return checked(answer, treeAnswerRefusals(request, answer));
}
/** Filled text: text that is not empty and not whitespace only. */
const filledForm = (value, pointer, out) => {
	if (typeof value !== "string" || value.trim() === "") refuse$1(out, pointer);
};
/** Whether `value` is a sentence of a source document: filled text at most `SOURCE_CHARACTER_LIMIT` long. */
function isSentence(value) {
	return typeof value === "string" && value.trim() !== "" && value.length <= 1e6;
}
/** A sentence of a source document (`isSentence`). */
const sentenceForm = (value, pointer, out) => {
	if (!isSentence(value)) refuse$1(out, pointer);
};
/** One of the words `words` has as its own keys: a vocabulary the SDK's types state only as a union. */
function wordForm(words) {
	return (value, pointer, out) => {
		if (typeof value !== "string" || !Object.hasOwn(words, value)) refuse$1(out, pointer);
	};
}
/** Exactly the value `expected`. */
function exactlyForm(expected) {
	return (value, pointer, out) => {
		if (value !== expected) refuse$1(out, pointer);
	};
}
/** A readable part's forms, a key per word of the SDK's union, so a word added to it fails typecheck here. */
const SOURCE_FORMS = Object.freeze({
	complete: true,
	partial: true
});
/** A readable part's origins, a key per word of the SDK's union, so a word added to it fails typecheck here. */
const SOURCE_ORIGINS = Object.freeze({
	stored: true,
	regenerated: true,
	rendered: true
});
/** The SDK's `ObjectPartEdit`: refused with the engine's sentence where it has an own `reason`, offered otherwise. */
const editForm = chosenForm([["reason", armOf({
	offered: required(exactlyForm(false)),
	reason: required(sentenceForm)
})]], armOf({ offered: required(exactlyForm(true)) }));
/**
* The parts of one source answer: a list of one to `SOURCE_PART_LIMIT` parts, each a readable part or, where it has an
* own `unavailable`, the engine's sentence, with `statement` only `true`; each id a sentence no earlier part's id is.
* A fresh form for each answer, since it holds the ids it has read.
*/
function partListForm() {
	const ids = /* @__PURE__ */ new Set();
	const idForm = (value, pointer, out) => {
		if (!isSentence(value) || ids.has(value)) {
			refuse$1(out, pointer);
			return;
		}
		ids.add(value);
	};
	const partForm = chosenForm([["unavailable", armOf({
		id: required(idForm),
		label: required(sentenceForm),
		unavailable: required(sentenceForm),
		statement: optional(exactlyForm(true))
	})]], armOf({
		id: required(idForm),
		label: required(sentenceForm),
		text: required(filledForm),
		language: required(sentenceForm),
		form: required(wordForm(SOURCE_FORMS)),
		origin: required(wordForm(SOURCE_ORIGINS)),
		truncated: optional(recordForm({
			limit: required(countForm),
			reason: required(sentenceForm)
		})),
		edit: optional(editForm)
	}));
	return guarded$1((value, pointer, out) => {
		let empty = false;
		listForm(partForm, 8, true, (length) => {
			empty = length === 0;
		})(value, pointer, out);
		if (empty) refuse$1(out, pointer);
	});
}
/**
* The path a source answer names: a list of text exactly the request's `expected` path, its length refused at the list
* before any segment is read, and a segment other than the request's refused at its index.
*/
function echoedPathForm(expected) {
	return guarded$1((value, pointer, out) => {
		const segments = new Map(expected.map((segment, index) => [pointerTo(pointer, index), segment]));
		let echoed = true;
		const segmentForm = (segment, at, into) => {
			if (echoed && segment !== segments.get(at)) refuse$1(into, at);
		};
		treeListForm(segmentForm, ANSWER_LIST_MAX.path, (length) => {
			if (length === expected.length) return;
			echoed = false;
			refuse$1(out, pointer);
		})(value, pointer, out);
	});
}
/**
* Every way `answer`, what an `objects.source` call answered `request`, is not the SDK's closed source document, as `source-answer-unreadable` at a pointer into the answer: a plain record of exactly `path`, the
* request's path segment by segment (`echoedPathForm`), `kind`, the request's kind, and `parts` (`partListForm`). An
* optional member present as an own `undefined` reads as absent, as does a member of another form of a part; a getter
* is refused, never called, an inherited property is never read, and no refusal carries a value. A reading that
* throws, a revoked Proxy or a trap that throws, is refused at the pointer being read, so this never throws.
*/
function sourceAnswerRefusals(request, answer) {
	const out = {
		rule: "source-answer-unreadable",
		list: []
	};
	recordForm({
		path: required(echoedPathForm(request.path)),
		kind: required(exactlyForm(request.kind)),
		parts: required(partListForm())
	})(answer, "", out);
	return out.list;
}
/**
* `answer`, what an `objects.source` call answered `request`, read against the SDK's closed source document
* (`sourceAnswerRefusals`): the answer itself, typed as `ObjectSourceDocument`, where nothing is refused, and the
* refusals otherwise. A text past `SOURCE_CHARACTER_LIMIT` is read, not refused: `boundSourceAnswer` cuts it. Never
* throws.
*/
function checkSourceAnswer(request, answer) {
	return checked(answer, sourceAnswerRefusals(request, answer));
}
/** A measure, a time, a ratio or a rate: a finite non-negative number, as an execute answer's execution time is read. */
const measureForm = (value, pointer, out) => {
	if (typeof value !== "number" || !Number.isFinite(value) || value < 0) refuse$1(out, pointer);
};
/** A date: a `Date` whose time is a number, as the value codec reads one (its `ts` tag). */
const dateForm = guarded$1((value, pointer, out) => {
	if (!(value instanceof Date) || Number.isNaN(value.getTime())) refuse$1(out, pointer);
});
/** A session's id: a count or text. */
const pidForm = (value, pointer, out) => {
	if (typeof value !== "string" && !isCount(value)) refuse$1(out, pointer);
};
/** The SDK's `SessionActivity`, one entry per word, so a word added to the type fails typecheck here until it is read. */
const ACTIVITIES = Object.freeze({
	active: true,
	idle: true,
	"idle-in-transaction": true,
	waiting: true,
	other: true
});
/** A session's activity: one word of the SDK's `SessionActivity`. */
const activityForm = (value, pointer, out) => {
	if (typeof value !== "string" || !Object.hasOwn(ACTIVITIES, value)) refuse$1(out, pointer);
};
/** A closed list of `item`, at most `bound` long (`listForm`), as every list of a monitoring or maintenance answer. */
function closedListForm(item, bound) {
	return listForm(item, bound, true);
}
/** An overview metric's unit and status: the vocabularies of the SDK's `OverviewMetric`. */
const METRIC_UNITS = Object.freeze({
	count: true,
	"per-second": true,
	bytes: true,
	percent: true,
	milliseconds: true
});
const METRIC_STATUSES = Object.freeze({
	ok: true,
	warning: true,
	critical: true
});
/** Filled text (`filledForm`) at most `bound` long. */
function shortTextForm(bound) {
	return (value, pointer, out) => {
		if (typeof value !== "string" || value.trim() === "" || value.length > bound) refuse$1(out, pointer);
	};
}
/** An overview metric's id: lower-case letters, digits and single hyphens, beginning with a letter. */
const METRIC_ID = /^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/;
/**
* An overview's metrics, the SDK's `OverviewMetric` each, at most `ANSWER_LIST_MAX.metrics`: an id no earlier metric
* has, refused at the later metric's id, a finite number or a short text, and a unit beside a number alone, refused at
* `unit` otherwise.
*/
const metricListForm = (value, pointer, out) => {
	const seen = /* @__PURE__ */ new Set();
	closedListForm(guarded$1((metric, at, into) => {
		let figure;
		let unit;
		recordForm({
			id: required((read, idAt, found) => {
				if (!(typeof read === "string" && read.length <= OVERVIEW_METRIC_TEXT_MAX.id && METRIC_ID.test(read)) || seen.has(read)) refuse$1(found, idAt);
				else seen.add(read);
			}),
			label: required(shortTextForm(OVERVIEW_METRIC_TEXT_MAX.label)),
			value: required((read, valueAt, found) => {
				figure = read;
				if (typeof read === "number") {
					if (!Number.isFinite(read)) refuse$1(found, valueAt);
				} else shortTextForm(OVERVIEW_METRIC_TEXT_MAX.value)(read, valueAt, found);
			}),
			unit: optional((read, unitAt, found) => {
				unit = read;
				wordForm(METRIC_UNITS)(read, unitAt, found);
			}),
			status: optional(wordForm(METRIC_STATUSES)),
			detail: optional(shortTextForm(OVERVIEW_METRIC_TEXT_MAX.detail))
		})(metric, at, into);
		if (typeof figure === "string" && typeof unit === "string" && Object.hasOwn(METRIC_UNITS, unit)) refuse$1(into, pointerTo(at, "unit"));
	}), ANSWER_LIST_MAX.metrics)(value, pointer, out);
};
/** The SDK's `DatabaseOverview`. */
const overviewForm = recordForm({
	version: required(textForm),
	uptime: required(textForm),
	startTime: optional(dateForm),
	activeConnections: optional(countForm),
	maxConnections: required(countForm),
	databaseSize: required(textForm),
	databaseSizeBytes: optional(countForm),
	tableCount: required(countForm),
	tableCountSampledFrom: optional(textForm),
	indexCount: required(countForm),
	metrics: optional(metricListForm)
});
/** The SDK's `PerformanceMetrics`. */
const performanceForm = recordForm({
	cacheHitRatio: optional(measureForm),
	cacheHitAdvice: optional(textForm),
	transactionsPerSecond: optional(measureForm),
	queriesPerSecond: optional(measureForm),
	bufferPoolUsage: optional(measureForm),
	deadlocks: optional(countForm),
	checkpointWriteTime: optional(textForm)
});
/** The SDK's `SlowQueryStats`. */
const slowQueryStatsForm = recordForm({
	queryId: optional(textForm),
	query: required(textForm),
	calls: required(countForm),
	totalTime: required(measureForm),
	avgTime: required(measureForm),
	minTime: optional(measureForm),
	maxTime: optional(measureForm),
	rows: required(countForm),
	sharedBlksHit: optional(countForm),
	sharedBlksRead: optional(countForm)
});
/** The SDK's `ActiveSessionDetails`. */
const sessionDetailsForm = recordForm({
	pid: required(pidForm),
	user: required(textForm),
	database: required(textForm),
	applicationName: optional(textForm),
	clientAddr: optional(textForm),
	state: required(textForm),
	activity: optional(activityForm),
	query: required(textForm),
	queryStart: optional(dateForm),
	duration: required(textForm),
	durationMs: required(measureForm),
	waitEventType: optional(textForm),
	waitEvent: optional(textForm),
	blocked: optional(flagForm),
	terminable: optional(flagForm)
});
/** The SDK's `TableStats`. */
const tableStatsForm = recordForm({
	schemaName: required(textForm),
	tableName: required(textForm),
	rowCount: optional(countForm),
	liveRowCount: optional(countForm),
	deadRowCount: optional(countForm),
	tableSize: optional(textForm),
	tableSizeBytes: optional(countForm),
	indexSize: optional(textForm),
	indexSizeBytes: optional(countForm),
	totalSize: required(textForm),
	totalSizeBytes: required(countForm),
	lastVacuum: optional(dateForm),
	lastAnalyze: optional(dateForm),
	bloatRatio: optional(measureForm)
});
/** The SDK's `IndexStats`. */
const indexStatsForm = recordForm({
	schemaName: required(textForm),
	tableName: required(textForm),
	indexName: required(textForm),
	indexType: optional(textForm),
	columns: required(closedListForm(textForm, ANSWER_LIST_MAX.columns)),
	isUnique: required(flagForm),
	isPrimary: required(flagForm),
	indexSize: required(textForm),
	indexSizeBytes: optional(countForm),
	scans: required(countForm),
	usageRatio: optional(measureForm)
});
/** The SDK's `StorageStats`. */
const storageStatsForm = recordForm({
	name: required(textForm),
	location: optional(textForm),
	size: required(textForm),
	sizeBytes: required(countForm),
	usagePercent: optional(measureForm),
	walSize: optional(textForm),
	walSizeBytes: optional(countForm)
});
/** The form of an answer to a request whose panel is outside the vocabulary: refused at the top level, whatever it is. */
const unknownPanelForm = (_value, pointer, out) => {
	refuse$1(out, pointer);
};
/**
* The form of the answer to `request`: a closed record of the request's panel alone, holding that panel's member, the
* slow queries and the sessions at most the request's `limit` long. A panel outside the vocabulary has no form, and an
* answer to it is refused at the top level (`unknownPanelForm`).
*/
function panelAnswerForm(request) {
	switch (request.panel) {
		case "overview": return recordForm({ overview: required(overviewForm) });
		case "performance": return recordForm({ performance: required(performanceForm) });
		case "slowQueries": return recordForm({ slowQueries: required(closedListForm(slowQueryStatsForm, request.limit)) });
		case "activeSessions": return recordForm({ activeSessions: required(closedListForm(sessionDetailsForm, request.limit)) });
		case "tables": return recordForm({ tables: required(closedListForm(tableStatsForm, ANSWER_LIST_MAX.tables)) });
		case "indexes": return recordForm({ indexes: required(closedListForm(indexStatsForm, ANSWER_LIST_MAX.indexes)) });
		case "storage": return recordForm({ storage: required(closedListForm(storageStatsForm, ANSWER_LIST_MAX.storage)) });
		default: return unknownPanelForm;
	}
}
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
function checkPanelAnswer(request, answer) {
	const out = {
		rule: "panel-answer-unreadable",
		list: []
	};
	panelAnswerForm(request)(answer, "", out);
	return checked(answer, out.list);
}
const poolStatsForm = recordForm({
	total: required(countForm),
	idle: required(countForm),
	active: required(countForm),
	waiting: required(countForm),
	max: optional(countForm)
});
/**
* `answer`, what a `monitoring.poolStats` call answered, read as the SDK's `PoolStats` closed, every member a count:
* the answer itself, typed, where nothing is refused, and its refusals as `pool-stats-answer-unreadable` otherwise.
* Never throws.
*/
function checkPoolStatsAnswer(answer) {
	const out = {
		rule: "pool-stats-answer-unreadable",
		list: []
	};
	poolStatsForm(answer, "", out);
	return checked(answer, out.list);
}
const healthForm = recordForm({
	activeConnections: optional(countForm),
	databaseSize: required(textForm),
	cacheHitRatio: required(textForm),
	slowQueries: required(closedListForm(recordForm({
		query: required(textForm),
		calls: required(countForm),
		avgTime: required(textForm)
	}), ANSWER_LIST_MAX.slowQueries)),
	activeSessions: required(closedListForm(recordForm({
		pid: required(pidForm),
		user: required(textForm),
		database: required(textForm),
		state: required(textForm),
		query: required(textForm),
		duration: required(textForm)
	}), ANSWER_LIST_MAX.activeSessions)),
	uptime: optional(textForm),
	description: optional(textForm),
	roundTripMs: optional(countForm)
});
/**
* `answer`, what a `health` call answered, read as the SDK's `HealthInfo` closed, its slow queries and its sessions
* closed too: the answer itself, typed, where nothing is refused, and its refusals as `health-answer-unreadable`
* otherwise. Never throws.
*/
function checkHealthAnswer(answer) {
	const out = {
		rule: "health-answer-unreadable",
		list: []
	};
	healthForm(answer, "", out);
	return checked(answer, out.list);
}
/**
* A maintenance run's row: a plain record, refused at its pointer otherwise, whose every own key is read in the row's
* order. An accessor is refused at its pointer, a value `undefined` reads as absent, as the value codec leaves it out of
* a record, a key outside `fields` is refused by name where the answer's fields were read, and a value the value codec
* refuses (`encodeValue`, the codec's own definition of its domain) is refused at its pointer. The codec reads a cell's
* nested records by their members, as it reads every value it writes.
*/
function rowForm(fields) {
	return guarded$1((row, pointer, out) => {
		if (!isPlainRecord(row)) {
			refuse$1(out, pointer);
			return;
		}
		for (const key of Object.getOwnPropertyNames(row)) {
			const at = pointerTo(pointer, key);
			const read = readAt(row, key, at, out);
			if (read === void 0) continue;
			if (read.kind !== "data") {
				refuse$1(out, at);
				continue;
			}
			if (read.value === void 0) continue;
			if (fields !== void 0 && !fields.has(key)) refuse$1(out, at, key);
			try {
				encodeValue(read.value);
			} catch {
				refuse$1(out, at);
			}
		}
	});
}
/**
* `answer`, what a `maintenance.run` call answered, read as the SDK's `MaintenanceRunAnswer` closed: the answer itself,
* typed, where nothing is refused, and its refusals as `maintenance-run-answer-unreadable` otherwise. Its members are
* read in the answer's order, its rows last: rows with no fields are refused at `/fields`, unless the fields were
* already refused there, behind an accessor, so a member is refused once, and each row is read (`rowForm`) against the
* answer's fields where they were read whole as a list of text, since a key can be named outside them only then. Never
* throws.
*/
function checkMaintenanceRunAnswer(answer) {
	const out = {
		rule: "maintenance-run-answer-unreadable",
		list: []
	};
	const read = { fieldsRead: true };
	recordForm({
		success: required(flagForm),
		executionTime: required(measureForm),
		message: required(textForm),
		rows: optional((value, pointer) => {
			read.rows = {
				value,
				pointer
			};
		}),
		fields: optional((value, pointer, into) => {
			const names = /* @__PURE__ */ new Set();
			const before = into.list.length;
			const field = (name, at, inner) => {
				textForm(name, at, inner);
				if (typeof name === "string") names.add(name);
			};
			closedListForm(field, ANSWER_LIST_MAX.fields)(value, pointer, into);
			read.fields = names;
			read.fieldsRead = into.list.length === before;
		})
	})(answer, "", out);
	if (read.rows !== void 0) {
		if (read.fields === void 0 && !out.list.some((refusal) => refusal.pointer === "/fields")) refuse$1(out, "/fields");
		closedListForm(rowForm(read.fieldsRead ? read.fields : void 0), ANSWER_LIST_MAX.rows)(read.rows.value, read.rows.pointer, out);
	}
	return checked(answer, out.list);
}
const previewForm = recordForm({
	summary: required(textForm),
	facts: required(closedListForm(recordForm({
		label: required(textForm),
		value: required(textForm)
	}), ANSWER_LIST_MAX.facts)),
	refusal: optional(textForm),
	note: optional(textForm)
});
/**
* `answer`, what a `maintenance.preview` call answered, read as the SDK's `MaintenancePreview` closed, its facts closed
* too: the answer itself, typed, where nothing is refused, and its refusals as `maintenance-preview-answer-unreadable`
* otherwise. Never throws.
*/
function checkMaintenancePreviewAnswer(answer) {
	const out = {
		rule: "maintenance-preview-answer-unreadable",
		list: []
	};
	previewForm(answer, "", out);
	return checked(answer, out.list);
}
/** The two outcomes an end of scope answers. */
const OPEN_TRANSACTIONS = Object.freeze({
	none: true,
	"rolled-back": true
});
/** The states a session can be in after a statement, a key per word, so a word added to them fails typecheck here. */
const SESSION_STATE_WORDS = Object.freeze({
	"in-transaction": true,
	"not-in-transaction": true,
	unknown: true
});
const sourceEndForm = recordForm({
	rowCount: optional(countForm),
	warnings: optional(warningListForm),
	laterResults: optional(countForm),
	boundApplied: optional(statedForm),
	sessionState: optional(wordForm(SESSION_STATE_WORDS))
});
/**
* `answer`, what a result source answered to its close, read as nothing or as the SDK's `SourceEnd` closed, its counts
* and its warnings held to what an execute answer's are, its bound true where it states one and its session state one of
* `SESSION_STATES`: the answer itself, typed, where nothing is refused, and its refusals as `close-answer-unreadable`
* otherwise. Never throws.
*/
function checkSourceEnd(answer) {
	const out = {
		rule: "close-answer-unreadable",
		list: []
	};
	if (answer !== void 0) sourceEndForm(answer, "", out);
	return checked(answer, out.list);
}
const cancelForm = recordForm({ cancelled: required(flagForm) });
/**
* `answer`, what a `console.cancel` call answered, read as the SDK's `CancelAnswer` closed, its `cancelled` a boolean:
* the answer itself, typed, where nothing is refused, and its refusals as `cancel-answer-unreadable` otherwise. Never
* throws.
*/
function checkCancelAnswer(answer) {
	const out = {
		rule: "cancel-answer-unreadable",
		list: []
	};
	cancelForm(answer, "", out);
	return checked(answer, out.list);
}
const endScopeForm = recordForm({ openTransaction: required(wordForm(OPEN_TRANSACTIONS)) });
/**
* `answer`, what a `console.endScope` call answered, read as the SDK's `EndScopeAnswer` closed, its `openTransaction`
* `none` or `rolled-back`: the answer itself, typed, where nothing is refused, and its refusals as
* `end-scope-answer-unreadable` otherwise. Never throws.
*/
function checkEndScopeAnswer(answer) {
	const out = {
		rule: "end-scope-answer-unreadable",
		list: []
	};
	endScopeForm(answer, "", out);
	return checked(answer, out.list);
}
/**
* The most characters an opaque key scan cursor holds: 2^17, which is 128 KiB of ASCII on the wire, so a package can
* refuse to write a cursor Studio would refuse. It can be raised later, never lowered.
*/
const KEY_SCAN_OPAQUE_CURSOR_MAX_LENGTH = 131072;
/**
* The cursor spellings a key scan shape states, each one reading of a string. `decimal`: one or more ASCII digits.
* `opaque`: 1 to `KEY_SCAN_OPAQUE_CURSOR_MAX_LENGTH` characters, each of `A-Z`, `a-z`, `0-9`, `_`, `-` and `:` (the
* base64url alphabet and a field separator), its length read before its characters, which one anchored class reads.
* Under both, `"0"` starts a walk and ends one.
*
* Studio reads an opaque cursor no further than this: it never parses, trims, normalises or re-encodes it, and the
* cursor a page answers is sent back byte for byte as the next request's. It crosses the browser on the way, so the
* package reads a returned cursor as untrusted input: it parses it itself, refuses one it did not write, takes the
* walk's scope from the request's pattern on every page and never from the cursor, applies its own rules of which keys
* it shows to every page whatever the cursor names, and never answers `"0"` for anything but the end of the walk.
*/
const KEY_SCAN_CURSORS = Object.freeze({
	decimal: (cursor) => /^[0-9]+$/.test(cursor),
	opaque: (cursor) => cursor.length <= 131072 && /^[A-Za-z0-9_:-]+$/.test(cursor)
});
/**
* Whether `cursor` is a cursor in `shape`'s spelling (`KEY_SCAN_CURSORS`), the one reading of a key scan cursor that
* `checkKeyScanRequest` and `checkKeyScanAnswer` share, and that a caller of the session reads to refuse a cursor in
* its own words before the call.
*/
function isKeyScanCursor(shape, cursor) {
	return typeof cursor === "string" && KEY_SCAN_CURSORS[shape.cursor](cursor);
}
/** The most UTF-16 code units a key's descriptor holds: a short word for a cell, such as a type or a time left. */
const KEY_DESCRIPTOR_LIMIT = 64;
/** A control character, C0, DEL or C1, which no key descriptor holds. */
const CONTROL_CHARACTER = /[\u0000-\u001f\u007f-\u009f]/;
/** The scopes a key scan page's read outcome may name; complete is not one, since absence claims nothing. */
const READ_OUTCOME_SCOPES = Object.freeze({
	incomplete: true,
	unknown: true
});
/**
* Every way `answer`, what an `objects.keyScan` call answered `request` under `shape`, the key scan shape of the
* session's engine, is not readable, as `key-scan-answer-unreadable` at a pointer into the answer: a
* closed record of the SDK's `KeyScanAnswer`; `keys` a list of at most the request's count, or under the shape's
* `count: "hint"` at most `ANSWER_LIST_MAX.keys`, each filled, well-formed text no earlier key is, beginning with the
* request's pattern where one was sent under the shape's `prefix` pattern (under `glob` the engine matched, and the
* host does not hold a key to the pattern); `cursor` in the shape's spelling
* (`isKeyScanCursor`); `types` a plain record whose every own key is an answered key and every value, an own data
* property, filled, well-formed text of at most `KEY_DESCRIPTOR_LIMIT` code units holding no control character, any
* refusal of it pointed at `/types`, never at a key, and its keys held to the answered ones only where every key was
* read; `total` 0 under the shape's `none` and a count under `database` and `walk`; `clustered` an optional boolean
* under `database`, and a member a page under any other total cannot have, refused by name; `skipped` a positive count and
* a sentence; `readOutcome` a scope of `incomplete` or `unknown`, a sentence and at most `ANSWER_LIST_MAX.provenLoss`
* sentences; and the UTF-8 bytes of every text read, keys, descriptors, folders and sentences, at most
* `PAGE_MAX_BYTES`, refused at the answer. A page of a walk of keys has no `prefixes`, refused by name. A page of a
* request that asks for a level is held to that level, with `p` the request's pattern or `""` and `s` the shape's
* separator: each key also holds no `s` after `p` (a key equal to `p` is a folder marker); `prefixes` is a list of at
* most the request's count, each well-formed text no earlier folder is, beginning with `p` and ending at the first `s`
* found from the end of `p`; and keys and folders together are at most the request's count, refused at the answer. A
* row may be both a key and a folder. A getter is refused, never called, an inherited property is never read, and no
* refusal carries a value. A reading that throws is refused at the pointer being read, so this never throws.
*/
function keyScanAnswerRefusals(request, shape, answer) {
	const out = {
		rule: "key-scan-answer-unreadable",
		list: []
	};
	const answered = /* @__PURE__ */ new Set();
	const described = [];
	let bytes = 0;
	const measured = (text) => {
		bytes += utf8Length(text);
	};
	const pattern = request.pattern ?? "";
	const level = request.level === true;
	const { separator } = shape;
	const prefixed = shape.pattern === "prefix";
	const keyForm = (value, pointer, into) => {
		if (typeof value !== "string" || value === "" || !value.isWellFormed() || prefixed && !value.startsWith(pattern) || level && value.slice(pattern.length).includes(separator) || answered.has(value)) {
			refuse$1(into, pointer);
			return;
		}
		answered.add(value);
		measured(value);
	};
	const folders = /* @__PURE__ */ new Set();
	/** Whether `folder` ends at the first separator found from the end of the pattern, so it is one level deeper. */
	const oneLevelDeeper = (folder) => {
		const first = folder.indexOf(separator, pattern.length);
		return first !== -1 && first === folder.length - separator.length;
	};
	const prefixForm = (value, pointer, into) => {
		if (typeof value !== "string" || !value.isWellFormed() || !value.startsWith(pattern) || !oneLevelDeeper(value) || folders.has(value)) {
			refuse$1(into, pointer);
			return;
		}
		folders.add(value);
		measured(value);
	};
	let typesRefused = false;
	/** Whether `value` is a plain record of descriptors, each an own data property; a reading may throw. */
	const typesReadable = (value) => {
		if (!isPlainRecord(value)) return false;
		let readable = true;
		for (const key of Object.getOwnPropertyNames(value)) {
			const read = readOwn(value, key);
			const descriptor = read.kind === "data" ? read.value : void 0;
			if (typeof descriptor !== "string" || descriptor === "" || descriptor.length > KEY_DESCRIPTOR_LIMIT || !descriptor.isWellFormed() || CONTROL_CHARACTER.test(descriptor)) {
				readable = false;
				continue;
			}
			described.push(key);
			measured(key);
			measured(descriptor);
		}
		return readable;
	};
	const typesForm = (value, pointer, into) => {
		let readable = false;
		try {
			readable = typesReadable(value);
		} catch {
			readable = false;
		}
		if (readable) return;
		typesRefused = true;
		refuse$1(into, pointer);
	};
	const measuredSentence = (value, pointer, into) => {
		if (!isSentence(value)) refuse$1(into, pointer);
		else measured(value);
	};
	const { prefixes, clustered, ...keyPage } = {
		keys: required(listForm(keyForm, shape.count === "hint" ? ANSWER_LIST_MAX.keys : request.count, true)),
		prefixes: optional(listForm(prefixForm, request.count, true)),
		cursor: required((value, pointer, into) => {
			if (!isKeyScanCursor(shape, value)) refuse$1(into, pointer);
		}),
		types: required(typesForm),
		total: required(shape.totalScope === "none" ? exactlyForm(0) : countForm),
		clustered: optional(flagForm),
		skipped: optional(recordForm({
			count: required((value, pointer, into) => {
				if (!isCount(value) || value === 0) refuse$1(into, pointer);
			}),
			reason: required(measuredSentence)
		})),
		readOutcome: optional(recordForm({
			scope: required(wordForm(READ_OUTCOME_SCOPES)),
			endReason: required(measuredSentence),
			provenLoss: optional(listForm(measuredSentence, ANSWER_LIST_MAX.provenLoss, true))
		}))
	};
	const counted = shape.totalScope === "database" ? {
		...keyPage,
		clustered
	} : keyPage;
	closedForm(level ? {
		...counted,
		prefixes: required(prefixes.optional)
	} : counted, [])(answer, "", out);
	if (level && answered.size + folders.size > request.count) refuse$1(out, "");
	if (!out.list.some(({ pointer }) => pointer === "/keys" || pointer.startsWith("/keys/")) && !typesRefused && described.some((key) => !answered.has(key))) refuse$1(out, "/types");
	if (bytes > 33554432) refuse$1(out, "");
	return out.list;
}
/**
* `answer`, what an `objects.keyScan` call answered `request` under `shape`, read against its request and the shape
* (`keyScanAnswerRefusals`): the answer itself, typed as `KeyScanAnswer`, where nothing is refused, and the refusals
* otherwise. Never throws.
*/
function checkKeyScanAnswer(request, shape, answer) {
	return checked(answer, keyScanAnswerRefusals(request, shape, answer));
}
/**
* The bytes of a range of exactly `expected`, copied into `keep` as a plain `Uint8Array` over memory of its own. A value
* that is no `Uint8Array` is refused at its pointer, and one of another count there with both counts, before anything
* is copied: a detached buffer holds none, and a resizable one the bytes it holds now. The copy is counted too, since
* another thread may grow a shared buffer between the two.
*/
function rangeForm(expected, keep) {
	return (value, pointer, out) => {
		if (!isBytes(value)) {
			refuse$1(out, pointer);
			return;
		}
		let size = bytesLength(value);
		if (size === expected) {
			const copy = new Uint8Array(value);
			size = copy.length;
			if (size === expected) {
				keep(copy);
				return;
			}
		}
		out.list.push({
			rule: out.rule,
			pointer,
			limit: expected,
			size
		});
	};
}
/**
* A read answer's form: `changed`, exactly true, where it has one, the range's bytes otherwise, each handed to `keep` by
* its key. A range no request may ask for has no answer, so any is refused.
*/
function contentReadForm(request, keep) {
	const admitted = contentRequestFaults(request).length === 0;
	const none = (_value, pointer, out) => refuse$1(out, pointer);
	const changedForm = (value, pointer, out) => {
		exactlyForm(true)(value, pointer, out);
		keep("changed", value);
	};
	return chosenForm([["changed", armOf({ changed: required(admitted ? changedForm : none) })]], armOf({ bytes: required(admitted ? rangeForm(contentRangeBytes(request), (bytes) => keep("bytes", bytes)) : none) }));
}
/** A text of a stat answer: 1 to `max` UTF-16 code units. */
function contentTextForm(max) {
	return (value, pointer, out) => {
		if (!isContentText(value, max)) refuse$1(out, pointer);
	};
}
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
function checkContentAnswer(request, answer) {
	const out = {
		rule: "content-answer-unreadable",
		list: []
	};
	const copy = {};
	const kept = (key, form) => required((value, pointer, into) => {
		form(value, pointer, into);
		copy[key] = value;
	});
	(request.action === "read" ? contentReadForm(request, (key, value) => {
		copy[key] = value;
	}) : chosenForm([["unavailable", armOf({ unavailable: kept("unavailable", sentenceForm) })]], armOf({
		size: kept("size", countForm),
		revision: kept("revision", contentTextForm(CONTENT_TEXT_MAX.revision)),
		fileName: kept("fileName", contentTextForm(CONTENT_TEXT_MAX.fileName)),
		mediaType: kept("mediaType", (value, pointer, into) => {
			if (value !== null) contentTextForm(CONTENT_TEXT_MAX.mediaType)(value, pointer, into);
		})
	})))(answer, "", out);
	return checked(Object.freeze(copy), out.list);
}
/** A sentence of an upload answer: a text within its `UPLOAD_TEXT_MAX` that is not blank. */
const uploadSentenceForm = (value, pointer, out) => {
	if (!isUploadText(value, UPLOAD_TEXT_MAX.sentence) || value.trim() === "") refuse$1(out, pointer);
};
/** A text of an upload answer: 1 to `max` UTF-16 code units. */
function uploadTextForm(max) {
	return (value, pointer, out) => {
		if (!isUploadText(value, max)) refuse$1(out, pointer);
	};
}
/** The required member `key`, read as `form`, its value then kept in `copy`. */
function keptIn(copy, key, form) {
	return required((value, pointer, out) => {
		form(value, pointer, out);
		copy[key] = value;
	});
}
/** What a look found there, null for nothing, kept in `copy` as a frozen record of its own. */
function uploadThereForm(copy) {
	return (value, pointer, out) => {
		if (value === null) {
			copy.there = null;
			return;
		}
		const there = {};
		recordForm({
			size: keptIn(there, "size", countForm),
			revision: keptIn(there, "revision", uploadTextForm(UPLOAD_TEXT_MAX.revision)),
			replaced: keptIn(there, "replaced", uploadSentenceForm)
		})(value, pointer, out);
		copy.there = Object.freeze(there);
	};
}
/** The arm of an answer that says the target is not what its request expects: `changed`, exactly true. */
function uploadChangedArm(copy) {
	return ["changed", armOf({ changed: keptIn(copy, "changed", exactlyForm(true)) })];
}
/**
* What a write that put `put` bytes answers: `changed`; or `unconfirmed`, a sentence; or the size of the object, exactly
* those bytes, another count
* refused with both, and its notices, a closed list kept as a frozen list of its own. A request that states no count,
* which no host sends, has no size to be done with.
*/
function uploadDoneForm(copy, put) {
	const notices = [];
	const size = (value, pointer, out) => {
		if (put === void 0 || !isCount(value)) refuse$1(out, pointer);
		else if (value !== put) out.list.push({
			rule: out.rule,
			pointer,
			limit: put,
			size: value
		});
	};
	const notice = (value, pointer, out) => {
		uploadSentenceForm(value, pointer, out);
		notices.push(value);
	};
	return chosenForm([uploadChangedArm(copy), ["unconfirmed", armOf({ unconfirmed: keptIn(copy, "unconfirmed", uploadSentenceForm) })]], armOf({
		size: keptIn(copy, "size", size),
		notices: required((value, pointer, out) => {
			listForm(notice, 16, true)(value, pointer, out);
			copy.notices = Object.freeze(notices);
		})
	}));
}
/** The form of the answer to `request`, an upload request, by its action, its values kept in `copy`. */
function uploadAnswerForm(request, copy) {
	switch (request.action) {
		case "look": return chosenForm([["refused", armOf({ refused: keptIn(copy, "refused", uploadSentenceForm) })]], armOf({ there: required(uploadThereForm(copy)) }));
		case "whole": return uploadDoneForm(copy, uploadBytesLength(request.bytes));
		case "begin": return chosenForm([uploadChangedArm(copy)], armOf({ upload: keptIn(copy, "upload", uploadTextForm(UPLOAD_TEXT_MAX.upload)) }));
		case "part": return recordForm({ receipt: keptIn(copy, "receipt", uploadTextForm(UPLOAD_TEXT_MAX.receipt)) });
		case "finish": return uploadDoneForm(copy, request.size);
		case "abort": return recordForm({ aborted: keptIn(copy, "aborted", exactlyForm(true)) });
	}
}
/** The rule an answer to each action is refused by, what its request may have done to the server all the same. */
const UPLOAD_ANSWER_RULES = Object.freeze({
	look: "upload-answer-unreadable",
	whole: "upload-write-answer-unreadable",
	begin: "upload-begin-answer-unreadable",
	part: "upload-answer-unreadable",
	finish: "upload-write-answer-unreadable",
	abort: "upload-answer-unreadable"
});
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
function checkUploadAnswer(request, answer) {
	const out = {
		rule: UPLOAD_ANSWER_RULES[request.action],
		list: []
	};
	const copy = {};
	uploadAnswerForm(request, copy)(answer, "", out);
	return checked(Object.freeze(copy), out.list);
}
/**
* The most columns an agent reading answers: room for a curated reading's own result, whose columns its package fixes,
* far past the widest one written so far.
*/
const AGENT_READING_COLUMNS_MAX = 256;
/** The kinds of an agent reading answer, the SDK's `AgentReadingAnswer` arms. */
const AGENT_READING_KINDS = Object.freeze({
	rows: true,
	refused: true,
	"over-ceiling": true
});
/** An agent reading answer that holds more rows than its request's `maxRows`, as Studio reads one: frozen. */
const OVER_CEILING = Object.freeze({ kind: "over-ceiling" });
/**
* An agent reading answer's columns, a closed list of at most `AGENT_READING_COLUMNS_MAX` (`listForm`), each the SDK's
* `Column` closed: a name that is text, not empty and no earlier column's, refused at the name's pointer otherwise; a
* type that is text; a vector shape read as `vectorShapeForm`. `counted` is told the list's length within its bound. A
* fresh form for each answer, since it holds the names it has read.
*/
function readingColumnsForm(counted) {
	const seen = /* @__PURE__ */ new Set();
	return listForm(recordForm({
		name: required((value, pointer, out) => {
			if (typeof value !== "string" || value === "" || seen.has(value)) refuse$1(out, pointer);
			else seen.add(value);
		}),
		type: optional(textForm),
		vector: optional(vectorShapeForm)
	}), 256, true, counted);
}
/**
* An agent reading answer's row: an own data array, refused at its pointer otherwise, of exactly `columns` cells, its
* length read once and refused at the row where it is no count or another number, before any cell is read; then each
* cell in order, a hole or an accessor refused at its index, and a value the value codec refuses (`encodeValue`, the
* codec's own definition of its domain) refused there; and no own key but its indexes and `length`, any other refused
* by name.
*/
function readingRowForm(columns) {
	return guarded$1((value, pointer, out) => {
		if (!Array.isArray(value)) {
			refuse$1(out, pointer);
			return;
		}
		const cells = value;
		const length = lengthOf(cells, pointer, out);
		if (length === void 0) return;
		if (length !== columns) {
			refuse$1(out, pointer);
			return;
		}
		for (let index = 0; index < length; index++) {
			const at = pointerTo(pointer, index);
			const read = readAt(cells, String(index), at, out);
			if (read === void 0) continue;
			if (read.kind !== "data") {
				refuse$1(out, at);
				continue;
			}
			try {
				encodeValue(read.value);
			} catch {
				refuse$1(out, at);
			}
		}
		for (const key of Object.getOwnPropertyNames(cells)) if (key !== "length" && !isIndexOf$1(key, length)) refuse$1(out, pointerTo(pointer, key), key);
	});
}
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
function checkAgentReadingAnswer(reading, request, answer) {
	const out = {
		rule: "agent-reading-answer-unreadable",
		list: []
	};
	if (!isPlainRecord(answer)) {
		refuse$1(out, "");
		return checked(answer, out.list);
	}
	const kindRead = readAt(answer, "kind", "/kind", out);
	if (kindRead === void 0) return checked(answer, out.list);
	const kind = valueOf(kindRead);
	if (kindRead.kind !== "data" || typeof kind !== "string" || !Object.hasOwn(AGENT_READING_KINDS, kind)) {
		refuse$1(out, "/kind");
		return checked(answer, out.list);
	}
	if (kind === "over-ceiling") {
		recordForm({ kind: required(exactlyForm(kind)) })(answer, "", out);
		return checked(answer, out.list);
	}
	if (kind === "refused") {
		let declared;
		recordForm({
			kind: required(exactlyForm(kind)),
			code: required((value, pointer, into) => {
				declared = reading.refusals.find(({ code }) => code === value);
				if (declared === void 0) refuse$1(into, pointer);
			})
		})(answer, "", out);
		if (out.list.length > 0 || declared === void 0) return checked(answer, out.list);
		return {
			kind: "read",
			answer: Object.freeze({
				kind,
				code: declared.code,
				refusal: declared
			})
		};
	}
	let columns;
	let rows;
	recordForm({
		kind: required(exactlyForm(kind)),
		columns: required(readingColumnsForm((length) => {
			columns = length;
		})),
		rows: required((value) => {
			rows = { value };
		})
	})(answer, "", out);
	if (out.list.length > 0 || columns === void 0 || rows === void 0) return checked(answer, out.list);
	if (!Array.isArray(rows.value)) {
		refuse$1(out, "/rows");
		return checked(answer, out.list);
	}
	const list = rows.value;
	const length = lengthOf(list, "/rows", out);
	if (length === void 0) return checked(answer, out.list);
	if (length > request.maxRows) return {
		kind: "read",
		answer: OVER_CEILING
	};
	const row = readingRowForm(columns);
	for (let index = 0; index < length; index++) {
		const at = pointerTo("/rows", index);
		const read = readAt(list, String(index), at, out);
		if (read === void 0) continue;
		if (read.kind === "absent") {
			refuse$1(out, at);
			break;
		}
		if (read.kind === "data") row(read.value, at, out);
		else refuse$1(out, at);
	}
	for (const key of Object.getOwnPropertyNames(list)) if (key !== "length" && !isIndexOf$1(key, length)) refuse$1(out, pointerTo("/rows", key), key);
	return checked(answer, out.list);
}

// src/calls/refusals.ts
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
const CALL_REFUSAL_RULES = Object.freeze([
	/** A request field the session's execute does not honour; the pointer is into the request, `name` the field. */
	"request-field-not-honoured",
	/** A `scope` sent to a session that does not offer `console.endScope`; the pointer is into the request. */
	"request-scope-not-offered",
	/** A statement sent inside a transaction to a session that does not offer `console.transaction`; into the request. */
	"request-transaction-not-offered",
	/** A `scope` on a statement sent inside a transaction, which runs on the transaction's session; into the request. */
	"request-scope-in-transaction",
	/** A read-only execute sent to a session not opened under the read-only policy to be sent statements; into the request. */
	"request-read-only-not-opened",
	/** An execute without `readOnly` sent to a session opened under the read-only policy to be sent statements; into the request. */
	"request-read-only-missing",
	/** A maintenance operation the session's maintenance does not list; the pointer is into the request. */
	"request-operation-not-offered",
	/** A maintenance request field that names something sent empty; the pointer is into the request, `name` the field. */
	"request-field-empty",
	/** A maintenance run on a placement its operation's spec in the session's maintenance does not offer; into the request. */
	"request-placement-not-offered",
	/** A maintenance preview of an operation whose spec declares no preview on a row; the pointer is into the request. */
	"request-preview-not-offered",
	/** A monitoring panel the session's engine does not offer, or a request naming no panel; into the request. */
	"request-panel-not-offered",
	/**
	* A slow queries or active sessions panel request whose `limit` is not a whole number from 1 to its list's
	* `ANSWER_LIST_MAX` bound, or is absent or an accessor; the pointer is into the request, `name` the field.
	*/
	"request-limit-out-of-range",
	/**
	* A container path the session's object model does not state: a parent deeper than its container levels, or a
	* container no path shape of its levels admits; the pointer is into the request.
	*/
	"request-level-not-stated",
	/** An object kind the session's object model does not state; the pointer is into the request. */
	"request-kind-not-stated",
	/** An object kind the session's object model states without source, in a source request; into the request. */
	"request-source-not-stated",
	/**
	* An object kind the session's object model does not state accepts source edits, in an edit request; the pointer is
	* into the request.
	*/
	"request-edit-not-stated",
	/** An object kind the session's object model states without content, in a content request; into the request. */
	"request-content-not-stated",
	/**
	* A version in a stat request of a kind the session's object model states with content but without
	* `hasContentVersions`, whose package would answer the object as it is now; the pointer is into the request, `name`
	* the field.
	*/
	"request-content-version-not-stated",
	/**
	* A member of an object content request that is not what its action takes there: an action outside `CONTENT_ACTIONS`,
	* a version or a revision that is no text of 1 to its `CONTENT_TEXT_MAX`, a size or an offset that is no count, an
	* offset at or past the size, or a length that is no whole number from 1 to `CONTENT_CHUNK_MAX_BYTES`; the pointer is
	* into the request, `name` the field.
	*/
	"request-content-value-refused",
	/** An object kind the session's object model states takes no upload, in an upload request; into the request. */
	"request-upload-not-stated",
	/**
	* An action of an upload in parts, any but `look` and `whole`, for a kind whose `maxBytes` fits one part, whose
	* package answers none; the pointer is into the request, `name` the field.
	*/
	"request-upload-parts-not-stated",
	/**
	* A member of an object upload request that is not what its action takes there: an action outside `UPLOAD_ACTIONS`, an
	* `expected` of neither form, a text outside its `UPLOAD_TEXT_MAX`, bytes that are no `Uint8Array` of a fixed count or
	* of a count the action, the part or the kind does not take, a size one part holds or the kind does not take, a part
	* number past the last part of its size, receipts that are not one for each part of the size, or a key the action's
	* form does not state; the pointer is into the request,
	* `name` the field.
	*/
	"request-upload-value-refused",
	/**
	* An object path deeper than the session's object model admits for its kind, in a source request: past the deepest
	* container path plus the object's name, plus its parent's for an attached kind; the pointer is into the request.
	*/
	"request-path-not-admitted",
	/**
	* A key scan cursor that is not text in the spelling the session's engine's key scan shape states; the pointer is
	* into the request.
	*/
	"request-cursor-unreadable",
	/**
	* A key scan request that asks for one level of the key space, as anything but `true` or of an engine whose key scan
	* shape does not state levels; the pointer is into the request.
	*/
	"request-key-scan-level-not-stated",
	/**
	* A key scan request that names a numbered database, as anything but a non-negative safe integer or of an engine
	* whose key scan shape does not state `database`; the pointer is into the request.
	*/
	"request-key-scan-database-not-stated",
	/**
	* An agent reading request that names a reading the session's engine's statement language does not state: not text,
	* or no stated reading's id; the pointer is into the request.
	*/
	"request-reading-not-stated",
	/**
	* An agent reading request whose input has a key the reading states no field for; the pointer is into the request,
	* `name` the key.
	*/
	"request-input-key-not-stated",
	/**
	* An agent reading request whose input is no plain record, or one of whose fields is missing where the reading
	* requires it, behind an accessor, or not a value of the field's kind within its bound; the pointer is into the
	* request.
	*/
	"request-input-value-refused",
	/**
	* An agent reading request one of whose text fields holds a control character, a line or paragraph separator or a
	* bidi format character, which the reading's evidence event would store and the timeline's texts would show; the
	* pointer is into the request.
	*/
	"request-input-character-refused",
	/**
	* An agent reading asked on a session not opened under the read-only policy to be sent statements, the one session
	* a reading runs on, since its input is the model's and reaches the engine; the pointer is into the request.
	*/
	"request-reading-session-not-read-only",
	/** A facet the session's calls do not offer; the pointer is into the calls, `name` the facet's call name. */
	"facet-not-offered",
	/** A key a refinement cannot have; the pointer is into the refinement, `name` the key. */
	"refinement-key-unknown",
	/** A refinement value of the wrong type, an accessor or a repeated field; the pointer is into the refinement. */
	"refinement-unreadable",
	/** A refinement value that offers or honours more than the manifest declares; the pointer is into the refinement. */
	"refinement-widens",
	/**
	* A batch that is not a plain record of `rows` and `done`, both data, with nothing beside them but `newColumns` and
	* `nextRowBytes`, each as the SDK's `RowBatch` states it; the pointer is into the batch.
	*/
	"batch-malformed",
	/** A batch of more rows than it was asked for; the pointer is `/rows`, with the limit and the count. */
	"batch-over-rows",
	/**
	* A batch of more than one row and more bytes than it was asked for; the pointer is `/rows`, with the limit, and the
	* batch's size when every row was measured within the page's limit.
	*/
	"batch-over-bytes",
	/** A row that is not an array of one cell per column, the ones its batch adds among them; the pointer is the row's, into the batch. */
	"row-not-positional",
	/** A row larger than a whole page may hold; the pointer is the row's, with the page's bytes. */
	"row-over-page",
	/**
	* A batch of no row that says neither that the result is done nor the size of its next row, or that says that size
	* again; the pointer is the batch's own.
	*/
	"batch-empty-not-done",
	/** A call whose deadline had passed when it was to start; the pointer is into the call's context. */
	"call-deadline-passed",
	/** A call whose signal had aborted when it was to start; the pointer is into the call's context. */
	"call-signal-aborted",
	/**
	* A session state a transaction call or a statement sent inside the transaction answered that the host cannot read:
	* missing, outside the vocabulary or an accessor, a `stateReported` that is no boolean or answers another action
	* than begin, a key a transaction answer cannot have (`name` the key), or no record at all; the pointer is into the
	* answer.
	*/
	"transaction-answer-unreadable",
	/**
	* A member of an execute answer the host reads that is missing where the SDK requires it, an accessor, or not of the
	* SDK's type there: the result list, the first result's columns, a column's name (empty or repeated in its result
	* too), the first result's row count, the execution time, the warning list or one of its warnings, or a key a warning
	* cannot have (`name` the key); a list whose length is no count or that is longer than its `ANSWER_LIST_MAX` bound, a
	* list's first hole, or a value whose reading throws; the pointer is into the answer.
	*/
	"execute-answer-unreadable",
	/**
	* What a result source answered to its close that the host cannot read: anything but nothing or the SDK's
	* `SourceEnd`, a key it or one of its warnings cannot have (`name` the key), a count that is none, a session state
	* outside `SESSION_STATES`, a member behind an accessor, a warning list longer than its `ANSWER_LIST_MAX` bound, or a
	* value whose reading throws; the pointer is into the answer.
	*/
	"close-answer-unreadable",
	/**
	* A tree answer the host reads that is not its action's form: not a plain record, a member missing where the SDK
	* requires it or behind an accessor, a key the form cannot have, a list's key that is no index included (`name` the
	* key), a value not of the SDK's object tree types there, a list whose length is no count or that is longer than its
	* bound (its `ANSWER_LIST_MAX`, or a `describeMany` request's limit for its details), a list's first hole,
	* `needsConfiguration` with a `parent` or beside a container, or a value whose reading throws; the pointer is into the answer.
	*/
	"tree-answer-unreadable",
	/**
	* A source answer the host reads that is not the SDK's closed source document: not a plain record, a member missing
	* or behind an accessor, a key its form cannot have (`name` the key), a path or kind other than the request's, no
	* part or more than `SOURCE_PART_LIMIT`, a part of none of its three forms, an empty text or sentence, a sentence
	* past `SOURCE_CHARACTER_LIMIT`, a part id an earlier part holds, a list whose length is no count, a list's first
	* hole, or a value whose reading throws; the pointer is into the answer.
	*/
	"source-answer-unreadable",
	/**
	* A monitoring panel answer the host reads that is not its request's panel's form: not a plain record of the
	* request's panel alone, a member missing where the SDK requires it or behind an accessor, a key the form cannot
	* have, a list's key that is no index included (`name` the key), a value not of the SDK's type there, a list whose
	* length is no count or that is longer than its bound (its `ANSWER_LIST_MAX`, or the request's `limit` for the slow
	* queries and the sessions), a list's first hole, or a value whose reading throws; the pointer is into the answer.
	*/
	"panel-answer-unreadable",
	/**
	* A pool statistics answer the host reads that is not the SDK's `PoolStats`: a member missing, behind an accessor or
	* not a count, a key the form cannot have (`name` the key), or a reading that throws; the pointer is into the answer.
	*/
	"pool-stats-answer-unreadable",
	/**
	* A health answer the host reads that is not the SDK's `HealthInfo`: a member missing where the SDK requires it or
	* behind an accessor, a key the form cannot have, a list's key that is no index included (`name` the key), a value
	* not of the SDK's type there, a list whose length is no count or past its `ANSWER_LIST_MAX`, a list's first hole, or
	* a value whose reading throws; the pointer is into the answer.
	*/
	"health-answer-unreadable",
	/**
	* A maintenance run answer the host reads that is not the SDK's `MaintenanceRunAnswer`: a member missing where the
	* SDK requires it or behind an accessor, a key the form cannot have (`name` the key), a value not of the SDK's type
	* there, rows without fields, a row key outside its fields (`name` the key), a row value outside the value codec's
	* domain, a list whose length is no count or past its `ANSWER_LIST_MAX`, a list's first hole, or a value whose
	* reading throws; the pointer is into the answer.
	*/
	"maintenance-run-answer-unreadable",
	/**
	* A maintenance preview answer the host reads that is not the SDK's `MaintenancePreview`: a member missing where the
	* SDK requires it or behind an accessor, a key the form cannot have (`name` the key), a value not of the SDK's type
	* there, a list whose length is no count or past its `ANSWER_LIST_MAX`, a list's first hole, or a value whose
	* reading throws; the pointer is into the answer.
	*/
	"maintenance-preview-answer-unreadable",
	/**
	* A cancel answer the host reads that is not a plain record of one own data member, `cancelled`, a boolean: missing,
	* behind an accessor, not a boolean, or beside a key the answer cannot have (`name` the key), or a reading that
	* throws; the pointer is into the answer.
	*/
	"cancel-answer-unreadable",
	/**
	* An end of scope answer the host reads that is not a plain record of one own data member, `openTransaction`, `none`
	* or `rolled-back`: missing, behind an accessor, outside that vocabulary, or beside a key the answer cannot have
	* (`name` the key), or a reading that throws; the pointer is into the answer.
	*/
	"end-scope-answer-unreadable",
	/**
	* A read-only execute answer of a session whose engine's declaration states `safeguards.metadataOnly`
	* that is not one stated operation's answer: no first result (the pointer `/results`), a first result whose column
	* names are not one stated operation's columns in order (`/results/0/columns`), or a page cell that is a hole, an
	* accessor, or neither null nor of its column's kind (`/rows/<row>/<column>`, `name` the declared column); the
	* pointer is into the answer, and the whole answer is withheld.
	*/
	"metadata-only-answer-unreadable",
	/**
	* A key scan page the host reads that is not the SDK's `KeyScanAnswer` for its request and the engine's key scan
	* shape: not a plain record, a member missing or behind an accessor, a key the form cannot have (`name` the key), a
	* key repeated, empty, ill-formed, outside the request's pattern or past its count, a level page's key or folder
	* outside its level or repeated, its keys and folders together past its count, a cursor outside the shape's
	* spelling, a descriptor that is no short word of an answered key (pointed at `/types`, never at a key), a total
	* other than the shape's, a skipped count that is no positive count, an empty sentence, a list past its bound, the
	* page's text past `PAGE_MAX_BYTES` (pointed at the page), or a value whose reading throws; the pointer is into the
	* answer.
	*/
	"key-scan-answer-unreadable",
	/**
	* An object edit answer the host reads that is not the SDK's form for its request's action: not a plain record, a
	* member missing or behind an accessor, a key its arm cannot have (`name` the key), a discriminant outside its closed
	* list, a value not of the SDK's type there, an empty sentence or one-line datum, or one holding a control, separator
	* or format character, a step whose segments do not render the request's text into the step's text, a unit past
	* `EDIT_PLAN_EXECUTABLE_LIMIT`, a preimage past `EDIT_CHARACTER_LIMIT` or cut, a current text past it, an empty
	* `lost`, a list whose length is no count or past its bound, a list's first hole, or a value whose reading throws; the
	* pointer is into the answer.
	*/
	"edit-answer-unreadable",
	/**
	* An object content answer the host reads that is not the SDK's form for its request's action: not a plain record, a
	* member missing or behind an accessor, a key the form cannot have (`name` the key), a size that is no count, a
	* revision, file name or media type that is no text of 1 to its `CONTENT_TEXT_MAX`, an `unavailable` that is no
	* sentence, a `changed` that is not true, bytes that are no `Uint8Array`, an answer to a range no request may ask for,
	* members of two of the forms, or a value whose reading throws; or bytes of another count than the
	* request's range of the object, with that count as the limit and theirs as the size; the pointer is into the answer.
	*/
	"content-answer-unreadable",
	/**
	* An object upload answer the host reads, a look's, a part's or an abort's, that is not the SDK's form for its
	* request's action: not a plain record, a
	* member missing or behind an accessor, a key the form cannot have (`name` the key), a text or a sentence outside its
	* `UPLOAD_TEXT_MAX`, a size that is no count, an `aborted` that is not true, members of two of the forms, or a value
	* whose reading throws; the pointer is into the answer.
	*/
	"upload-answer-unreadable",
	/**
	* An answer to a write that makes the object, a whole's or a finish's, that is not the SDK's form for it, refused as
	* `upload-answer-unreadable` is, or for more than `UPLOAD_NOTICES_MAX` notices, or a stored size of another count than
	* the bytes its request put, with that count as the limit and the answer's as the size. The write was sent, so the
	* object may be stored all the same, which its sentence says; the pointer is into the answer.
	*/
	"upload-write-answer-unreadable",
	/**
	* An answer to a begin that is not the SDK's form for it, refused as `upload-answer-unreadable` is. The begin was
	* sent, so an upload may have been left open, which its sentence says; the pointer is into the answer.
	*/
	"upload-begin-answer-unreadable",
	/**
	* An open answer's `cautions` the host reads that are not the cautions the engine's declaration states:
	* no own data list, or one longer than the declared cautions (the pointer `/cautions`); an item that is a hole, an
	* accessor or no plain record, a key other than `id` and `values` (`name` the key), an `id` that is missing, an
	* accessor, no text, no declared caution's or one an earlier item named; `values` where the caution declares none,
	* or missing or no plain record where it declares some, a key it does not declare (`name` the key), or a declared
	* value that is missing, an accessor or not an integer from 0 to 2^31 - 1; the pointer is into the open answer.
	*/
	"open-answer-unreadable",
	/**
	* A Test Connection check answer the host reads that is not the SDK's `TestConnectionCheckAnswer` within its bounds:
	* not a plain record of exactly `cautions` (`name` a key it cannot have), `cautions` missing, behind an accessor or no
	* own data list, a list whose length is no count or past `CHECK_CAUTIONS_MAX`, a list's first hole, an item that is
	* behind an accessor or no plain record, a key a caution cannot have (`name` the key), a `text` that is missing,
	* behind an accessor, no text, empty, past `CHECK_CAUTION_TEXT_MAX` or holding an excluded character, an `id` that is
	* behind an accessor or not in a declared caution id's form, or a value whose reading throws; the pointer is into the
	* answer.
	*/
	"test-connection-answer-unreadable",
	/**
	* An agent reading answer the host reads that is not one of the SDK's `AgentReadingAnswer` forms for the reading and
	* its request: no plain record, a `kind` that is missing, behind an accessor or none of the three, a key its form
	* cannot have (`name` the key), a `code` that is not one the reading's refusals state, columns that are no own data
	* list, a list longer than `AGENT_READING_COLUMNS_MAX`, a column whose name is missing, empty or an earlier column's,
	* rows that are no own data list, a row that is no list of one cell for each column, a cell outside the value
	* codec's domain, a list's first hole, or a value whose reading throws; the pointer is into the answer. Rows past the
	* request's `maxRows` are not refused: they read as `over-ceiling`.
	*/
	"agent-reading-answer-unreadable"
]);
/** The key of a call refusal's record: one symbol in the global registry, whichever copy of the SDK asks for it. */
const CALL_REFUSAL_KEY = Symbol.for("libredb.call-refusal");
const REFUSAL_MEMBERS = [
	"rule",
	"pointer",
	"name",
	"limit",
	"size"
];
const RULES = CALL_REFUSAL_RULES;
/** A refusal of a call refusal record naming `member`, never its value or a key the record holds. */
function recordRefused(member, rule) {
	return /* @__PURE__ */ new TypeError(`The call refusal record${member === "" ? "" : `'s ${member}`} ${rule}.`);
}
/** Whether `value` is a plain object: its prototype `Object.prototype` or null, and no array. */
function isPlainObject(value) {
	if (typeof value !== "object" || value === null) return false;
	const prototype = Object.getPrototypeOf(value);
	return prototype === Object.prototype || prototype === null;
}
/**
* The value of `object`'s own data property `key`, or `undefined` where it has none; an accessor is refused as
* `member`, and no getter runs.
*/
function ownData(object, key, member) {
	const descriptor = Object.getOwnPropertyDescriptor(object, key);
	if (descriptor === void 0) return void 0;
	if (!("value" in descriptor)) throw recordRefused(member, "is an accessor");
	return descriptor.value;
}
/** A fresh frozen refusal holding the members `value` states, read as the record's refusal at `member`. */
function readRefusal(value, member) {
	if (!isPlainObject(value)) throw recordRefused(member, "is not a plain object");
	if (Reflect.ownKeys(value).some((key) => typeof key !== "string" || !REFUSAL_MEMBERS.includes(key))) throw recordRefused(member, "holds a member other than rule, pointer, name, limit and size");
	const rule = ownData(value, "rule", `${member}.rule`);
	const pointer = ownData(value, "pointer", `${member}.pointer`);
	const name = ownData(value, "name", `${member}.name`);
	const limit = ownData(value, "limit", `${member}.limit`);
	const size = ownData(value, "size", `${member}.size`);
	if (!isCallRefusalRule(rule)) throw recordRefused(`${member}.rule`, "is not one of CALL_REFUSAL_RULES");
	if (typeof pointer !== "string") throw recordRefused(`${member}.pointer`, "is not a string");
	if (name !== void 0 && typeof name !== "string") throw recordRefused(`${member}.name`, "is not a string");
	if (limit !== void 0 && typeof limit !== "number") throw recordRefused(`${member}.limit`, "is not a number");
	if (size !== void 0 && typeof size !== "number") throw recordRefused(`${member}.size`, "is not a number");
	return Object.freeze({
		rule,
		pointer,
		...name === void 0 ? {} : { name },
		...limit === void 0 ? {} : { limit },
		...size === void 0 ? {} : { size }
	});
}
/** Whether `value` is one of `CALL_REFUSAL_RULES`. */
function isCallRefusalRule(value) {
	return RULES.includes(value);
}
/** A fresh frozen record of `refusals`, each refusal read as `readRefusal` reads it. */
function readRefusals(refusals) {
	if (!Array.isArray(refusals)) throw recordRefused("refusals", "is not an array");
	const read = [];
	for (let index = 0; index < refusals.length; index += 1) {
		const member = `refusals[${index}]`;
		if (!Object.hasOwn(refusals, index)) throw recordRefused(member, "is missing");
		read.push(readRefusal(ownData(refusals, String(index), member), member));
	}
	return Object.freeze({ refusals: Object.freeze(read) });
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
function callRefusalRecord(value) {
	if (typeof value !== "object" && typeof value !== "function" || value === null) return null;
	if (Object.getOwnPropertyDescriptor(value, CALL_REFUSAL_KEY) === void 0) return null;
	const record = ownData(value, CALL_REFUSAL_KEY, "");
	if (!isPlainObject(record)) throw recordRefused("", "is not a plain object");
	if (Reflect.ownKeys(record).some((key) => key !== "refusals")) throw recordRefused("", "holds a member other than refusals");
	return readRefusals(ownData(record, "refusals", "refusals"));
}
/**
* Thrown with every refusal of one call, its message their sentences. A call refused because its signal aborted
* carries the signal's reason as `options.cause`, never in a refusal or the message.
*
* Each instance carries its `CallRefusalRecord` under `CALL_REFUSAL_KEY`, an own property that is not enumerable,
* writable or configurable, so a host reads it with `callRefusalRecord` whichever copy of the SDK threw it.
*
* @throws {TypeError} As `callRefusalRecord` refuses a record, for a refusal that is not one.
*/
var CallRefusalError = class extends Error {
	refusals;
	constructor(refusals, options) {
		const record = readRefusals(refusals);
		super(refusals.map(callRefusalSentence).join(" "), options);
		this.name = "CallRefusalError";
		this.refusals = Object.freeze([...refusals]);
		Object.defineProperty(this, CALL_REFUSAL_KEY, {
			value: record,
			enumerable: false,
			writable: false,
			configurable: false
		});
	}
};
/** `value` of `unit`, or an unstated number of them. */
function count(value, unit) {
	return value === void 0 ? `an unstated number of ${unit}` : `${value} ${unit}`;
}
/**
* A refusal in one sentence for people, naming where it is, quoted as a JSON string, and the field or key it names,
* so the sentence stays one line; never a value of the request or the refinement.
*/
function callRefusalSentence(refusal) {
	const at = refusal.pointer === "" ? "the top level" : JSON.stringify(refusal.pointer);
	const name = JSON.stringify(refusal.name ?? "");
	switch (refusal.rule) {
		case "request-field-not-honoured": return `The request carries the field ${name} at ${at}, which the session's execute does not honour, so the call was not made.`;
		case "request-scope-not-offered": return `The request carries a scope at ${at}, and the session does not offer console.endScope, so the call was not made.`;
		case "request-transaction-not-offered": return `The request is sent inside a transaction at ${at}, and the session does not offer console.transaction, so the call was not made.`;
		case "request-scope-in-transaction": return `The request carries a scope at ${at} on a statement sent inside a transaction, which runs on the transaction's own session, so the call was not made.`;
		case "request-read-only-not-opened": return `The request carries a read-only execute at ${at}, and the session was not opened under the read-only policy to be sent statements, so the call was not made.`;
		case "request-read-only-missing": return `The request carries no read-only execute at ${at}, and the session was opened under the read-only policy to be sent statements, which takes no other execute, so the call was not made.`;
		case "request-operation-not-offered": return `The request names at ${at} an operation the session's maintenance does not list, so the call was not made.`;
		case "request-field-empty": return `The request carries the field ${name} at ${at} empty, so it names nothing and the call was not made.`;
		case "request-placement-not-offered": return `The request asks at ${at} for a placement the operation's spec in the session's maintenance does not offer, so the call was not made.`;
		case "request-preview-not-offered": return `The request at ${at} names an operation whose spec in the session's maintenance declares no preview on a row, so the call was not made.`;
		case "request-panel-not-offered": return `The request names at ${at} a monitoring panel the session's engine does not offer, so the call was not made.`;
		case "request-limit-out-of-range": return `The request carries the field ${name} at ${at} that is not a whole number from 1 to the bound of the list it limits, so the call was not made.`;
		case "request-level-not-stated": return `The request names at ${at} a container path whose levels the engine's object model does not state, so the call was not made.`;
		case "request-kind-not-stated": return `The request names at ${at} an object kind the engine's object model does not state, so the call was not made.`;
		case "request-source-not-stated": return `The request names at ${at} an object kind whose source the engine's object model does not state, so the call was not made.`;
		case "request-edit-not-stated": return `The request names at ${at} an object kind the engine's object model does not state accepts source edits, so the call was not made.`;
		case "request-content-not-stated": return `The request names at ${at} an object kind whose content the engine's object model does not state, so the call was not made.`;
		case "request-content-version-not-stated": return `The request carries the field ${name} at ${at} for an object kind whose older versions the engine's object model does not state it reads, so the call was not made.`;
		case "request-content-value-refused": return `The request carries the field ${name} at ${at} that is missing or outside what an object content request takes there, so the call was not made.`;
		case "request-upload-not-stated": return `The request names at ${at} an object kind the engine's object model does not state takes an upload, so the call was not made.`;
		case "request-upload-parts-not-stated": return `The request names at ${at} an action of an upload in parts for an object kind whose largest file fits one part, so the call was not made.`;
		case "request-upload-value-refused": return `The request carries the field ${name} at ${at} that is missing or outside what an object upload request takes there, so the call was not made.`;
		case "request-path-not-admitted": return `The request names at ${at} an object path deeper than the engine's object model admits for its kind, so the call was not made.`;
		case "request-cursor-unreadable": return `The request carries at ${at} a cursor that is not in the spelling the engine's key scan shape states, so the call was not made.`;
		case "request-key-scan-level-not-stated": return `The request asks at ${at} for one level of the key space, which the engine's key scan shape does not state, so the call was not made.`;
		case "request-key-scan-database-not-stated": return `The request names at ${at} a numbered database, which the engine's key scan shape does not state or which is not a non-negative whole number, so the call was not made.`;
		case "request-reading-not-stated": return `The request names at ${at} a curated reading the session's engine's statement language does not state, so the call was not made.`;
		case "request-input-key-not-stated": return `The request's input carries the key ${name} at ${at}, for which the reading states no field, so the call was not made.`;
		case "request-input-value-refused": return `The request's input at ${at} is missing where the reading requires it, an accessor, or not a value of the kind and the bound the reading states for it, so the call was not made.`;
		case "request-input-character-refused": return `The request's input at ${at} holds a control character, a line or paragraph separator or a bidi format character, which a reading's text field takes none of, so the call was not made.`;
		case "request-reading-session-not-read-only": return `The request at ${at} asks for an agent reading on a session not opened under the read-only policy to be sent statements, so the call was not made.`;
		case "facet-not-offered": return `The session does not offer the facet ${name} at ${at}, so the call was not made.`;
		case "refinement-key-unknown": return `The refinement open answered has the key ${name} at ${at}, which a refinement cannot have.`;
		case "refinement-unreadable": return `The refinement value at ${at} is an accessor, repeats an earlier item, or is not of the type the provider contract defines there.`;
		case "refinement-widens": return `The refinement value at ${at} offers or honours more than the manifest declares, and a refinement only narrows it.`;
		case "batch-malformed": return `The batch a result source answered is not, at ${at}, the record the provider contract defines: rows, an array, and done, a boolean, and beside them at most newColumns and nextRowBytes, each a data property.`;
		case "batch-over-rows": return `The batch a result source answered holds ${count(refusal.size, "rows")} at ${at}, over its limit of ${count(refusal.limit, "rows")}.`;
		case "batch-over-bytes": return `The batch a result source answered holds ${count(refusal.size, "bytes")} of rows at ${at}, in more than one row, over its limit of ${count(refusal.limit, "bytes")}.`;
		case "row-not-positional": return `The row at ${at} of a batch is not an array with one cell for each column of its result.`;
		case "row-over-page": return `The row at ${at} of a batch is ${count(refusal.size, "bytes")}, over a whole page's limit of ${count(refusal.limit, "bytes")}, so no page can hold it.`;
		case "batch-empty-not-done": return `The batch a result source answered at ${at} holds no row and does not say the result is done, nor for the first time how large the next row is, so it is not pulled again.`;
		case "call-deadline-passed": return `The call's deadline at ${at} had passed when the call was to start, so the provider was not called.`;
		case "call-signal-aborted": return `The call's signal at ${at} had aborted when the call was to start, so the provider was not called.`;
		case "transaction-answer-unreadable": return refusal.name === void 0 ? `The transaction answer value at ${at} is missing, an accessor, or not what the provider contract defines there for the call's action, so no session state was read from it.` : `The transaction answer has the key ${name} at ${at}, which a transaction answer cannot have, so no session state was read from it.`;
		case "execute-answer-unreadable": return refusal.name === void 0 ? `The execute answer value at ${at} is missing, an accessor, or not of the type the provider contract defines there, so Studio did not read it.` : `The execute answer has the key ${name} at ${at}, which a warning cannot have, so Studio did not read it.`;
		case "close-answer-unreadable": return answerSentence("answer to a result's close", "", at, refusal.name === void 0 ? void 0 : name);
		case "tree-answer-unreadable": return refusal.name === void 0 ? `The tree answer value at ${at} is missing, an accessor, or not what the provider contract allows there for the request, so Studio did not read it.` : `The tree answer has the key ${name} at ${at}, which the provider contract does not define there, so Studio did not read it.`;
		case "source-answer-unreadable": return refusal.name === void 0 ? `The source answer value at ${at} is missing, an accessor, empty, longer than the SDK's bound, or not what the provider contract allows there for the request, so Studio did not read it.` : `The source answer has the key ${name} at ${at}, which the provider contract does not define there, so Studio did not read it.`;
		case "panel-answer-unreadable": return answerSentence("monitoring panel answer", " for the request", at, refusal.name === void 0 ? void 0 : name);
		case "pool-stats-answer-unreadable": return answerSentence("pool statistics answer", "", at, refusal.name === void 0 ? void 0 : name);
		case "health-answer-unreadable": return answerSentence("health answer", "", at, refusal.name === void 0 ? void 0 : name);
		case "maintenance-run-answer-unreadable": return answerSentence("maintenance run answer", " for the request", at, refusal.name === void 0 ? void 0 : name);
		case "maintenance-preview-answer-unreadable": return answerSentence("maintenance preview answer", " for the request", at, refusal.name === void 0 ? void 0 : name);
		case "cancel-answer-unreadable": return answerSentence("cancel answer", "", at, refusal.name === void 0 ? void 0 : name);
		case "end-scope-answer-unreadable": return answerSentence("end of scope answer", "", at, refusal.name === void 0 ? void 0 : name);
		case "metadata-only-answer-unreadable": return refusal.name === void 0 ? `The metadata-only answer at ${at} does not hold the columns of one operation the engine's declaration states, in order, so Studio withheld the whole answer.` : `The metadata-only answer value at ${at} is not what the engine's declaration states for its column ${name}, so Studio withheld the whole answer.`;
		case "key-scan-answer-unreadable": return answerSentence("key scan page", " for the request and the engine's key scan shape", at, refusal.name === void 0 ? void 0 : name);
		case "edit-answer-unreadable": return answerSentence("object edit answer", " for the request", at, refusal.name === void 0 ? void 0 : name);
		case "content-answer-unreadable": return refusal.limit === void 0 ? answerSentence("object content answer", " for the request", at, refusal.name === void 0 ? void 0 : name) : `The object content answer holds ${count(refusal.size, "bytes")} at ${at}, where the request's range of the object is ${count(refusal.limit, "bytes")}, so Studio did not read it.`;
		case "upload-answer-unreadable": return answerSentence("object upload answer", " for the request", at, refusal.name === void 0 ? void 0 : name);
		case "upload-begin-answer-unreadable": return andMore(answerSentence("object upload answer", " for the request", at, refusal.name === void 0 ? void 0 : name), "the server may have carried the request out all the same and left an upload open, so look at what is there before you try again");
		case "upload-write-answer-unreadable": return refusal.limit === void 0 ? andMore(answerSentence("object upload answer", " for the request", at, refusal.name === void 0 ? void 0 : name), "the server may have stored the object all the same, so look at what is there before you try again") : `The object upload answer states ${count(refusal.size, "bytes")} at ${at}, where the request put ${count(refusal.limit, "bytes")}, so Studio did not read it, though the package answered that the object was written.`;
		case "open-answer-unreadable": return refusal.name === void 0 ? `The open answer value at ${at} is missing, an accessor, or not a caution or a value the engine's declaration states there, so Test Connection shows that its checks did not finish.` : `The open answer has the key ${name} at ${at}, which the engine's declaration does not state there, so Test Connection shows that its checks did not finish.`;
		case "test-connection-answer-unreadable": return answerSentence("Test Connection check answer", "", at, refusal.name === void 0 ? void 0 : name);
		case "agent-reading-answer-unreadable": return answerSentence("agent reading answer", " for the reading and its request", at, refusal.name === void 0 ? void 0 : name);
	}
}
/** `sentence`, its full stop replaced by a semicolon and `clause`, so a refusal stays one sentence. */
function andMore(sentence, clause) {
	return `${sentence.slice(0, -1)}; ${clause}.`;
}
/**
* The sentence of a refusal of `answer`, a result's close, monitoring, health, maintenance, cancel, end of scope, Test
* Connection check or agent reading answer, at `at`: the key `name`, quoted,
* which the provider contract does not define there, where one is given, and otherwise a value that is missing, an
* accessor, or not what the contract allows there, `forRequest` naming the request where the call has one.
*/
function answerSentence(answer, forRequest, at, name) {
	return name === void 0 ? `The ${answer} value at ${at} is missing, an accessor, or not what the provider contract allows there${forRequest}, so Studio did not read it.` : `The ${answer} has the key ${name} at ${at}, which the provider contract does not define there, so Studio did not read it.`;
}

// src/calls/session.ts
/**
* Every way `request` sends what `calls` does not take, in request order: a `params` key, of any length, to a session
* that does not honour `params`; a non-zero offset to one that does not honour `offset`; a `scope` key to one that does
* not offer `console.endScope`, and one on a statement sent inside a transaction, which runs on the transaction's own
* session and never in a scope; a `transaction` key to one that does not offer `console.transaction`; a `readOnly` key
* to one that does not honour `readOnly`; a `plan` key to one that does not honour `plan`. A refusal names
* the field and a pointer into the request, never a value of it.
*/
function checkExecuteRequest(calls, request) {
	const honours = calls.console.execute.honours;
	const refusals = [];
	if (Object.hasOwn(request, "params") && !honours.includes("params")) refusals.push({
		rule: "request-field-not-honoured",
		pointer: "/params",
		name: "params"
	});
	if ("offset" in request.page && request.page.offset !== 0 && !honours.includes("offset")) refusals.push({
		rule: "request-field-not-honoured",
		pointer: "/page/offset",
		name: "offset"
	});
	if (Object.hasOwn(request, "scope") && calls.console.endScope !== "offered") refusals.push({
		rule: "request-scope-not-offered",
		pointer: "/scope"
	});
	const inTransaction = Object.hasOwn(request, "transaction");
	if (inTransaction && Object.hasOwn(request, "scope")) refusals.push({
		rule: "request-scope-in-transaction",
		pointer: "/scope"
	});
	if (inTransaction && calls.console.transaction !== "offered") refusals.push({
		rule: "request-transaction-not-offered",
		pointer: "/transaction"
	});
	if (Object.hasOwn(request, "readOnly") && !honours.includes("readOnly")) refusals.push({
		rule: "request-field-not-honoured",
		pointer: "/readOnly",
		name: "readOnly"
	});
	if (Object.hasOwn(request, "plan") && !honours.includes("plan")) refusals.push({
		rule: "request-field-not-honoured",
		pointer: "/plan",
		name: "plan"
	});
	return refusals;
}
/**
* The refusal of `request` by the read-only policy of the session it is sent to: `readOnlyStatements` is
* true exactly when the session's open policy has both `readOnly` and `sendsStatements`. A read-only execute to a
* session that is not one is refused `request-read-only-not-opened`, and a request without `readOnly` to one that is
* `request-read-only-missing`, so such a session's plain path is never the fallback; both at `/readOnly`, never a value
* of the request. Whether the session honours the field is `checkExecuteRequest`'s.
*/
function checkReadOnlyRequest(readOnlyStatements, request) {
	const sent = Object.hasOwn(request, "readOnly");
	if (sent && !readOnlyStatements) return [{
		rule: "request-read-only-not-opened",
		pointer: "/readOnly"
	}];
	if (!sent && readOnlyStatements) return [{
		rule: "request-read-only-missing",
		pointer: "/readOnly"
	}];
	return [];
}
/**
* The refusal of a call to the console facet `facet` when `calls`, the session's calls, do not offer it, a refinement's
* narrowing included: one `facet-not-offered` at the facet's pointer into the calls, named by its call name; none when
* the session offers it.
*/
function checkConsoleFacet(calls, facet) {
	if (calls.console[facet] === "offered") return [];
	return [{
		rule: "facet-not-offered",
		pointer: pointerTo("/console", facet),
		name: `console.${facet}`
	}];
}
/**
* The refusal of a call to the object facet `facet` when `calls`, the session's calls, do not offer it, a refinement's
* narrowing included: one `facet-not-offered` at the facet's pointer into the calls, named by its call name; none when
* the session offers it. A facet the calls leave out, which only `keyScan`, `edit`, `content` or `upload` can
* be, is not offered. The request is the host's own typed object and is not read here.
*/
function checkObjectsFacet(calls, facet) {
	if (calls.objects[facet] === "offered") return [];
	return [{
		rule: "facet-not-offered",
		pointer: pointerTo("/objects", facet),
		name: `objects.${facet}`
	}];
}
/**
* The refusal of a call to the maintenance facet `facet` when `calls`, the session's calls, do not offer it, a
* refinement's narrowing included: one `facet-not-offered` at the facet's pointer into the calls, named by its call
* name; none when the session offers it. The request is the host's own typed object and is not read here.
*/
function checkMaintenanceFacet(calls, facet) {
	if (calls.maintenance[facet] === "offered") return [];
	return [{
		rule: "facet-not-offered",
		pointer: pointerTo("/maintenance", facet),
		name: `maintenance.${facet}`
	}];
}
/**
* The refusal of a call to the monitoring facet `facet` when `calls`, the session's calls, do not offer it, a
* refinement's narrowing included: one `facet-not-offered` at the facet's pointer into the calls, named by its call
* name; none when the session offers it. The request is the host's own typed object and is not read here.
*/
function checkMonitoringFacet(calls, facet) {
	if (calls.monitoring[facet] === "offered") return [];
	return [{
		rule: "facet-not-offered",
		pointer: pointerTo("/monitoring", facet),
		name: `monitoring.${facet}`
	}];
}
/**
* The refusal of a call to the Test Connection facet `facet` when `calls`, the session's calls, do not offer it: one
* `facet-not-offered` at the facet's pointer into the calls, named by its call name; none when the session offers it. A
* session whose manifest leaves the segment out offers no Test Connection facet.
*/
function checkTestConnectionFacet(calls, facet) {
	if (calls.testConnection?.[facet] === "offered") return [];
	return [{
		rule: "facet-not-offered",
		pointer: pointerTo("/testConnection", facet),
		name: `testConnection.${facet}`
	}];
}
/**
* The refusal of a call to the agent facet `facet` when `calls`, the session's calls, do not offer it: one
* `facet-not-offered` at the facet's pointer into the calls, named by its call name; none when the session offers it.
* A session whose manifest leaves the segment out offers no agent facet.
*/
function checkAgentFacet(calls, facet) {
	if (calls.agent?.[facet] === "offered") return [];
	return [{
		rule: "facet-not-offered",
		pointer: pointerTo("/agent", facet),
		name: `agent.${facet}`
	}];
}
/**
* The refusal of an agent reading on a session `readOnlyStatements` says was not opened under the read-only policy to
* be sent statements, `policy.readOnly` and `policy.sendsStatements` both true: one
* `request-reading-session-not-read-only` at the top level of the request; none on such a session. A reading's input
* is the model's and reaches the engine, so it runs only on the engine's read-only statement session.
*/
function checkAgentReadingSession(readOnlyStatements) {
	if (readOnlyStatements) return [];
	return [{
		rule: "request-reading-session-not-read-only",
		pointer: ""
	}];
}
/**
* The pattern of a DNS label (RFC 1123), the form of an input field of kind `dnsLabel`: 1 to 63 lower-case letters,
* digits or hyphens, starting and ending with a letter or a digit. Exported as the source text so a host that composes
* a model-facing schema for such a field states this one pattern rather than a copy of it.
*/
const AGENT_DNS_LABEL_PATTERN = "^[a-z0-9]([-a-z0-9]{0,61}[a-z0-9])?$";
/** A DNS label (RFC 1123), read with `AGENT_DNS_LABEL_PATTERN`. */
const DNS_LABEL = new RegExp(AGENT_DNS_LABEL_PATTERN);
/**
* The UTF-16 code unit ranges, both ends included, a value of a `text` field holds none of, a curated reading's input
* field or a recommendation card's leaf: the control characters (C0, U+0000 to U+001F; delete, U+007F; C1, U+0080 to
* U+009F), the line and paragraph separators (U+2028, U+2029) and the bidi format characters (U+061C, U+200E, U+200F,
* U+202A to U+202E, U+2066 to U+2069). The value is stored in a run's event and filled into the timeline's texts, where
* such a character breaks a line or reorders the text around it. Every one is a single code unit, so reading code units
* finds each.
*/
const TEXT_FIELD_REFUSED_UNITS = [
	[0, 31],
	[127, 159],
	[1564, 1564],
	[8206, 8207],
	[8232, 8233],
	[8234, 8238],
	[8294, 8297]
];
/** Whether `value` holds a code unit of `TEXT_FIELD_REFUSED_UNITS`. */
function holdsRefusedUnit(value) {
	for (let index = 0; index < value.length; index += 1) {
		const unit = value.charCodeAt(index);
		if (TEXT_FIELD_REFUSED_UNITS.some(([from, to]) => unit >= from && unit <= to)) return true;
	}
	return false;
}
/**
* The most UTF-16 code units of a value of a `request` field: the most a statement language's request form may bound a
* request to (the schema's `maxCharacters` maximum). The form's own bound, and the package's reader, are Studio's
* admission of the request before the call; this is the call's own floor, which needs no form.
*/
const REQUEST_FIELD_MAX_CHARACTERS = 65536;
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
function fieldValueFault(owner, field, value) {
	if (typeof value !== "string") return "not-text";
	if (field.kind === "dnsLabel") return DNS_LABEL.test(value) ? void 0 : "not-value";
	if (field.kind === "request") return value.length < 1 || value.length > REQUEST_FIELD_MAX_CHARACTERS || value.trim() === "" ? "not-value" : void 0;
	if (field.maxLength === void 0) throw new Error(`The text field ${JSON.stringify(field.name)} of ${owner} states no maxLength, which the manifest validator requires of every text field, so it was never validated: a host defect.`);
	if (value.length < 1 || value.length > field.maxLength || value.trim() === "") return "not-value";
	return holdsRefusedUnit(value) ? "character" : void 0;
}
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
function checkAgentReadingRequest(readings, request) {
	const id = valueOf(readOwn(request, "reading"));
	const reading = (readings ?? []).find((stated) => stated.id === id);
	if (reading === void 0) return [{
		rule: "request-reading-not-stated",
		pointer: "/reading"
	}];
	const refusals = [];
	const input = valueOf(readOwn(request, "input"));
	if (!isPlainRecord(input)) refusals.push({
		rule: "request-input-value-refused",
		pointer: "/input"
	});
	else {
		for (const key of Object.getOwnPropertyNames(input)) if (!reading.input.some(({ name }) => name === key)) refusals.push({
			rule: "request-input-key-not-stated",
			pointer: pointerTo("/input", key),
			name: key
		});
		const owner = `the curated reading ${JSON.stringify(reading.id)}`;
		for (const field of reading.input) {
			const read = readOwn(input, field.name);
			const fault = read.kind === "data" ? fieldValueFault(owner, field, read.value) : void 0;
			if (read.kind === "accessor" || read.kind === "absent" && field.required || fault === "not-text" || fault === "not-value") refusals.push({
				rule: "request-input-value-refused",
				pointer: pointerTo("/input", field.name)
			});
			else if (fault === "character") refusals.push({
				rule: "request-input-character-refused",
				pointer: pointerTo("/input", field.name)
			});
		}
	}
	const maxRows = valueOf(readOwn(request, "maxRows"));
	if (typeof maxRows !== "number" || !Number.isSafeInteger(maxRows) || maxRows < 1 || maxRows > reading.rowCeiling) refusals.push({
		rule: "request-limit-out-of-range",
		pointer: "/maxRows",
		name: "maxRows"
	});
	const maxBytes = valueOf(readOwn(request, "maxBytes"));
	if (typeof maxBytes !== "number" || !Number.isSafeInteger(maxBytes) || maxBytes < 1) refusals.push({
		rule: "request-limit-out-of-range",
		pointer: "/maxBytes",
		name: "maxBytes"
	});
	return refusals;
}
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
function checkMonitoringPanelRequest(panels, request) {
	const panel = valueOf(readOwn(request, "panel"));
	if (typeof panel !== "string" || valueOf(readOwn(panels, panel)) !== "offered") return [{
		rule: "request-panel-not-offered",
		pointer: "/panel"
	}];
	if (panel !== "slowQueries" && panel !== "activeSessions") return [];
	const limit = valueOf(readOwn(request, "limit"));
	if (typeof limit === "number" && Number.isSafeInteger(limit) && limit >= 1 && limit <= ANSWER_LIST_MAX[panel]) return [];
	return [{
		rule: "request-limit-out-of-range",
		pointer: "/limit",
		name: "limit"
	}];
}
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
function checkTreeRequest(model, request) {
	const refusals = [];
	const levels = model.containerLevels.length;
	const stated = (kind) => model.objectKinds.some((objectKind) => objectKind.id === kind);
	const addressed = (container) => !Array.isArray(container) || (model.containerPathShapes === "prefixes" ? container.length >= 1 && container.length <= levels : container.length === levels);
	switch (request.action) {
		case "containers": {
			const parent = request.parent;
			if (Array.isArray(parent) && parent.length > levels) refusals.push({
				rule: "request-level-not-stated",
				pointer: "/parent"
			});
			break;
		}
		case "count":
		case "list":
		case "describeMany":
			if (!addressed(request.container)) refusals.push({
				rule: "request-level-not-stated",
				pointer: "/container"
			});
			if (request.action !== "count" && !stated(request.kind)) refusals.push({
				rule: "request-kind-not-stated",
				pointer: "/kind"
			});
			break;
		case "describe": if (!stated(request.kind)) refusals.push({
			rule: "request-kind-not-stated",
			pointer: "/kind"
		});
	}
	return refusals;
}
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
function checkSourceRequest(model, request) {
	const kind = model.objectKinds.find((objectKind) => objectKind.id === request.kind);
	const refusals = [...pathRefusals(model, kind, request.path)];
	if (kind === void 0) refusals.push({
		rule: "request-kind-not-stated",
		pointer: "/kind"
	});
	else if (!kind.hasSource) refusals.push({
		rule: "request-source-not-stated",
		pointer: "/kind"
	});
	return refusals;
}
/**
* The refusals of `path`, a request's object path, for `kind`, the stated kind it names or undefined where the model
* states none, read as `checkSourceRequest` documents: no segment, or deeper than `model` admits for the kind.
*/
function pathRefusals(model, kind, path) {
	if (!Array.isArray(path)) return [];
	const deepest = model.containerLevels.length + 1 + (kind === void 0 || kind.attachedTo === null ? 0 : 1);
	if (path.length === 0) return [{
		rule: "request-field-empty",
		pointer: "/path",
		name: "path"
	}];
	if (kind !== void 0 && kind.enumeratedBy !== "key-browser" && path.length > deepest) return [{
		rule: "request-path-not-admitted",
		pointer: "/path"
	}];
	return [];
}
/**
* Every way `request`, an object edit request of any action, names what `model`, the object model of the session's
* engine, does not state for an edit, in request order: its path as a source read's path (`checkSourceRequest`), then
* a kind that is no stated kind's id, `request-kind-not-stated`, or a stated kind that does not accept source edits,
* `request-edit-not-stated`. Only the address is read here; an apply's plan is what Studio sealed, and a plan's text is
* the reader's. A refusal names a pointer into the request, never a value of it.
*/
function checkEditRequest(model, request) {
	const kind = model.objectKinds.find((objectKind) => objectKind.id === request.kind);
	const refusals = [...pathRefusals(model, kind, request.path)];
	if (kind === void 0) refusals.push({
		rule: "request-kind-not-stated",
		pointer: "/kind"
	});
	else if (!kind.acceptsSourceEdits) refusals.push({
		rule: "request-edit-not-stated",
		pointer: "/kind"
	});
	return refusals;
}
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
function checkContentRequest(model, request) {
	const kind = model.objectKinds.find((objectKind) => objectKind.id === request.kind);
	const refusals = [...pathRefusals(model, kind, request.path)];
	if (kind === void 0) refusals.push({
		rule: "request-kind-not-stated",
		pointer: "/kind"
	});
	else if (!kind.hasContent) refusals.push({
		rule: "request-content-not-stated",
		pointer: "/kind"
	});
	const versionAdmitted = kind?.hasContent === true && kind.hasContentVersions;
	if (kind?.hasContent === true && !versionAdmitted && request.action === "stat" && namesContentVersion(request)) refusals.push({
		rule: "request-content-version-not-stated",
		pointer: "/version",
		name: "version"
	});
	for (const name of contentRequestFaults(request)) {
		if (name === "version" && !versionAdmitted) continue;
		refusals.push({
			rule: "request-content-value-refused",
			pointer: pointerTo("", name),
			name
		});
	}
	return refusals;
}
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
function checkUploadRequest(model, request) {
	const kind = model.objectKinds.find((objectKind) => objectKind.id === request.kind);
	const refusals = [...pathRefusals(model, kind, request.path)];
	if (kind === void 0) return [...refusals, {
		rule: "request-kind-not-stated",
		pointer: "/kind"
	}];
	if (kind.takesUpload === null) return [...refusals, {
		rule: "request-upload-not-stated",
		pointer: "/kind"
	}];
	const { maxBytes } = kind.takesUpload;
	if (uploadNeedsNoParts(request, maxBytes)) return [...refusals, {
		rule: "request-upload-parts-not-stated",
		pointer: "/action",
		name: "action"
	}];
	for (const name of uploadRequestFaults(request, maxBytes)) refusals.push({
		rule: "request-upload-value-refused",
		pointer: pointerTo("", name),
		name
	});
	return refusals;
}
/**
* Whether `request`'s own `level` asks for nothing, or asks for one level as the data value `true` of `shape`, which
* states `levels`. An accessor is present and never called, so it is refused, as a reading that throws is: a level the
* check could not read must not reach the provider, where reading it would call it.
*/
function levelAdmitted(shape, request) {
	try {
		const level = readOwn(request, "level");
		return level.kind === "absent" || level.kind === "data" && level.value === true && (shape.levels ?? absentReading("engines[].objects.keyScan.levels")) !== null;
	} catch {
		return false;
	}
}
/**
* The value of `request`'s own data property `key`, read by its descriptor, or `thrown` where reading it throws, as a
* revoked Proxy's does; an accessor's getter is never called, and it reads as absent.
*/
function requestMember(request, key) {
	try {
		return { value: valueOf(readOwn(request, key)) };
	} catch {
		return "thrown";
	}
}
/**
* Whether `request`'s own `database` names nothing, or names one numbered database as a data value that is a
* non-negative safe integer, of `shape`, which states `database: "numbered"`. An own data property whose value is
* `undefined` reads as absent, as the SDK's optional type admits it. An accessor is present and never called, so it is
* refused, as a reading that throws is.
*/
function databaseAdmitted(shape, request) {
	try {
		const database = readOwn(request, "database");
		if (database.kind === "absent" || database.kind === "data" && database.value === void 0) return true;
		return database.kind === "data" && shape.database === "numbered" && typeof database.value === "number" && Number.isSafeInteger(database.value) && database.value >= 0;
	} catch {
		return false;
	}
}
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
function checkKeyScanRequest(shape, request) {
	const refusals = [];
	const cursor = requestMember(request, "cursor");
	if (cursor === "thrown" || !isKeyScanCursor(shape, cursor.value)) refusals.push({
		rule: "request-cursor-unreadable",
		pointer: "/cursor"
	});
	const pattern = requestMember(request, "pattern");
	if (pattern === "thrown" || pattern.value !== void 0 && (typeof pattern.value !== "string" || pattern.value === "")) refusals.push({
		rule: "request-field-empty",
		pointer: "/pattern",
		name: "pattern"
	});
	const count = requestMember(request, "count");
	if (count === "thrown" || typeof count.value !== "number" || !Number.isSafeInteger(count.value) || count.value < 1 || count.value > shape.maxCount) refusals.push({
		rule: "request-limit-out-of-range",
		pointer: "/count",
		name: "count"
	});
	if (!levelAdmitted(shape, request)) refusals.push({
		rule: "request-key-scan-level-not-stated",
		pointer: "/level"
	});
	if (!databaseAdmitted(shape, request)) refusals.push({
		rule: "request-key-scan-database-not-stated",
		pointer: "/database"
	});
	return refusals;
}
/**
* The spec of `operation` in `maintenance`, or `undefined` with a `request-operation-not-offered` refusal when the
* maintenance does not list the operation; `undefined` alone for a listed operation with no spec.
*/
function listedSpec(maintenance, operation, refusals) {
	if (!maintenance.maintenance.includes(operation)) {
		refusals.push({
			rule: "request-operation-not-offered",
			pointer: "/operation"
		});
		return { listed: false };
	}
	return {
		listed: true,
		spec: maintenance.maintenanceSpecs.find((spec) => spec.operation === operation)
	};
}
/**
* Every way `request` asks `maintenance`, the session's maintenance, for a run it does not offer, in request order: an
* operation it does not list; an empty `target`, which names nothing; a placement the operation's spec does not offer,
* a target where it offers no row or no target where it offers no whole database; an empty `container`. An operation
* its spec places nowhere, `kill`, takes its target from somewhere neither placement describes and passes, as does an
* operation listed with no spec. A refusal names a pointer into the request, and the field for an empty one, never a
* value of it.
*/
function checkMaintenanceRunRequest(maintenance, request) {
	const refusals = [];
	const { spec } = listedSpec(maintenance, request.operation, refusals);
	if (request.target === "") refusals.push({
		rule: "request-field-empty",
		pointer: "/target",
		name: "target"
	});
	else if (spec !== void 0 && (spec.perEntity || spec.global)) {
		if (!(request.target === void 0 ? spec.global : spec.perEntity)) refusals.push({
			rule: "request-placement-not-offered",
			pointer: "/target"
		});
	}
	if (request.container === "") refusals.push({
		rule: "request-field-empty",
		pointer: "/container",
		name: "container"
	});
	return refusals;
}
/**
* Every way `request` asks `maintenance`, the session's maintenance, for a preview it does not offer, in request order:
* an operation it does not list, or one whose spec does not declare a preview on a row, since a preview belongs to a
* per-row control; an empty `path`, and each name in it that is empty text. A `path` that is not a list is not read
* here: it is not a request of this shape, and reading the request's frame refuses it by name. A refusal names a
* pointer into the request, and the field for an empty one, never a value of it.
*/
function checkMaintenancePreviewRequest(maintenance, request) {
	const refusals = [];
	const { listed, spec } = listedSpec(maintenance, request.operation, refusals);
	if (listed && !(spec !== void 0 && spec.perEntity && spec.preview)) refusals.push({
		rule: "request-preview-not-offered",
		pointer: "/operation"
	});
	const path = request.path;
	if (!Array.isArray(path)) return refusals;
	if (path.length === 0) refusals.push({
		rule: "request-field-empty",
		pointer: "/path",
		name: "path"
	});
	for (let index = 0; index < path.length; index += 1) if (path[index] === "") refusals.push({
		rule: "request-field-empty",
		pointer: pointerTo("/path", index),
		name: "path"
	});
	return refusals;
}
const OFFERS$1 = Object.freeze(["offered", "not-offered"]);
const REQUEST_FIELDS$1 = EXECUTE_REQUEST_FIELDS;
/** The keys a refinement's `calls.console` may have: execute, then every console facet, in schema order. */
const CONSOLE_KEYS$1 = Object.freeze(["execute", ...CONSOLE_FACETS]);
/** Whether `key` names a console facet. */
function isConsoleFacet(key) {
	return CONSOLE_FACETS.includes(key);
}
/**
* The own string keys of `value`, a plain record, enumerable or not, so the object is read as closed; `null` with a
* `refinement-unreadable` refusal at `pointer` when `value` is no plain record.
*/
function closedRecord(value, pointer, refusals) {
	if (isPlainRecord(value)) return Object.getOwnPropertyNames(value);
	refusals.push({
		rule: "refinement-unreadable",
		pointer
	});
	return null;
}
/**
* The value at `key` of `record`, or `undefined` with a `refinement-unreadable` refusal at `pointer` when it is an
* accessor, whose getter is never called.
*/
function dataAt(record, key, pointer, refusals) {
	const read = readOwn(record, key);
	if (read.kind === "data") return { value: read.value };
	refusals.push({
		rule: "refinement-unreadable",
		pointer
	});
}
/**
* The refusals of a refinement's facet offer against the declared one; a facet the manifest leaves out, which only one
* the schema leaves optional can be, is declared not offered.
*/
function readOffer(value, declared, pointer, refusals) {
	if (!OFFERS$1.includes(value)) refusals.push({
		rule: "refinement-unreadable",
		pointer
	});
	else if (value === "offered" && declared !== "offered") refusals.push({
		rule: "refinement-widens",
		pointer
	});
}
/**
* The refusals of a refinement's `honours` list against the declared one. A list longer than the declared one cannot be
* a subset of it, so it is refused as `refinement-widens` at the list, by its length, before any item is read: a sparse
* array's length bounds no loop over it.
*/
function readHonours$1(value, declared, pointer, refusals) {
	if (!Array.isArray(value)) {
		refusals.push({
			rule: "refinement-unreadable",
			pointer
		});
		return;
	}
	if (value.length > declared.length) {
		refusals.push({
			rule: "refinement-widens",
			pointer
		});
		return;
	}
	const seen = [];
	for (let index = 0; index < value.length; index += 1) {
		const at = pointerTo(pointer, index);
		const item = dataAt(value, String(index), at, refusals);
		if (item === void 0) continue;
		if (!REQUEST_FIELDS$1.includes(item.value) || seen.includes(item.value)) refusals.push({
			rule: "refinement-unreadable",
			pointer: at
		});
		else if (!declared.includes(item.value)) refusals.push({
			rule: "refinement-widens",
			pointer: at
		});
		seen.push(item.value);
	}
}
/** The refusals of a refinement's `calls.console.execute`. */
function readExecute(value, declared, pointer, refusals) {
	const keys = closedRecord(value, pointer, refusals);
	if (keys === null) return;
	if (!keys.includes("honours")) refusals.push({
		rule: "refinement-unreadable",
		pointer: pointerTo(pointer, "honours")
	});
	for (const key of keys) {
		const at = pointerTo(pointer, key);
		if (key !== "honours") {
			refusals.push({
				rule: "refinement-key-unknown",
				pointer: at,
				name: key
			});
			continue;
		}
		const honours = dataAt(value, key, at, refusals);
		if (honours !== void 0) readHonours$1(honours.value, declared.console.execute.honours, at, refusals);
	}
}
/** The refusals of a refinement's `calls.console`. */
function readConsole(value, declared, pointer, refusals) {
	const keys = closedRecord(value, pointer, refusals);
	if (keys === null) return;
	for (const key of keys) {
		const at = pointerTo(pointer, key);
		if (!CONSOLE_KEYS$1.includes(key)) {
			refusals.push({
				rule: "refinement-key-unknown",
				pointer: at,
				name: key
			});
			continue;
		}
		const read = dataAt(value, key, at, refusals);
		if (read === void 0) continue;
		if (isConsoleFacet(key)) readOffer(read.value, declared.console[key], at, refusals);
		else readExecute(read.value, declared, at, refusals);
	}
}
/** The refusals of a refinement's `calls.objects`. */
function readObjects(value, declared, pointer, refusals) {
	readClosed(value, OBJECTS_FACETS, pointer, refusals, (facet, offer, at) => readOffer(offer, declared.objects[facet], at, refusals));
}
/** The refusals of a refinement's `calls.maintenance`. */
function readMaintenance$1(value, declared, pointer, refusals) {
	readClosed(value, MAINTENANCE_FACETS, pointer, refusals, (facet, offer, at) => readOffer(offer, declared.maintenance[facet], at, refusals));
}
/** The refusals of a refinement's `calls.monitoring`. */
function readMonitoring$1(value, declared, pointer, refusals) {
	readClosed(value, MONITORING_FACETS, pointer, refusals, (facet, offer, at) => readOffer(offer, declared.monitoring[facet], at, refusals));
}
/**
* The reader of each segment a refinement's `calls` may have, one per segment of the manifest's calls other than the
* ones no refinement names (`UnrefinedSegment`), in schema order. It satisfies a type over those segments, so a segment
* the calls gain fails typecheck here until it has a reader of its own or is named unrefined, and is never read by
* another segment's, and a reader for a segment the calls do not have fails it too.
*/
const SEGMENT_READERS = Object.freeze({
	console: readConsole,
	objects: readObjects,
	maintenance: readMaintenance$1,
	monitoring: readMonitoring$1
});
/**
* The keys a refinement's `calls` may have: the segments `SEGMENT_READERS` reads. Any other key is refused by name as
* `refinement-key-unknown` before any reader runs.
*/
const CALLS_KEYS = Object.freeze(Object.keys(SEGMENT_READERS));
/** Whether `key` is one of `keys`. */
function isOneOf(keys, key) {
	return keys.includes(key);
}
/**
* The refusals of a closed record whose keys may be only `keys`, each optional, in the record's own key order, each
* value read by `read` with its key; a key not in `keys` is refused by name as `refinement-key-unknown` and not read.
*/
function readClosed(value, keys, pointer, refusals, read) {
	const own = closedRecord(value, pointer, refusals);
	if (own === null) return;
	for (const key of own) {
		const at = pointerTo(pointer, key);
		if (!isOneOf(keys, key)) {
			refusals.push({
				rule: "refinement-key-unknown",
				pointer: at,
				name: key
			});
			continue;
		}
		const data = dataAt(value, key, at, refusals);
		if (data !== void 0) read(key, data.value, at);
	}
}
/** The members of a maintenance narrowing's item, each required. */
const ACCEPTED_KEYS = Object.freeze([
	"operation",
	"perEntity",
	"global"
]);
const OPERATIONS = MAINTENANCE_OPERATIONS;
/**
* The refusals of one item of a maintenance narrowing at `pointer`: a closed record of exactly its operation, one of
* the vocabulary and none an earlier item named, which `seen` holds, and its two placements, each a boolean. A member
* it lacks is refused as `refinement-unreadable` at the member's pointer.
*/
function readAccepted(item, pointer, seen, refusals) {
	readClosed(item, ACCEPTED_KEYS, pointer, refusals, (key, value, at) => {
		if (key !== "operation") {
			if (typeof value !== "boolean") refusals.push({
				rule: "refinement-unreadable",
				pointer: at
			});
			return;
		}
		if (!OPERATIONS.includes(value) || seen.includes(value)) refusals.push({
			rule: "refinement-unreadable",
			pointer: at
		});
		seen.push(value);
	});
	if (!isPlainRecord(item)) return;
	for (const key of ACCEPTED_KEYS) if (!Object.hasOwn(item, key)) refusals.push({
		rule: "refinement-unreadable",
		pointer: pointerTo(pointer, key)
	});
}
/**
* The refusals of a refinement's `maintenance`, at `pointer`: a list of the placements the session's server accepts,
* each item read by `readAccepted`. A list longer than the operation vocabulary cannot name each operation once, so it
* is refused as `refinement-unreadable` at the list, by its length, before any item is read: a sparse array's length
* bounds no loop over it.
*/
function readNarrowing(value, pointer, refusals) {
	if (!Array.isArray(value) || value.length > OPERATIONS.length) {
		refusals.push({
			rule: "refinement-unreadable",
			pointer
		});
		return;
	}
	const seen = [];
	for (let index = 0; index < value.length; index += 1) {
		const at = pointerTo(pointer, index);
		const item = dataAt(value, String(index), at, refusals);
		if (item !== void 0) readAccepted(item.value, at, seen, refusals);
	}
}
/**
* The keys a refinement may have: the narrowing of its calls, the narrowing of its maintenance, the claim of where
* its statements run, the explain format it states, the open-named object kinds it serves and the withdrawal of its
* transactional DDL guarantee.
*/
const REFINEMENT_KEYS = Object.freeze([
	"calls",
	"maintenance",
	"runsStatements",
	"explain",
	"objectKinds",
	"transactionalDdl"
]);
/** The form of an object kind's id, as the manifest's schema writes one (`$defs/objectKindId`). */
const OBJECT_KIND_ID_PATTERN = /^[a-z][a-z0-9_-]{0,63}$/;
/** The most kinds a refinement's `objectKinds` may name, as the manifest bounds a list of kinds. */
const OBJECT_KINDS_MAX = 64;
/**
* The refusals of a refinement's `objectKinds`, at `pointer`: a list of distinct kind ids, each in the manifest's form.
* A list longer than the bound is refused as `refinement-unreadable` at the list, by its length, before any item is
* read, and an item that is no kind id, or repeats one before it, at the item. Whether each kind is one the model
* states as open-named is `sessionObjectModel`'s to read.
*/
function readObjectKinds(value, pointer, refusals) {
	if (!Array.isArray(value) || value.length > OBJECT_KINDS_MAX) {
		refusals.push({
			rule: "refinement-unreadable",
			pointer
		});
		return;
	}
	const seen = [];
	for (let index = 0; index < value.length; index += 1) {
		const at = pointerTo(pointer, index);
		const item = dataAt(value, String(index), at, refusals);
		if (item === void 0) continue;
		const id = item.value;
		if (typeof id !== "string" || !OBJECT_KIND_ID_PATTERN.test(id) || seen.includes(id)) refusals.push({
			rule: "refinement-unreadable",
			pointer: at
		});
		else seen.push(id);
	}
}
/**
* The form of an explain format, as the manifest's schema writes one (`$defs/explainFormat`): a lower-case letter, then
* lower-case letters, digits and single hyphens, at most 32 characters.
*/
const EXPLAIN_FORMAT_PATTERN = /^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/;
const EXPLAIN_FORMAT_MAX_LENGTH = 32;
/** Whether `value` is a refinement's `explain`: an explain format's text, or null. */
function isExplainMember(value) {
	if (value === null) return true;
	return typeof value === "string" && value.length <= EXPLAIN_FORMAT_MAX_LENGTH && EXPLAIN_FORMAT_PATTERN.test(value);
}
/** The one value of a refinement's `runsStatements`. */
const HOST_THREAD = "on-host-thread";
/** The one value of a refinement's `transactionalDdl`. */
const TRANSACTIONAL_DDL_NOT_GUARANTEED = "not-guaranteed";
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
function checkRefinement(declared, refine) {
	if (refine === void 0) return [];
	const refusals = [];
	readClosed(refine, REFINEMENT_KEYS, "", refusals, (key, value, at) => {
		if (key === "maintenance") {
			readNarrowing(value, at, refusals);
			return;
		}
		if (key === "runsStatements") {
			if (value !== HOST_THREAD) refusals.push({
				rule: "refinement-unreadable",
				pointer: at
			});
			return;
		}
		if (key === "explain") {
			if (!isExplainMember(value)) refusals.push({
				rule: "refinement-unreadable",
				pointer: at
			});
			return;
		}
		if (key === "objectKinds") {
			readObjectKinds(value, at, refusals);
			return;
		}
		if (key === "transactionalDdl") {
			if (value !== TRANSACTIONAL_DDL_NOT_GUARANTEED) refusals.push({
				rule: "refinement-unreadable",
				pointer: at
			});
			return;
		}
		readClosed(value, CALLS_KEYS, at, refusals, (segment, segmentValue, segmentAt) => SEGMENT_READERS[segment](segmentValue, declared, segmentAt, refusals));
	});
	return refusals;
}
/**
* Whether `refine`, a refinement `checkRefinement` admitted, states that its session's statements run on the host's own
* thread: true exactly where it holds `runsStatements` as an own data property of its one value, read by descriptor as
* the check read it, so a getter is never called. No refinement states nothing.
*/
function runsStatementsOnHostThread(refine) {
	return valueOf(readOwn(refine, "runsStatements")) === HOST_THREAD;
}
/**
* Whether `refine`, a refinement `checkRefinement` admitted, states that the session cannot guarantee transactional
* DDL rollback: true exactly where it holds `transactionalDdl` as an own data property of its one value,
* `"not-guaranteed"`, read by descriptor as the check read it, so a getter is never called. Absence and no refinement
* answer false, which does not independently assert that transactional DDL is guaranteed.
*/
function transactionalDdlNotGuaranteed(refine) {
	return valueOf(readOwn(refine, "transactionalDdl")) === TRANSACTIONAL_DDL_NOT_GUARANTEED;
}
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
function declaredExplainFormats(editor) {
	const explainFormat = editor.explainFormat ?? absentReading("engines[].editor.explainFormat");
	if (explainFormat === null) return Object.freeze([]);
	const alternatives = editor.explainFormatAlternatives ?? absentReading("engines[].editor.explainFormatAlternatives");
	return Object.freeze([explainFormat, ...alternatives]);
}
function sessionExplainFormat(declared, refine) {
	if (refine === void 0) return void 0;
	const read = readOwn(refine, "explain");
	if (read.kind === "absent") return void 0;
	if (read.kind === "accessor" || !isExplainMember(read.value)) throw new CallRefusalError([{
		rule: "refinement-unreadable",
		pointer: "/explain"
	}]);
	if (read.value === null || declared.includes(read.value)) return read.value;
	throw new CallRefusalError([{
		rule: "refinement-widens",
		pointer: "/explain"
	}]);
}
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
function sessionObjectModel(declared, refine) {
	if (refine === void 0) return declared;
	const read = readOwn(refine, "objectKinds");
	if (read.kind === "absent") return declared;
	const refusals = [];
	if (read.kind === "accessor") refusals.push({
		rule: "refinement-unreadable",
		pointer: "/objectKinds"
	});
	else readObjectKinds(read.value, "/objectKinds", refusals);
	if (refusals.length > 0) throw new CallRefusalError(refusals);
	const named = read.kind === "data" ? read.value : [];
	const openNamed = declared?.openNamedKinds ?? [];
	for (let index = 0; index < named.length; index += 1) if (!openNamed.some((kind) => kind.id === named[index])) refusals.push({
		rule: "refinement-widens",
		pointer: `/objectKinds/${index}`
	});
	if (refusals.length > 0) throw new CallRefusalError(refusals);
	if (declared === void 0 || named.length === 0) return declared;
	return Object.freeze({
		...declared,
		objectKinds: Object.freeze([...declared.objectKinds, ...openNamed.filter((kind) => named.includes(kind.id))]),
		openNamedKinds: Object.freeze(openNamed.filter((kind) => !named.includes(kind.id)))
	});
}
/**
* The refusals of the maintenance narrowing in `refine`, against `declared`, the session's engine's maintenance: the
* shape `checkRefinement` reads, a refinement that is no plain record refused at its top level, and then each item
* naming an operation `declared` does not list, refused as `refinement-widens` at its operation.
*/
function narrowingRefusals(declared, refine) {
	if (!isPlainRecord(refine)) return [{
		rule: "refinement-unreadable",
		pointer: ""
	}];
	const read = readOwn(refine, "maintenance");
	if (read.kind === "absent") return [];
	if (read.kind === "accessor") return [{
		rule: "refinement-unreadable",
		pointer: "/maintenance"
	}];
	const refusals = [];
	readNarrowing(read.value, "/maintenance", refusals);
	if (refusals.length > 0) return refusals;
	const items = read.value;
	const listed = declared.maintenance;
	for (let index = 0; index < items.length; index += 1) if (!listed.includes(items[index]?.operation)) refusals.push({
		rule: "refinement-widens",
		pointer: `/maintenance/${index}/operation`
	});
	return refusals;
}
/** `spec` copied with every list it holds, frozen. */
function frozenSpec(spec, perEntity, global) {
	const kinds = spec.kinds === null ? null : Object.freeze([...spec.kinds]);
	return Object.freeze({
		...spec,
		perEntity,
		global,
		kinds
	});
}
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
function sessionMaintenance(declared, refine) {
	const refusals = refine === void 0 ? [] : narrowingRefusals(declared, refine);
	if (refusals.length > 0) throw new CallRefusalError(refusals);
	const accepted = /* @__PURE__ */ new Map();
	const items = refine?.maintenance ?? [];
	for (let index = 0; index < items.length; index += 1) {
		const item = items[index];
		accepted.set(item.operation, item);
	}
	const withdrawn = /* @__PURE__ */ new Set();
	const specs = [];
	for (const spec of declared.maintenanceSpecs) {
		const placements = accepted.get(spec.operation);
		const perEntity = spec.perEntity && (placements?.perEntity ?? true);
		const global = spec.global && (placements?.global ?? true);
		if (placements !== void 0 && !perEntity && !global) withdrawn.add(spec.operation);
		else specs.push(frozenSpec(spec, perEntity, global));
	}
	return Object.freeze({
		maintenance: Object.freeze(declared.maintenance.filter((operation) => !withdrawn.has(operation))),
		maintenanceSpecs: Object.freeze(specs)
	});
}
/**
* The items of `honours` read by index, `0` to `length - 1`, into a new frozen array, the way `checkRefinement` read
* them: the list is never spread or iterated, so an iterator a package planted on it, or on its prototype, is never
* called and cannot change which fields the session honours.
*/
function indexedHonours(honours) {
	const items = [];
	for (let index = 0; index < honours.length; index += 1) items.push(honours[index]);
	return Object.freeze(items);
}
/**
* The session's `objects.keyScan` member: the offer where the manifest or the refinement states one, and no member
* where neither does, which reads as not offered, so a manifest that leaves the facet out answers calls of the same
* keys it declared.
*/
function keyScanOffer(offer) {
	return offer === void 0 ? {} : { keyScan: offer };
}
/** The session's `objects.edit` member, read as `keyScanOffer` reads the key scan's. */
function editOffer(offer) {
	return offer === void 0 ? {} : { edit: offer };
}
/** The session's `objects.content` member, read as `keyScanOffer` reads the key scan's. */
function contentOffer(offer) {
	return offer === void 0 ? {} : { content: offer };
}
/** The session's `objects.upload` member, read as `keyScanOffer` reads the key scan's. */
function uploadOffer(offer) {
	return offer === void 0 ? {} : { upload: offer };
}
/**
* The session's `console.execute.sessions` member: a frozen copy of the statement sessions the manifest states, and no
* member where it states none, which reads as the editor's session and, where execute honours readOnly, the read-only
* statement session. No refinement names it, so a session's calls never read as serving a session the manifest left
* out.
*/
function executeSessions(sessions) {
	return sessions === void 0 ? {} : { sessions: Object.freeze([...sessions]) };
}
/**
* The session's `testConnection` segment: a frozen copy of the one the manifest states, and no member where it states
* none, which reads as no check offered, so a manifest that leaves the segment out answers calls of the same keys it
* declared. No refinement names it.
*/
function testConnectionSegment(declared) {
	return declared === void 0 ? {} : { testConnection: Object.freeze({ check: declared.check }) };
}
/**
* The session's `agent` segment: a frozen copy of the one the manifest states, and no member where it states none,
* which reads as no agent facet offered. No refinement names it.
*/
function agentSegment(declared) {
	return declared === void 0 ? {} : { agent: Object.freeze({ reading: declared.reading }) };
}
/**
* The session's calls: `declared`, the manifest's calls composed (`composeCalls` in ../manifest/compose.ts), narrowed
* by `refine`, frozen at every depth. `declared` is left as it is. A key the refinement leaves out keeps the declared
* value, and the statement sessions execute serves are the declared ones (`executeSessions`), and so are the Test
* Connection segment (`testConnectionSegment`) and the agent segment (`agentSegment`).
*
* @throws {CallRefusalError} With every refusal `checkRefinement` answers, for a refinement it does not admit.
*/
function sessionCalls(declared, refine) {
	const refusals = checkRefinement(declared, refine);
	if (refusals.length > 0) throw new CallRefusalError(refusals);
	const narrowed = refine?.calls?.console;
	const narrowedObjects = refine?.calls?.objects;
	const narrowedMaintenance = refine?.calls?.maintenance;
	const narrowedMonitoring = refine?.calls?.monitoring;
	const honours = narrowed?.execute?.honours ?? declared.console.execute.honours;
	return Object.freeze({
		console: Object.freeze({
			execute: Object.freeze({
				honours: indexedHonours(honours),
				...executeSessions(declared.console.execute.sessions)
			}),
			cancel: narrowed?.cancel ?? declared.console.cancel,
			endScope: narrowed?.endScope ?? declared.console.endScope,
			transaction: narrowed?.transaction ?? declared.console.transaction
		}),
		objects: Object.freeze({
			tree: narrowedObjects?.tree ?? declared.objects.tree,
			source: narrowedObjects?.source ?? declared.objects.source,
			...keyScanOffer(narrowedObjects?.keyScan ?? declared.objects.keyScan),
			...editOffer(narrowedObjects?.edit ?? declared.objects.edit),
			...contentOffer(narrowedObjects?.content ?? declared.objects.content),
			...uploadOffer(narrowedObjects?.upload ?? declared.objects.upload)
		}),
		maintenance: Object.freeze({
			run: narrowedMaintenance?.run ?? declared.maintenance.run,
			preview: narrowedMaintenance?.preview ?? declared.maintenance.preview
		}),
		monitoring: Object.freeze({
			panel: narrowedMonitoring?.panel ?? declared.monitoring.panel,
			poolStats: narrowedMonitoring?.poolStats ?? declared.monitoring.poolStats
		}),
		...testConnectionSegment(declared.testConnection),
		...agentSegment(declared.agent)
	});
}

// src/calls/agent-card.ts
/**
* Why a candidate is not a card's values, by its path: a key its level does not state (`card-field-unstated`, the
* path naming the key); a required leaf or a group not written (`card-field-missing`); a leaf that is no text
* (`card-field-not-text`); a text that is blank or past its length, or a label that is no DNS label
* (`card-field-not-value`); a text holding a refused code unit (`card-field-character`); a group, or the card itself
* at the empty path, that is no plain record (`card-group-not-record`); and a stated member behind an accessor, whose
* getter is never called (`card-field-accessor`). Frozen.
*/
const AGENT_CARD_VALUE_RULES = Object.freeze([
	"card-field-unstated",
	"card-field-missing",
	"card-field-not-text",
	"card-field-not-value",
	"card-field-character",
	"card-group-not-record",
	"card-field-accessor"
]);
/** A refusal of a candidate in one sentence, naming its path and never a value; the testing kit and the host say it. */
function agentCardValueSentence(refusal) {
	const at = refusal.path === "" ? "The card" : `The card's field ${refusal.path}`;
	switch (refusal.rule) {
		case "card-field-unstated": return `${at} is a field the card does not state.`;
		case "card-field-missing": return `${at} is required and was not written.`;
		case "card-field-not-text": return `${at} is not a text.`;
		case "card-field-not-value": return `${at} is blank, longer than the card allows, or not a DNS label where the card asks for one.`;
		case "card-field-character": return `${at} holds a control character, a line or paragraph separator, or a bidi format character.`;
		case "card-group-not-record": return `${at} is not a record of the fields it states.`;
		case "card-field-accessor": return `${at} is an accessor, whose getter Studio never calls.`;
	}
}
/**
* The members of `candidate` read as `fields`, the fields of one level of a card at `prefix`, the names above it, into
* Studio's frozen copy, each refusal pushed onto `refusals`; undefined where the level is refused at all. Every key the
* level does not state is refused, then every stated field in its order, each member read by its own descriptor.
*/
function readLevel(owner, fields, candidate, prefix, refusals) {
	const pathOf = (name) => [...prefix, name].join(".");
	if (!isPlainRecord(candidate)) {
		refusals.push({
			rule: "card-group-not-record",
			path: prefix.join(".")
		});
		return;
	}
	const before = refusals.length;
	for (const key of Object.getOwnPropertyNames(candidate)) if (!fields.some(({ name }) => name === key)) refusals.push({
		rule: "card-field-unstated",
		path: pathOf(key)
	});
	const entries = [];
	for (const field of fields) {
		const read = readOwn(candidate, field.name);
		const path = pathOf(field.name);
		if (read.kind === "accessor") refusals.push({
			rule: "card-field-accessor",
			path
		});
		else if (read.kind === "absent") {
			if (field.kind === "group" || field.required) refusals.push({
				rule: "card-field-missing",
				path
			});
		} else if (field.kind === "group") {
			const group = readLevel(owner, field.fields, read.value, [...prefix, field.name], refusals);
			if (group !== void 0) entries.push([field.name, group]);
		} else {
			const fault = fieldValueFault(owner, field, read.value);
			if (fault === void 0) entries.push([field.name, read.value]);
			else refusals.push({
				rule: `card-field-${fault}`,
				path
			});
		}
	}
	return refusals.length === before ? Object.freeze(Object.fromEntries(entries)) : void 0;
}
/**
* Reads `candidate`, what was written for the fields of `card`, by the fields the card states: answers Studio's
* deep-frozen copy holding the stated members alone, an optional leaf not written left out and a group written empty
* read as an empty record, or every refusal of it in the order its levels are read (`AGENT_CARD_VALUE_RULES`). Each
* member is read as an own data property, so no getter is called, and a refusal names a path and never a value.
*
* @throws {Error} Where a text leaf states no `maxLength`, as `fieldValueFault` does: a host defect.
*/
function readAgentCardValues(card, candidate) {
	const refusals = [];
	const values = readLevel(`the recommendation card ${JSON.stringify(card.change)}`, card.fields, candidate, [], refusals);
	return values === void 0 ? {
		kind: "refused",
		refusals: Object.freeze(refusals)
	} : {
		kind: "read",
		values
	};
}
/** A deep-frozen copy of `values`, each group copied into a new frozen record. */
function handedValues(values) {
	return Object.freeze(Object.fromEntries(Object.entries(values).map(([name, value]) => [name, typeof value === "string" ? value : handedValues(value)])));
}
/**
* The arguments Studio hands a card's check: one argument, a deep-frozen copy of `values`, what the reader of a card's
* values read, so the check reads the card's own fields and nothing else and a write into what it was handed fails. A
* package's own test calls it to hand its check what Studio hands.
*/
function agentCardArguments(values) {
	return Object.freeze([handedValues(values)]);
}
/** The path of every leaf `card` states, its names from the top joined by dots, in the order the card states them. */
function agentCardLeafPaths(card) {
	const walk = (fields, prefix) => fields.flatMap((field) => field.kind === "group" ? walk(field.fields, `${prefix}${field.name}.`) : [`${prefix}${field.name}`]);
	return Object.freeze(walk(card.fields, ""));
}
/**
* Reads `check`, a card check already held to its slot's form (`checkFunctionAnswer`), against `card`: each refusal's
* code one the card declares it answers (`checkRefusals.answered`, never the generic `failed` one) and each field the
* path of a leaf the card states (`agentCardLeafPaths`). Answers the check with each refusal's declared row, or the
* first way it is not one: `undeclared-refusal` or `undeclared-field`.
*/
function declaredCardCheck(card, check) {
	if (check.accepted) return Object.freeze({ accepted: true });
	const leaves = agentCardLeafPaths(card);
	const refusals = [];
	for (const { code, field } of check.refusals) {
		const refusal = card.checkRefusals.answered.find((declared) => declared.code === code);
		if (refusal === void 0) return "undeclared-refusal";
		if (field !== void 0 && !leaves.includes(field)) return "undeclared-field";
		refusals.push(Object.freeze(field === void 0 ? { refusal } : {
			refusal,
			field
		}));
	}
	return Object.freeze({
		accepted: false,
		refusals: Object.freeze(refusals)
	});
}

// src/calls/functions.ts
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
const FUNCTION_TABLE_SLOTS = Object.freeze([
	"/agent/overlay/dialect/catalogRead/compose/columns",
	"/agent/overlay/dialect/catalogRead/compose/relations",
	"/agent/overlay/dialect/catalogRead/compose/indexes",
	"/agent/overlay/dialect/catalogRead/compose/statistics",
	"/agent/overlay/dialect/catalogRead/declaredSchema",
	"/agent/overlay/dialect/catalogRead/retry/matches",
	"/agent/overlay/dialect/catalogRead/retry/rewrite",
	"/agent/overlay/dialect/catalogRead/mapRows",
	"/agent/overlay/dialect/profileComposition/shapeTests/email",
	"/agent/overlay/dialect/profileComposition/shapeTests/digitRun",
	"/agent/overlay/dialect/statistics/build",
	"/agent/overlay/dialect/catalogCapture/build",
	"/statementLanguageData/agent/request/reader",
	"/editor/dialect/requestFunctions/table",
	"/editor/dialect/requestFunctions/select",
	"/connection/connectionString/seedCheck",
	"/sqlText/redaction/reader",
	"/statementLanguageData/confirmation/function",
	"/connection/import/importer",
	"/editor/dialect/requestFunctions/rowAction",
	"/statementLanguageData/agent/card/check",
	"/connection/connectionString/paste/reader",
	"/editor/dialect/requestFunctions/count",
	"/sqlStatements/requestFunctions/table",
	"/sqlStatements/requestFunctions/select",
	"/sqlWriting/export/typedLiteral",
	"/sqlWriting/export/declareFromSample",
	"/sqlWriting/inlineEdit/boundEdit",
	"/migrationDdl/columnDef",
	"/migrationDdl/dropIndex",
	"/migrationDdl/dropForeignKey",
	"/migrationDdl/addColumn",
	"/migrationDdl/dropColumn",
	"/migrationDdl/modifyColumn",
	"/sqlWriting/export/createTableKey/clause",
	"/discovery/connection",
	"/statementLanguageData/agent/request/inventoryCheck",
	"/resourceDiscovery/connection",
	"/editor/plan/statement",
	"/editor/plan/render",
	"/agent/overlay/dialect/planReading/summarise",
	"/editor/dialect/requestFunctions/insert",
	"/agent/overlay/dialect/columnValues/compose",
	"/agent/overlay/dialect/columnValues/build"
]);
/** The pointer of each SQL writing slot a package's engine may name a function of its own at. */
const PACKAGE_SQL_WRITING_POINTERS = Object.freeze({
	typedLiteral: "/sqlWriting/export/typedLiteral",
	declareFromSample: "/sqlWriting/export/declareFromSample",
	boundEdit: "/sqlWriting/inlineEdit/boundEdit",
	createTableKeyClause: "/sqlWriting/export/createTableKey/clause"
});
/**
* The shared names at each slot of the table that also admits a shared name, by its pointer: the SQL writing and
* migration DDL slots a package's engine may name a function of its own at. A frozen record of the SDK's own frozen
* lists.
*/
const SHARED_NAMES_AT = Object.freeze({
	...Object.fromEntries(PACKAGE_SQL_WRITING_SLOTS.map((slot) => [PACKAGE_SQL_WRITING_POINTERS[slot], SHARED_SQL_WRITING_FUNCTIONS[slot]])),
	...Object.fromEntries(PACKAGE_MIGRATION_DDL_SLOTS.map((slot) => [`/migrationDdl/${slot}`, SHARED_MIGRATION_DDL_FUNCTIONS[slot]]))
});
/**
* Whether the value read at `slot` states no name of the table: at a slot that also admits a shared name, a text that
* is a shared name at that slot, or a record, a declined change, a column statement's data or a restatement.
*/
function statesNoTableName(slot, value) {
	const shared = SHARED_NAMES_AT[slot];
	if (shared === void 0) return false;
	return typeof value === "string" ? shared.includes(value) : fieldsOf(value) !== void 0;
}
/**
* Each member an engine may state as one word in place of a record, by its pointer, with that word: `sqlWriting` as
* `standard`, Studio's standard SQL writing, which names no function of the package, so no slot under it states a name.
*/
const NAMED_SEGMENTS = Object.freeze({ "/sqlWriting": "standard" });
/**
* The names `engine` states at the table's slots, in `FUNCTION_TABLE_SLOTS` order, a name stated at two slots once at
* each, and where the read stopped short of one. A member that is absent or null on the way to a slot, a dialect of
* null among them, states no name there, nor does a member stated as its word (`NAMED_SEGMENTS`), and at a slot that
* also admits a shared name neither does a shared name at that slot nor a record stated there (`statesNoTableName`). Each member is read as an own data property; an accessor
* or a value of another type is reported once, at its pointer, and nothing under it is read.
*/
function readFunctionSlots(engine) {
	const names = [];
	const unread = [];
	const report = (kind, pointer) => {
		if (!unread.some((item) => item.pointer === pointer)) unread.push({
			kind,
			pointer
		});
	};
	for (const slot of FUNCTION_TABLE_SLOTS) {
		const tokens = slot.split("/").slice(1);
		let current = engine;
		for (let index = 0; index < tokens.length; index += 1) {
			const pointer = `/${tokens.slice(0, index + 1).join("/")}`;
			const read = readOwn(current, tokens[index]);
			if (read.kind === "accessor") {
				report("accessor", pointer);
				break;
			}
			if (read.kind === "absent" || read.value === null || read.value === NAMED_SEGMENTS[pointer]) break;
			if (index === tokens.length - 1) {
				if (statesNoTableName(slot, read.value)) break;
				if (typeof read.value === "string") names.push({
					slot,
					name: read.value
				});
				else report("unreadable", pointer);
			} else if (fieldsOf(read.value) === void 0) {
				report("unreadable", pointer);
				break;
			}
			current = read.value;
		}
	}
	return {
		names,
		unread
	};
}
/**
* The most UTF-8 bytes a composed catalog statement may hold: about ten times the longest composition of Studio's own
* engines, 1,665 bytes, measured 2026-11-30 over the agent dialect golden.
*/
const COMPOSED_STATEMENT_MAX_BYTES = 16384;
/**
* The most UTF-8 bytes a profile shape test may answer: a predicate over one column, a fragment of a profile statement
* the statement fence then reads whole; the longest profile statement of Studio's own engines is 1,548 bytes.
*/
const SHAPE_TEST_MAX_BYTES = 1024;
/**
* The most characters a table name or a column name a statistics builder answers may hold: four times the longest
* identifier an engine Studio serves names, so a qualified name of two identifiers and its quoting fit.
*/
const ESTIMATE_NAME_MAX_CHARACTERS = 512;
/**
* The most characters a name a capture builder answers may hold: a table's name and its kind, a column's, an index's,
* and a foreign key's three names. Equal to `ESTIMATE_NAME_MAX_CHARACTERS`, since a statistics read's estimates are
* keyed by the names a capture's tables carry.
*/
const CAPTURE_NAME_MAX_CHARACTERS = 512;
/**
* The most characters any other text a capture builder answers may hold: a column's type, base type, declared type,
* default value and default expression, and an index's column, which may be an expression. Each is at most a fragment
* of a catalog's own definition, so it takes the bound of a whole composed statement, `COMPOSED_STATEMENT_MAX_BYTES`.
*/
const CAPTURE_TEXT_MAX_CHARACTERS = 16384;
/**
* The most characters one value a column values builder lists may hold. A value to compare with is a word or a few, and
* a composer whose engine may list a longer one leaves that column out.
*/
const COLUMN_VALUE_MAX_CHARACTERS = 1024;
/**
* The most UTF-16 code units the identity a request reader answers may hold, as `String.length` counts them: the largest
* bound a request form may declare, so a reader may answer a request's own text as its identity.
*/
const REQUEST_IDENTITY_MAX_CHARACTERS = 65536;
/** The pattern of a refusal code a request reader answers: the form of a declared refusal's code. */
const REFUSAL_CODE = /^[a-z][a-z0-9]*(-[a-z0-9]+)*$/;
/** The most characters a refusal code a request reader answers may hold, as a declared refusal's code may. */
const REFUSAL_CODE_MAX_CHARACTERS = 32;
/**
* The most UTF-8 bytes a dialect's request function may answer: a request a tree click runs or Generate Query writes.
* A Generate Query request written from a vector column carries a probe vector of the column's dimension, so its size
* grows with it: the largest such request Studio's legacy vector generators wrote, over every dimension their engines
* admit, is 1,507,505 bytes (one engine at 65,531 dimensions; the other two at most 1,507,384), measured 2026-12-02.
* The bound is the next power of two above it, so every request those generators write is answered as it is
* written.
*/
const DIALECT_REQUEST_MAX_BYTES = 2097152;
/**
* The most UTF-8 bytes a package's typed literal may answer for one cell: four times the 4 MiB body bound of the route
* that hands Studio's server the rows of a result export (src/app/api/db/sql-writing/route.ts), so a cell of the
* largest row that route reads is written whole whatever its literal doubles or escapes, as a binary literal's hex
* doubles its bytes.
*/
const SQL_LITERAL_MAX_BYTES = 16777216;
/**
* The most UTF-16 code units the sentence of a cell a typed literal cannot write may hold, as `String.length` counts
* them: the bound a seed refusal's sentence has, since Studio writes it into the comment that stands where the row's
* INSERT would be.
*/
const SQL_UNWRITABLE_MAX_CHARACTERS = 2e3;
/**
* The most UTF-16 code units a type read from a sample may hold: a declared type of an engine's catalog is a short
* name and its arguments, and the bound keeps a CREATE TABLE line written from one within a screen's reading.
*/
const SQL_DECLARED_TYPE_MAX_CHARACTERS = 4096;
/**
* The most UTF-8 bytes a bound edit's right-hand side, a column definition or one migration statement may answer: the
* bound of the text a command redaction reader keeps of a statement, far above any statement a migration writes for one
* change.
*/
const SQL_DDL_TEXT_MAX_BYTES = 65536;
/** The most statements a column change may answer for one column. */
const SQL_DDL_STATEMENTS_MAX = 64;
/**
* The arguments Studio hands a dialect's row action function: a frozen copy of `path`, `actionId`, and a frozen scope
* built from `scope.kind` and `scope.readOnly` alone, so no other member of the caller's record reaches the package.
* Studio calls it for every row action function call; a package's own test calls it to hand its function what Studio
* hands.
*/
function dialectRowActionArguments(path, actionId, scope) {
	const handedScope = Object.freeze({
		kind: scope.kind,
		readOnly: scope.readOnly
	});
	return Object.freeze([
		Object.freeze([...path]),
		actionId,
		handedScope
	]);
}
/**
* Studio's own frozen copy of one readable piece, built from its arm's members alone and read by member value: a text
* `key` is one key, else a text `prefix` is every key under it, else a text `start` and a text `end` are a range.
*
* @throws {TypeError} Where the piece is none of the three arms: a host defect, since every caller outside Studio's
* process is held to the three forms before its pieces reach here.
*/
function handedReadRange(piece) {
	const { key, prefix, start, end } = piece;
	if (typeof key === "string") return Object.freeze({ key });
	if (typeof prefix === "string") return Object.freeze({ prefix });
	if (typeof start === "string" && typeof end === "string") return Object.freeze({
		start,
		end
	});
	throw new TypeError("A readable piece handed to a request function is one key, one prefix, or a start and an end, all texts.");
}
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
function dialectRequestArguments(path, columns, scope = {
	namesKey: false,
	readOnly: false
}) {
	const handedColumns = Object.freeze(columns.map(({ name, type }) => Object.freeze({
		name,
		type
	})));
	const handedScope = Object.freeze({
		namesKey: scope.namesKey,
		...scope.readRanges === void 0 ? {} : { readRanges: Object.freeze(scope.readRanges.map(handedReadRange)) },
		readOnly: scope.readOnly,
		...scope.sampleSize === void 0 ? {} : { sampleSize: scope.sampleSize }
	});
	return Object.freeze([
		Object.freeze([...path]),
		handedColumns,
		handedScope
	]);
}
/** The most rows Generate Test Data asks a package to write: the dialog's largest offer. */
const TEST_DATA_ROWS_MAX = 100;
/**
* The arguments Studio hands Generate Test Data's function: a frozen copy of `path`, a frozen list of a frozen
* `{ name, type }` record per column, each built from those two members alone, a frozen scope built from
* `scope.rows`, a frozen copy of `scope.unique` and `scope.readOnly` alone, and `value` as it is. Studio calls it for
* every such call; a package's own test calls it to hand its function what Studio hands.
*
* @throws {TypeError} Where `scope.rows` is not a whole number from 1 to `TEST_DATA_ROWS_MAX`: a host defect, since
* every caller outside Studio's process is held to that bound before its scope reaches here.
*/
function testDataRequestArguments(path, columns, scope, value) {
	if (!Number.isInteger(scope.rows) || scope.rows < 1 || scope.rows > 100) throw new TypeError(`A Generate Test Data request is handed 1 to ${100} rows, a whole number.`);
	const handedColumns = Object.freeze(columns.map(({ name, type }) => Object.freeze({
		name,
		type
	})));
	const handedScope = Object.freeze({
		rows: scope.rows,
		unique: Object.freeze([...scope.unique]),
		readOnly: scope.readOnly
	});
	return Object.freeze([
		Object.freeze([...path]),
		handedColumns,
		handedScope,
		value
	]);
}
/** The most refusals a seed check may answer for one seed entry. */
const SEED_REFUSALS_MAX = 64;
/**
* The most UTF-16 code units a seed check's refusal sentence may hold, as `String.length` counts them: the bound the
* manifest schema gives a seed-only refusal sentence, which a load refusal shows as a seed check's sentence is shown.
*/
const SEED_REFUSAL_SENTENCE_MAX_CHARACTERS = 2e3;
/** The pattern of a field a seed check refuses or a connection import fills: a connection field's name. */
const SEED_REFUSAL_FIELD = /^[a-z][A-Za-z0-9]{0,63}$/;
/**
* The most UTF-8 bytes of the text a command redaction reader answers, the text the query event log keeps of a
* statement: the limit of the log's `statement` column in every capture mode, so an answer past it is one the log
* could never store.
*/
const KEPT_STATEMENT_MAX_BYTES = 65536;
/**
* The most UTF-8 bytes of a statement Studio hands a confirmation reader: past it Studio calls no reader and asks for a
* confirmation of the statement. A reader runs in Studio's process with no worker and no timeout, so its cost is held
* by the size of what it reads and, at author time, by the SDK's confirmation reader check (`checkConfirmationReader`
* of `@libredb/provider-sdk/testing`), which holds it to a budget linear in the text up to this size: the slowest
* reader Studio's own engines hold read a text of this size in about 0.53 seconds under Node and 0.23 under Bun
* (measured 2026-12-03), the cost the statement analysis route already allows its own readers, and a console's largest
* declared bound is this size.
*/
const CONFIRMATION_TEXT_MAX_BYTES = 1048576;
/**
* The most UTF-16 code units of the text a confirmation reader asks the person to type, as `String.length` counts
* them: the largest bound a request form may declare, so a reader may ask for a key or a prefix of a statement as it is
* written.
*/
const CONFIRMATION_TYPED_TEXT_MAX_CHARACTERS = 65536;
/** The most targets a confirmation reader lists beside an ask for the connection's name. */
const CONFIRMATION_TARGETS_MAX = 256;
/**
* The most UTF-16 code units of one target a confirmation reader lists, as `String.length` counts them: a key, a
* prefix or a lease the statement reaches, as the dialog lists it.
*/
const CONFIRMATION_TARGET_MAX_CHARACTERS = 4096;
/**
* The most UTF-16 code units of a confirmation reader's refusal sentence, as `String.length` counts them: the bound of
* a seed check's refusal sentence, `SEED_REFUSAL_SENTENCE_MAX_CHARACTERS`, since both are shown as one line Studio did
* not write.
*/
const CONFIRMATION_REFUSAL_MAX_CHARACTERS = 2e3;
/** The most operations one confirmation reading names: the most operations a statement language may declare. */
const CONFIRMATION_OPERATIONS_MAX = 256;
/**
* The form of an operation a confirmation reader names: the manifest schema's `operationName`, words separated by
* single spaces, each a letter, then letters, digits, underscores, dots, colons or hyphens, at most 64 characters.
*/
const OPERATION_NAME = /^[A-Za-z][A-Za-z0-9_.:-]*( [A-Za-z][A-Za-z0-9_.:-]*)*$/;
/** The most characters of an operation a confirmation reader names, as the schema's `operationName` bounds it. */
const OPERATION_NAME_MAX_CHARACTERS = 64;
/** Every field of the contract's closed vocabulary: a name the vocabulary gains is a type error here until it is added. */
const CONTRACT_FIELDS = /* @__PURE__ */ Object.freeze({
	host: true,
	port: true,
	connectionString: true,
	allowInsecureAuth: true,
	user: true,
	password: true,
	privateKey: true,
	privateKeyPassphrase: true,
	database: true,
	warehouse: true,
	apiPath: true,
	schema: true,
	role: true
});
/** Whether `name` is a field of the contract, which no engine declares for itself and no confirmation reader is told. */
const isContractField = (name) => Object.hasOwn(CONTRACT_FIELDS, name);
/** Whether `value` is of one of the forms a connection field's value takes. */
function isConnectionFieldValue(value) {
	if (Array.isArray(value)) return value.every((item) => typeof item === "string");
	return typeof value === "string" || typeof value === "boolean" || Number.isFinite(value);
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
function confirmationConnection(facts) {
	const fields = {};
	const withheld = new Set(facts.fieldClasses.filter(({ field, class: granted }) => granted !== "public" && granted !== "identity" || facts.hostPathFields.includes(field)).map(({ field }) => field));
	for (const { field } of facts.fieldClasses) {
		if (isContractField(field)) throw new TypeError(`confirmationConnection: ${JSON.stringify(field)} is a field of the contract, which no engine declares`);
		if (withheld.has(field)) continue;
		const value = Object.hasOwn(facts.values, field) ? facts.values[field] : void 0;
		if (value === void 0) continue;
		if (!isConnectionFieldValue(value)) throw new TypeError(`confirmationConnection: the value of ${JSON.stringify(field)} is no connection field value`);
		fields[field] = typeof value === "object" ? Object.freeze([...value]) : value;
	}
	return Object.freeze({
		readOnly: facts.readOnly,
		...facts.seedId === void 0 ? {} : { seedId: facts.seedId },
		fields: Object.freeze(fields),
		withheld: Object.freeze([...withheld])
	});
}
/**
* The most UTF-8 bytes of the pasted text Studio hands a connection import's reader: the cap the connection dialog's
* browser import has always read, and `CONFIRMATION_TEXT_MAX_BYTES`, the most of a text Studio hands any reader. A
* reader runs in Studio's process with no worker and no timeout, so its cost is held by this size.
*/
const CONNECTION_IMPORT_TEXT_MAX_BYTES = 1048576;
/** The most entries a connection import's reader may answer for one text. */
const CONNECTION_IMPORT_ENTRIES_MAX = 1024;
/** The most refusal sentences a connection import's reader may answer for one text. */
const CONNECTION_IMPORT_REFUSALS_MAX = 1024;
/** The most notice sentences one entry of a connection import may carry. */
const CONNECTION_IMPORT_NOTICES_MAX = 16;
/** The most connection fields one entry of a connection import may fill. */
const CONNECTION_IMPORT_FIELDS_MAX = 32;
/**
* The most UTF-16 code units of an entry's name, as `String.length` counts them: the name is drawn on the entry's
* button and becomes the connection's name where the person typed none.
*/
const CONNECTION_IMPORT_NAME_MAX_CHARACTERS = 512;
/**
* The most UTF-16 code units of one value an entry fills, a field's or an SSL setting's, as `String.length` counts
* them: a certificate chain or a private key in PEM form fits many times over.
*/
const CONNECTION_IMPORT_VALUE_MAX_CHARACTERS = 262144;
/**
* The most UTF-16 code units of a notice or a refusal sentence, as `String.length` counts them: the bound of a seed
* check's refusal sentence, `SEED_REFUSAL_SENTENCE_MAX_CHARACTERS`, since each is shown as one line Studio did not
* write.
*/
const CONNECTION_IMPORT_SENTENCE_MAX_CHARACTERS = 2e3;
/**
* The most UTF-16 code units of every text a connection import's answer holds, summed: each entry's name, field names
* and values, SSL values and notices, and every refusal. Four times `CONNECTION_IMPORT_TEXT_MAX_BYTES`, since an entry
* may repeat what several entries of the text share (a cluster's certificate named by many contexts): a bound on each
* item alone would let a text of 105 kB answer 3.5 million characters, as a kubeconfig of 2,000 contexts sharing one
* certificate authority does (measured 2026-12-04).
*/
const CONNECTION_IMPORT_ANSWER_MAX_CHARACTERS = 4194304;
/**
* The most UTF-8 bytes of a pasted text Studio hands a paste reader: a connection string, a URL or a keyword list,
* which the connection dialog's Paste URL box holds on one line. A reader runs in Studio's process with no worker and
* no timeout, so its cost is held by this size.
*/
const CONNECTION_PASTE_TEXT_MAX_BYTES = 16384;
/** The most connection fields one paste reading may fill, the bound of a connection import's entry. */
const CONNECTION_PASTE_FIELDS_MAX = 32;
/**
* The most UTF-16 code units of one value a paste reading fills, as `String.length` counts them: no value read out of
* a text is longer than the text, whose bound, `CONNECTION_PASTE_TEXT_MAX_BYTES`, this equals.
*/
const CONNECTION_PASTE_VALUE_MAX_CHARACTERS = 16384;
/** The most notices, and apart from them the most cautions, one paste reading may carry. */
const CONNECTION_PASTE_SENTENCES_MAX = 8;
/**
* The most UTF-16 code units of a paste reading's notice, caution or refusal sentence, as `String.length` counts them:
* the bound of a connection import's sentence, since each is drawn as one line Studio did not write.
*/
const CONNECTION_PASTE_SENTENCE_MAX_CHARACTERS = 2e3;
/** The most refusals a card check may answer for one card: one for each leaf a card may state. */
const CARD_CHECK_REFUSALS_MAX = 16;
/**
* The form of a field a card check names: the path of a card's field, one to three names joined by dots, each a
* lower-case letter then up to 31 letters or digits, the manifest schema's `agentCardFill` path.
*/
const CARD_FIELD_PATH = /^[a-z][A-Za-z0-9]{0,31}(\.[a-z][A-Za-z0-9]{0,31}){0,2}$/;
/** The most fields a discovered connection may fill: a user, a password, a database and a few an engine adds. */
const DISCOVERED_FIELDS_MAX = 8;
/** The most UTF-16 code units of one value a discovered connection fills, as `String.length` counts them. */
const DISCOVERED_VALUE_MAX_CHARACTERS = 1024;
/** The fields a discovered connection never fills: Studio connects the discovered host on the engine's default port. */
const DISCOVERED_RESERVED_FIELDS = Object.freeze([
	"host",
	"port",
	"connectionString"
]);
/** The form of an env key a discovered connection names as missing, the manifest schema's `discoveryEnvKey`. */
const DISCOVERED_ENV_KEY = /^[A-Za-z_][A-Za-z0-9_]{0,127}$/;
/** The form of a Secret key a resource connection names as missing, the manifest schema's `resourceSecretKey`. */
const RESOURCE_SECRET_KEY = /^[A-Za-z0-9._-]{1,253}$/;
/**
* The form of the pod a resource connection dials, an RFC 1123 subdomain, as a pod's name is: the label and length
* rules of the host built on it are Studio's host rule's, so a refusal names the label or the length at fault.
*/
const RESOURCE_MEMBER = /^[a-z0-9]([-a-z0-9]*[a-z0-9])?(\.[a-z0-9]([-a-z0-9]*[a-z0-9])?)*$/;
/** The longest pod name a resource connection may name, an object name's bound. */
const RESOURCE_MEMBER_MAX_CHARACTERS = 253;
/** The highest port a resource connection may name. */
const RESOURCE_PORT_MAX = 65535;
/** The most names an inventory check may answer as not listed for one text. */
const INVENTORY_CHECK_NAMES_MAX = 256;
/** The most UTF-16 code units of one name an inventory check answers as not listed, as `String.length` counts them. */
const INVENTORY_CHECK_NAME_MAX_CHARACTERS = 512;
/** The most UTF-16 code units of the problem an inventory check answers, as `String.length` counts them. */
const INVENTORY_CHECK_PROBLEM_MAX_CHARACTERS = 4096;
/**
* How many UTF-8 bytes a built plan statement may add to the statement it plans: the longest prefix a builder adds is
* 40 bytes (measured 2026-12-07 over 1,824 built statements of every built format Studio held, both modes), so 256
* leaves room for any prefix and refuses a statement that carries more than one.
*/
const PLAN_STATEMENT_SLACK_BYTES = 256;
/**
* The most UTF-16 code units of a plan statement's decline sentence: the longest Studio held was 255 (measured
* 2026-12-07 over the explain goldens of every format), about eight times less.
*/
const PLAN_DECLINE_MAX_CHARACTERS = 2e3;
/** The most steps a drawn plan holds: the largest golden plan held 66 (measured 2026-12-07), about 300 times less. */
const PLAN_STEPS_MAX = 2e4;
/**
* The most steps deep a drawn plan is, its root one deep: the deepest golden plan was 66 (measured 2026-12-07, a case
* of one reader's own depth cut at 64), about four times less, and no reader that cuts its own depth reaches it.
*/
const PLAN_DEPTH_MAX = 256;
/**
* The most UTF-16 code units of a step's label, target or index, and of a costed plan's finding title or insight label
* and value, the bound of a step's detail: a reader writes what distinguishes a step into its label, so a step that
* reads a wide table names each column there. The longest label a shipped reader drew of a real plan held 24,414, a
* scan of 500 columns with a filter and an order (measured 2026-12-08), and the longest golden one 97.
*/
const PLAN_LABEL_MAX_CHARACTERS = 65536;
/**
* The most UTF-16 code units of a step's detail or filter, and of a costed plan's finding description: the longest
* golden one held 245 (measured 2026-12-07), about 270 times less.
*/
const PLAN_DETAIL_MAX_CHARACTERS = 65536;
/**
* The most UTF-8 bytes of a drawn plan's raw value as its JSON text: the largest golden one was 3,625 (measured
* 2026-12-07), and the bound is a connection import's answer's.
*/
const PLAN_RAW_MAX_BYTES = 4194304;
/** The most findings a costed plan holds: the most a golden plan held was 1 (measured 2026-12-07). */
const PLAN_FINDINGS_MAX = 256;
/** The most insights a costed plan holds: the most a golden plan held was 3 (measured 2026-12-07). */
const PLAN_INSIGHTS_MAX = 16;
/** The most UTF-16 code units of a plan's processed amount: the longest golden one held 4 (measured 2026-12-07). */
const PLAN_PROCESSED_MAX_CHARACTERS = 64;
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
const FUNCTION_ANSWER_FORMS = Object.freeze({
	"/agent/overlay/dialect/catalogRead/compose/columns": "statement",
	"/agent/overlay/dialect/catalogRead/compose/relations": "statement",
	"/agent/overlay/dialect/catalogRead/compose/indexes": "statement",
	"/agent/overlay/dialect/catalogRead/compose/statistics": "statement",
	"/agent/overlay/dialect/catalogRead/declaredSchema": "schema",
	"/agent/overlay/dialect/catalogRead/retry/matches": "match",
	"/agent/overlay/dialect/catalogRead/retry/rewrite": "statement",
	"/agent/overlay/dialect/catalogRead/mapRows": "catalog-rows",
	"/agent/overlay/dialect/profileComposition/shapeTests/email": "fragment",
	"/agent/overlay/dialect/profileComposition/shapeTests/digitRun": "fragment",
	"/agent/overlay/dialect/statistics/build": "estimates",
	"/agent/overlay/dialect/catalogCapture/build": "tables",
	"/statementLanguageData/agent/request/reader": "request-reading",
	"/editor/dialect/requestFunctions/table": "request",
	"/editor/dialect/requestFunctions/select": "request",
	"/connection/connectionString/seedCheck": "seed-refusals",
	"/sqlText/redaction/reader": "kept-statement",
	"/statementLanguageData/confirmation/function": "confirmation-reading",
	"/connection/import/importer": "connection-import",
	"/editor/dialect/requestFunctions/rowAction": "request",
	"/statementLanguageData/agent/card/check": "card-check",
	"/connection/connectionString/paste/reader": "paste-reading",
	"/editor/dialect/requestFunctions/count": "request",
	"/sqlStatements/requestFunctions/table": "request",
	"/sqlStatements/requestFunctions/select": "request",
	"/sqlWriting/export/typedLiteral": "typed-literal",
	"/sqlWriting/export/declareFromSample": "declared-type",
	"/sqlWriting/inlineEdit/boundEdit": "bound-edit",
	"/migrationDdl/columnDef": "ddl-fragment",
	"/migrationDdl/dropIndex": "ddl-statement",
	"/migrationDdl/dropForeignKey": "ddl-statement",
	"/migrationDdl/addColumn": "ddl-statement",
	"/migrationDdl/dropColumn": "ddl-statement",
	"/migrationDdl/modifyColumn": "ddl-statements",
	"/sqlWriting/export/createTableKey/clause": "ddl-fragment",
	"/discovery/connection": "discovered-connection",
	"/statementLanguageData/agent/request/inventoryCheck": "inventory-check",
	"/resourceDiscovery/connection": "resource-connection",
	"/editor/plan/statement": "plan-statement",
	"/editor/plan/render": "plan",
	"/agent/overlay/dialect/planReading/summarise": "plan-summary",
	"/editor/dialect/requestFunctions/insert": "request",
	"/agent/overlay/dialect/columnValues/compose": "statement",
	"/agent/overlay/dialect/columnValues/build": "column-values"
});
/** The UTF-8 length of `value`, or more than `max` without encoding it where its UTF-16 length already is. */
function utf8Bytes(value, max) {
	if (value.length > max) return value.length;
	return new TextEncoder().encode(value).length;
}
/** A text answer held to a byte bound, or, with `characters`, to a character bound. */
function textRefusal(answer, max, characters = false) {
	if (typeof answer !== "string") return "wrong-form";
	if (answer.length === 0) return "empty";
	return (characters ? answer.length : utf8Bytes(answer, max)) > max ? "over-bound" : void 0;
}
/**
* A control character of Unicode category Cc other than the line feed: U+0000 to U+0009, U+000B to U+001F and U+007F
* to U+009F. A request is run or shown as it is written, so a carriage return, a tab or an escape could make the text
* a reader sees differ from the text that runs.
*/
const REQUEST_CONTROL_CHARACTER = /[\u0000-\u0009\u000b-\u001f\u007f-\u009f]/;
/**
* A format character of Unicode category Cf (a soft hyphen, a zero width character, a byte order mark, a bidirectional
* mark, embedding, override or isolate, among others), or the line separator U+2028 or the paragraph separator U+2029.
* Each is drawn as nothing or as a break where a reader looks for none, so the text a reader sees could differ from the
* text that runs; a request's one line break is the line feed.
*/
const REQUEST_FORMAT_CHARACTER = /[\p{Cf}\u2028\u2029]/u;
/**
* A request answer held to its form: null, a decline, is read; otherwise a text of at least one and at most
* `DIALECT_REQUEST_MAX_BYTES` UTF-8 bytes holding no control character but a line feed, no format character and no
* line or paragraph separator.
*/
function requestRefusal(answer) {
	if (answer === null) return void 0;
	const refusal = textRefusal(answer, DIALECT_REQUEST_MAX_BYTES);
	if (refusal !== void 0) return refusal;
	if (REQUEST_CONTROL_CHARACTER.test(answer)) return "control-character";
	return REQUEST_FORMAT_CHARACTER.test(answer) ? "format-character" : void 0;
}
/**
* A text of the request form held to `max` UTF-8 bytes in place of the request's bound: a text of at least one byte
* holding no control character but a line feed, no format character and no line or paragraph separator. A bound edit,
* a column definition and a migration statement are written into a statement a reader sees before it runs, as a
* request is.
*/
function sqlTextRefusal(answer, max) {
	const refusal = textRefusal(answer, max);
	if (refusal !== void 0) return refusal;
	if (REQUEST_CONTROL_CHARACTER.test(answer)) return "control-character";
	return REQUEST_FORMAT_CHARACTER.test(answer) ? "format-character" : void 0;
}
/**
* A typed literal's answer held to its form (`TypedLiteralAnswer`): null; a literal of 1 to `SQL_LITERAL_MAX_BYTES`
* UTF-8 bytes, any character allowed, since a literal quotes the cell's own data; or a plain record of exactly an own
* data `unwritable`, a sentence of 1 to `SQL_UNWRITABLE_MAX_CHARACTERS` code units holding no control character, no
* format character and no line or paragraph separator, answered as Studio's own frozen record. Read as `{ value }`,
* since a literal is a text as a refusal is.
*/
function typedLiteralOf(answer) {
	if (answer === null) return { value: null };
	if (typeof answer === "string") return textRefusal(answer, 16777216) ?? { value: answer };
	if (!isPlainRecord(answer) || !hasExactKeys(answer, ["unwritable"])) return "wrong-form";
	const stated = readOwn(answer, "unwritable");
	if (stated.kind !== "data") return "wrong-form";
	const refusal = textRefusal(stated.value, SQL_UNWRITABLE_MAX_CHARACTERS, true);
	if (refusal !== void 0) return refusal;
	const sentence = stated.value;
	if (SENTENCE_CONTROL_CHARACTER.test(sentence)) return "control-character";
	if (REQUEST_FORMAT_CHARACTER.test(sentence)) return "format-character";
	return { value: Object.freeze({ unwritable: sentence }) };
}
/**
* A type read from a sample held to its form: null, or one line of 1 to `SQL_DECLARED_TYPE_MAX_CHARACTERS` code units
* holding no control character, no format character and no line or paragraph separator, since it is written into a
* line of a CREATE TABLE.
*/
function declaredTypeRefusal(answer) {
	if (answer === null) return void 0;
	const refusal = textRefusal(answer, SQL_DECLARED_TYPE_MAX_CHARACTERS, true);
	if (refusal !== void 0) return refusal;
	if (SENTENCE_CONTROL_CHARACTER.test(answer)) return "control-character";
	return REQUEST_FORMAT_CHARACTER.test(answer) ? "format-character" : void 0;
}
/**
* A column change's statements held to their form: a plain list of 1 to `SQL_DDL_STATEMENTS_MAX` statements, its
* length read before any item, each an own data item and a text `sqlTextRefusal` reads under `SQL_DDL_TEXT_MAX_BYTES`,
* answered as Studio's own frozen copy.
*/
function ddlStatementsOf(answer) {
	if (!isPlainList(answer)) return "wrong-form";
	const list = answer;
	if (list.length === 0) return "wrong-form";
	if (list.length > 64) return "over-bound";
	const copy = [];
	for (let index = 0; index < list.length; index += 1) {
		const item = readOwn(list, String(index));
		if (item.kind !== "data") return "wrong-form";
		const refusal = sqlTextRefusal(item.value, SQL_DDL_TEXT_MAX_BYTES);
		if (refusal !== void 0) return refusal;
		copy.push(item.value);
	}
	return Object.freeze(copy);
}
/**
* The size of `value` when it is a `Map` whose prototype is `Map.prototype`, read by that prototype's own size getter,
* so neither an own `size` member nor a subclass's is read.
*/
function mapSize(value) {
	if (typeof value !== "object" || value === null || Object.getPrototypeOf(value) !== Map.prototype) return void 0;
	const size = Object.getOwnPropertyDescriptor(Map.prototype, "size")?.get;
	return size === void 0 ? void 0 : Reflect.apply(size, value, []);
}
/** An own data member that is a finite number or null, or undefined where it is not. */
function estimateNumber(record, key) {
	const read = readOwn(record, key);
	if (read.kind !== "data") return void 0;
	const { value } = read;
	return value === null || typeof value === "number" && Number.isFinite(value) ? { value } : void 0;
}
/** A name a builder answers: a text of at most `ESTIMATE_NAME_MAX_CHARACTERS` characters. */
function isEstimateName(value) {
	return typeof value === "string" && value.length <= 512;
}
/** One column estimate as Studio's own frozen object, or undefined where it is not of the form. */
function columnEstimate(value) {
	if (!isPlainRecord(value)) return void 0;
	const column = readOwn(value, "column");
	const distinct = estimateNumber(value, "distinct");
	const nullFraction = estimateNumber(value, "nullFraction");
	if (column.kind !== "data" || !isEstimateName(column.value) || distinct === void 0 || nullFraction === void 0) return;
	return Object.freeze({
		column: column.value,
		distinct: distinct.value,
		nullFraction: nullFraction.value
	});
}
/**
* The estimates a statistics builder answered for `rows` rows, copied into Studio's own map of frozen plain objects:
* a `Map` of at most `rows` entries, each keyed by a name of at most `ESTIMATE_NAME_MAX_CHARACTERS` characters, each
* value a plain record of `estimatedRows`, a finite number or null, and `columns`, a list of plain records of `column`,
* `distinct` and `nullFraction`, at most `rows` column estimates in all, since a builder keeps no row it was not given.
* Members besides these are not copied.
*/
function estimatesOf(answer, rows) {
	const size = mapSize(answer);
	if (size === void 0) return "wrong-form";
	if (size > rows) return "over-bound";
	const copy = /* @__PURE__ */ new Map();
	let columnCount = 0;
	for (const [name, value] of Reflect.apply(Map.prototype.entries, answer, [])) {
		if (!isEstimateName(name) || !isPlainRecord(value)) return "wrong-form";
		const estimatedRows = estimateNumber(value, "estimatedRows");
		const columns = readOwn(value, "columns");
		if (estimatedRows === void 0 || columns.kind !== "data" || !Array.isArray(columns.value)) return "wrong-form";
		const list = columns.value;
		columnCount += list.length;
		if (columnCount > rows) return "over-bound";
		const read = [];
		for (let index = 0; index < list.length; index += 1) {
			const item = readOwn(list, String(index));
			const estimate = item.kind === "data" ? columnEstimate(item.value) : void 0;
			if (estimate === void 0) return "wrong-form";
			read.push(estimate);
		}
		copy.set(name, Object.freeze({
			estimatedRows: estimatedRows.value,
			columns: Object.freeze(read)
		}));
	}
	return { map: copy };
}
/** A name a builder's map is keyed by: a text of at most `CAPTURE_NAME_MAX_CHARACTERS` characters. */
function mapKey(key) {
	if (typeof key !== "string") return "wrong-form";
	return key.length > 512 ? "over-bound" : { value: key };
}
/** One value of a column: a text of at most `COLUMN_VALUE_MAX_CHARACTERS` characters. */
function columnValue(value) {
	if (typeof value !== "string") return "wrong-form";
	return value.length > 1024 ? "over-bound" : { value };
}
/** The columns of one table a column values builder answered, at most `columnsMost`, each with 1 to `most` values. */
function listedColumns(columns, columnsMost, most) {
	const size = mapSize(columns);
	if (size === void 0) return "wrong-form";
	if (size > columnsMost) return "over-bound";
	const copy = /* @__PURE__ */ new Map();
	for (const [key, list] of Reflect.apply(Map.prototype.entries, columns, [])) {
		const name = mapKey(key);
		if (typeof name === "string") return name;
		const values = captureList({ list }, "list", most, columnValue);
		if (typeof values === "string") return values;
		if (values.value.length === 0) return "wrong-form";
		copy.set(name.value, values.value);
	}
	return { value: copy };
}
/**
* The values a column values builder answered for `rows` rows, copied into Studio's own maps of frozen lists: a `Map` of
* tables, each a `Map` of columns, each a list of 1 to `most` texts. The tables are at most `rows`, and so are the
* columns of all of them together, since the statement answers one row for each column it lists.
*/
function columnValuesOf(answer, rows, most) {
	const size = mapSize(answer);
	if (size === void 0) return "wrong-form";
	if (size > rows) return "over-bound";
	let columnsLeft = rows;
	const copy = /* @__PURE__ */ new Map();
	for (const [key, columns] of Reflect.apply(Map.prototype.entries, answer, [])) {
		const name = mapKey(key);
		if (typeof name === "string") return name;
		const listed = listedColumns(columns, columnsLeft, most);
		if (typeof listed === "string") return listed;
		columnsLeft -= listed.value.size;
		copy.set(name.value, listed.value);
	}
	return { value: copy };
}
/** A catalog row's cell a row mapper answers: a text, a finite number, a boolean or null. */
function isCatalogCell(value) {
	return value === null || typeof value === "string" || typeof value === "boolean" || typeof value === "number" && Number.isFinite(value);
}
/** One catalog row as Studio's own frozen plain object, or undefined where it is not of the form. */
function catalogRow(value, fields) {
	if (!isPlainRecord(value)) return void 0;
	const copy = {};
	for (const key of Reflect.ownKeys(value)) {
		if (typeof key !== "string" || !fields.has(key)) return void 0;
		const cell = readOwn(value, key);
		if (cell.kind !== "data" || !isCatalogCell(cell.value)) return void 0;
		copy[key] = cell.value;
	}
	return Object.freeze(copy);
}
/**
* The catalog rows a row mapper answered for `rows` rows, copied into Studio's own frozen plain object: a plain record
* of `fields`, a list of at most `ANSWER_LIST_MAX.columns` distinct non-empty texts, and `rows`, a list of at most
* `rows` plain records, since a mapper keeps no row it was not given, each keyed only by names of `fields` and each cell
* a text, a finite number, a boolean or null. A field a row leaves out is absent from its copy, and members besides
* these two are not copied.
*/
function catalogRowsOf(answer, rows) {
	if (!isPlainRecord(answer)) return "wrong-form";
	const fields = captureList(answer, "fields", ANSWER_LIST_MAX.columns, (value) => typeof value === "string" && value.length > 0 ? { value } : "wrong-form");
	if (typeof fields === "string") return fields;
	const named = new Set(fields.value);
	if (named.size !== fields.value.length) return "wrong-form";
	const read = captureList(answer, "rows", rows, (value) => {
		const row = catalogRow(value, named);
		return row === void 0 ? "wrong-form" : { value: row };
	});
	if (typeof read === "string") return read;
	return Object.freeze({
		fields: fields.value,
		rows: read.value
	});
}
/** A text of at most `max` characters, at an own data member that is required unless `optional`. */
function captureText(record, key, max, optional = false) {
	const read = readOwn(record, key);
	if (read.kind === "accessor") return "wrong-form";
	if (read.kind === "absent" || read.value === void 0) return optional ? { value: void 0 } : "wrong-form";
	if (typeof read.value !== "string") return "wrong-form";
	return read.value.length > max ? "over-bound" : { value: read.value };
}
/** A boolean at an own data member that is required unless `optional`. */
function captureBoolean(record, key, optional = false) {
	const read = readOwn(record, key);
	if (read.kind === "accessor") return "wrong-form";
	if (read.kind === "absent" || read.value === void 0) return optional ? { value: void 0 } : "wrong-form";
	return typeof read.value === "boolean" ? { value: read.value } : "wrong-form";
}
/**
* The list at the own data member `key` of `record`, at most `max` items, each read by its own index descriptor and
* held by `item`, as a frozen list of what `item` answered; a hole is refused.
*/
function captureList(record, key, max, item) {
	const read = readOwn(record, key);
	if (read.kind !== "data" || !Array.isArray(read.value)) return "wrong-form";
	const list = read.value;
	if (list.length > max) return "over-bound";
	const copy = [];
	for (let index = 0; index < list.length; index += 1) {
		const at = readOwn(list, String(index));
		if (at.kind !== "data") return "wrong-form";
		const held = item(at.value);
		if (typeof held === "string") return held;
		copy.push(held.value);
	}
	return { value: Object.freeze(copy) };
}
/** The members of `entries` whose value is defined, as one frozen record. */
function definedRecord(entries) {
	return Object.freeze(Object.fromEntries(entries.filter(([, value]) => value !== void 0)));
}
/** One column a capture answered, as Studio's own frozen record of `ColumnSchema`'s members. */
function capturedColumn(value) {
	if (!isPlainRecord(value)) return "wrong-form";
	const name = captureText(value, "name", 512);
	const type = captureText(value, "type", CAPTURE_TEXT_MAX_CHARACTERS);
	const baseType = captureText(value, "baseType", CAPTURE_TEXT_MAX_CHARACTERS, true);
	const declaredType = captureText(value, "declaredType", CAPTURE_TEXT_MAX_CHARACTERS, true);
	const nullable = captureBoolean(value, "nullable");
	const isPrimary = captureBoolean(value, "isPrimary");
	const defaultValue = captureText(value, "defaultValue", CAPTURE_TEXT_MAX_CHARACTERS, true);
	const defaultExpression = captureText(value, "defaultExpression", CAPTURE_TEXT_MAX_CHARACTERS, true);
	const provenance = captureText(value, "provenance", 512, true);
	const reads = {
		name,
		type,
		baseType,
		declaredType,
		nullable,
		isPrimary,
		defaultValue,
		defaultExpression,
		provenance,
		projectable: captureBoolean(value, "projectable", true)
	};
	const entries = [];
	for (const [key, read] of Object.entries(reads)) {
		if (typeof read === "string") return read;
		entries.push([key, read.value]);
	}
	if (typeof provenance !== "string" && provenance.value !== void 0 && provenance.value !== "sampled") return "wrong-form";
	return { value: definedRecord(entries) };
}
/** One index a capture answered, as Studio's own frozen record of `IndexSchema`'s name, columns and uniqueness. */
function capturedIndex(value) {
	if (!isPlainRecord(value)) return "wrong-form";
	const name = captureText(value, "name", 512);
	if (typeof name === "string") return name;
	const columns = captureList(value, "columns", ANSWER_LIST_MAX.columns, (column) => typeof column !== "string" ? "wrong-form" : column.length > 16384 ? "over-bound" : { value: column });
	if (typeof columns === "string") return columns;
	const unique = captureBoolean(value, "unique");
	if (typeof unique === "string") return unique;
	return { value: Object.freeze({
		name: name.value,
		columns: columns.value,
		unique: unique.value
	}) };
}
/** One foreign key a capture answered, as Studio's own frozen record of `ForeignKeySchema`'s members. */
function capturedForeignKey(value) {
	if (!isPlainRecord(value)) return "wrong-form";
	const entries = [];
	for (const key of [
		"columnName",
		"referencedTable",
		"referencedColumn"
	]) {
		const read = captureText(value, key, 512);
		if (typeof read === "string") return read;
		entries.push([key, read.value]);
	}
	return { value: definedRecord(entries) };
}
/** The count of rows over every kind in the map of lists a capture builder was called with, the caller's own map. */
function rowCount(rows) {
	if (mapSize(rows) === void 0) return 0;
	let count = 0;
	for (const list of Reflect.apply(Map.prototype.values, rows, [])) if (Array.isArray(list)) count += list.length;
	return count;
}
/**
* The tables a capture builder answered for `rows` rows in all, copied into Studio's own map of frozen plain objects: a
* `Map` whose prototype is `Map.prototype` and that holds no own member, of at most `rows` entries, since a builder
* names no table it read no row of; each keyed by a text of at most `CAPTURE_NAME_MAX_CHARACTERS` characters, each
* value a plain record whose `name` equals its key, whose `kind` is absent or such a text, and whose `columns`,
* `indexes` and `foreignKeys` are lists of the captured members of `ColumnSchema`, `IndexSchema` and
* `ForeignKeySchema`, each list at most its bound in an object detail (`ANSWER_LIST_MAX`). A name is at most
* `CAPTURE_NAME_MAX_CHARACTERS` characters and any other text at most `CAPTURE_TEXT_MAX_CHARACTERS`. An optional member
* present as undefined is read as absent, and members besides these are not copied, nor are an index's `constraint` and
* a foreign key's `referencedPath`.
*/
function tablesOf(answer, rows) {
	const size = mapSize(answer);
	if (size === void 0 || Reflect.ownKeys(answer).length !== 0) return "wrong-form";
	if (size > rows) return "over-bound";
	const copy = /* @__PURE__ */ new Map();
	for (const [key, value] of Reflect.apply(Map.prototype.entries, answer, [])) {
		if (typeof key !== "string" || !isPlainRecord(value)) return "wrong-form";
		if (key.length > 512) return "over-bound";
		const name = captureText(value, "name", 512);
		if (typeof name === "string") return name;
		if (name.value !== key) return "wrong-form";
		const kind = captureText(value, "kind", 512, true);
		if (typeof kind === "string") return kind;
		const columns = captureList(value, "columns", ANSWER_LIST_MAX.columns, capturedColumn);
		if (typeof columns === "string") return columns;
		const indexes = captureList(value, "indexes", ANSWER_LIST_MAX.indexes, capturedIndex);
		if (typeof indexes === "string") return indexes;
		const foreignKeys = captureList(value, "foreignKeys", ANSWER_LIST_MAX.foreignKeys, capturedForeignKey);
		if (typeof foreignKeys === "string") return foreignKeys;
		copy.set(key, Object.freeze({
			name: key,
			...kind.value !== void 0 && { kind: kind.value },
			columns: columns.value,
			indexes: indexes.value,
			foreignKeys: foreignKeys.value
		}));
	}
	return { map: copy };
}
/**
* A request reading, held to its form and copied into Studio's own frozen record: a plain record whose own keys are
* exactly `admitted`, a boolean, and, where it is true, `identity`, a text of 1 to `REQUEST_IDENTITY_MAX_CHARACTERS`
* code units, or, where it is false, `refusal`, a text of the refusal code form. Each is read by its own data
* descriptor, so a getter is refused and never called. Whether the code is one the language declares is its caller's to
* read, since the reader is handed the request alone.
*/
function readingOf(answer) {
	if (!isPlainRecord(answer)) return "wrong-form";
	const admitted = readOwn(answer, "admitted");
	if (admitted.kind !== "data" || typeof admitted.value !== "boolean") return "wrong-form";
	const member = admitted.value ? "identity" : "refusal";
	const keys = Reflect.ownKeys(answer);
	if (keys.length !== 2 || !keys.includes(member)) return "wrong-form";
	const read = readOwn(answer, member);
	if (read.kind !== "data" || typeof read.value !== "string") return "wrong-form";
	if (admitted.value) return textRefusal(read.value, 65536, true) ?? Object.freeze({
		admitted: true,
		identity: read.value
	});
	return read.value.length <= REFUSAL_CODE_MAX_CHARACTERS && REFUSAL_CODE.test(read.value) ? Object.freeze({
		admitted: false,
		refusal: read.value
	}) : "wrong-form";
}
/**
* A control character of Unicode category Cc, the line feed included: a seed refusal's sentence is shown as one line of
* a load refusal, which the server log and the admin seed report show as written.
*/
const SENTENCE_CONTROL_CHARACTER = /[\u0000-\u001f\u007f-\u009f]/;
/**
* A seed check's refusals, held to their form and copied into Studio's own frozen list of frozen records: an `Array`
* whose prototype is `Array.prototype`, of at most `SEED_REFUSALS_MAX` items, each index an own data property, no hole;
* each item a plain record whose own keys are exactly `field` and `sentence`, each an own data property: `field` a text
* of the connection field name form, and `sentence` a text of 1 to `SEED_REFUSAL_SENTENCE_MAX_CHARACTERS` code units
* holding no control character, no format character and no line or paragraph separator. Whether the field is one the
* engine's seed entry may write is its caller's to read, since the check's engine is not handed here.
*/
function seedRefusalsOf(answer) {
	if (!Array.isArray(answer) || Object.getPrototypeOf(answer) !== Array.prototype) return "wrong-form";
	const list = answer;
	if (list.length > 64) return "over-bound";
	const copy = [];
	for (let index = 0; index < list.length; index += 1) {
		const item = readOwn(list, String(index));
		if (item.kind !== "data" || !isPlainRecord(item.value)) return "wrong-form";
		const keys = Reflect.ownKeys(item.value);
		if (keys.length !== 2 || !keys.includes("field") || !keys.includes("sentence")) return "wrong-form";
		const field = readOwn(item.value, "field");
		const sentence = readOwn(item.value, "sentence");
		if (field.kind !== "data" || typeof field.value !== "string" || !SEED_REFUSAL_FIELD.test(field.value)) return "wrong-form";
		if (sentence.kind !== "data") return "wrong-form";
		const refusal = textRefusal(sentence.value, SEED_REFUSAL_SENTENCE_MAX_CHARACTERS, true);
		if (refusal !== void 0) return refusal;
		const text = sentence.value;
		if (SENTENCE_CONTROL_CHARACTER.test(text)) return "control-character";
		if (REQUEST_FORMAT_CHARACTER.test(text)) return "format-character";
		copy.push(Object.freeze({
			field: field.value,
			sentence: text
		}));
	}
	return Object.freeze(copy);
}
/** Whether `value` is an `Array` whose prototype is `Array.prototype`, so no subclass's member is ever read. */
function isPlainList(value) {
	return Array.isArray(value) && Object.getPrototypeOf(value) === Array.prototype;
}
/** Whether the own keys of `record` are exactly `keys`, in any order. */
function hasExactKeys(record, keys) {
	const own = Reflect.ownKeys(record);
	return own.length === keys.length && keys.every((key) => own.includes(key));
}
/**
* The texts of a plain list, each an own data property of at most `max` code units and at least one, as Studio's own
* frozen copy, or why it is refused: a list of another kind, a hole, an accessor or an item that is no text is of
* another form, an empty item `empty`, and a list past `most` items or an item past `max` code units `over-bound`.
*/
function textListOf(value, most, max) {
	if (!isPlainList(value)) return "wrong-form";
	if (value.length > most) return "over-bound";
	const copy = [];
	for (let index = 0; index < value.length; index += 1) {
		const item = readOwn(value, String(index));
		if (item.kind !== "data") return "wrong-form";
		const refusal = textRefusal(item.value, max, true);
		if (refusal !== void 0) return refusal;
		copy.push(item.value);
	}
	return Object.freeze(copy);
}
/**
* A confirmation reader's typed ask, held to its form and copied into Studio's own frozen record: a plain record whose
* own keys are exactly `type` and, for `text`, `text`, a text of 1 to `CONFIRMATION_TYPED_TEXT_MAX_CHARACTERS` code
* units, or, for `connection-name`, `targets`, a plain list of at most `CONFIRMATION_TARGETS_MAX` texts of 1 to
* `CONFIRMATION_TARGET_MAX_CHARACTERS` code units, empty allowed. Neither text is held to a character rule: the person
* types the text exactly, and a target is listed as the statement writes it.
*/
function typedAskOf(value) {
	if (!isPlainRecord(value)) return "wrong-form";
	const type = readOwn(value, "type");
	if (type.kind !== "data") return "wrong-form";
	if (type.value === "text") {
		if (!hasExactKeys(value, ["type", "text"])) return "wrong-form";
		const text = readOwn(value, "text");
		if (text.kind !== "data") return "wrong-form";
		return textRefusal(text.value, 65536, true) ?? Object.freeze({
			type: "text",
			text: text.value
		});
	}
	if (type.value === "connection-name") {
		if (!hasExactKeys(value, ["type", "targets"])) return "wrong-form";
		const targets = readOwn(value, "targets");
		if (targets.kind !== "data") return "wrong-form";
		const list = textListOf(targets.value, 256, CONFIRMATION_TARGET_MAX_CHARACTERS);
		return typeof list === "string" ? list : Object.freeze({
			type: "connection-name",
			targets: list
		});
	}
	return "wrong-form";
}
/**
* The operations of a confirmation reading, held to their form and copied into Studio's own frozen list: a plain list
* of at most 256 texts of the schema's `operationName` form, no name twice. Whether each is one its language declares
* is its caller's to read, since this check is handed no declaration.
*/
function operationsOf(value) {
	const list = textListOf(value, CONFIRMATION_OPERATIONS_MAX, OPERATION_NAME_MAX_CHARACTERS);
	if (typeof list === "string") return list;
	if (!list.every((name) => OPERATION_NAME.test(name))) return "wrong-form";
	return new Set(list).size === list.length ? list : "wrong-form";
}
/**
* A confirmation reading, held to its form and copied into Studio's own frozen record: a plain record whose own `kind`
* is one of three, each with exactly its own keys, every member read by its own data descriptor, so a getter is
* refused and never called:
* - `operations`: `operations` as `operationsOf` reads it, and `typed` only where the list is not empty, as
*   `typedAskOf` reads it, since a statement that runs no operation that asks has nothing to type;
* - `unreadable`: no other key;
* - `refusal`: `sentence`, a text of 1 to `CONFIRMATION_REFUSAL_MAX_CHARACTERS` code units holding no control
*   character, no format character and no line or paragraph separator, as a seed refusal's sentence.
*/
function confirmationReadingOf(answer) {
	if (!isPlainRecord(answer)) return "wrong-form";
	const kind = readOwn(answer, "kind");
	if (kind.kind !== "data") return "wrong-form";
	if (kind.value === "unreadable") return hasExactKeys(answer, ["kind"]) ? Object.freeze({ kind: "unreadable" }) : "wrong-form";
	if (kind.value === "refusal") {
		if (!hasExactKeys(answer, ["kind", "sentence"])) return "wrong-form";
		const sentence = readOwn(answer, "sentence");
		if (sentence.kind !== "data") return "wrong-form";
		const refusal = textRefusal(sentence.value, CONFIRMATION_REFUSAL_MAX_CHARACTERS, true);
		if (refusal !== void 0) return refusal;
		const text = sentence.value;
		if (SENTENCE_CONTROL_CHARACTER.test(text)) return "control-character";
		if (REQUEST_FORMAT_CHARACTER.test(text)) return "format-character";
		return Object.freeze({
			kind: "refusal",
			sentence: text
		});
	}
	if (kind.value !== "operations") return "wrong-form";
	const typedStated = Reflect.ownKeys(answer).includes("typed");
	if (!hasExactKeys(answer, typedStated ? [
		"kind",
		"operations",
		"typed"
	] : ["kind", "operations"])) return "wrong-form";
	const listed = readOwn(answer, "operations");
	if (listed.kind !== "data") return "wrong-form";
	const operations = operationsOf(listed.value);
	if (typeof operations === "string") return operations;
	if (!typedStated) return Object.freeze({
		kind: "operations",
		operations
	});
	if (operations.length === 0) return "wrong-form";
	const stated = readOwn(answer, "typed");
	if (stated.kind !== "data") return "wrong-form";
	const typed = typedAskOf(stated.value);
	return typeof typed === "string" ? typed : Object.freeze({
		kind: "operations",
		operations,
		typed
	});
}
/** The schema's TLS modes, keyed so a mode the schema adds fails the typecheck until an import may name it. */
const IMPORT_TLS_MODES = Object.freeze({
	disable: true,
	require: true,
	"verify-system": true,
	"verify-ca": true,
	"verify-full": true
});
/** The SSL settings an entry may fill, the keys of `ConnectionImportSsl`. */
const IMPORT_SSL_KEYS = Object.freeze([
	"mode",
	"caCert",
	"clientCert",
	"clientKey"
]);
/**
* A one-line name or sentence of a connection import, held to its form: a text of 1 to `max` code units holding no
* control character, no format character and no line or paragraph separator, counted into `count`.
*/
function importLine(value, max, count) {
	const refusal = textRefusal(value, max, true);
	if (refusal !== void 0) return refusal;
	const text = value;
	if (SENTENCE_CONTROL_CHARACTER.test(text)) return "control-character";
	if (REQUEST_FORMAT_CHARACTER.test(text)) return "format-character";
	count.characters += text.length;
	return { value: text };
}
/**
* A value an entry fills, a field's or an SSL setting's, held to form and length alone: a text of 0 to
* `CONNECTION_IMPORT_VALUE_MAX_CHARACTERS` code units, counted into `count`. Its content is the dialog's to judge, as
* it judges a typed value.
*/
function importValue(value, count) {
	if (typeof value !== "string") return "wrong-form";
	if (value.length > 262144) return "over-bound";
	count.characters += value.length;
	return { value };
}
/** The one-line sentences of a plain list of at most `most`, as Studio's own frozen copy, counted into `count`. */
function importLines(value, most, count) {
	if (!isPlainList(value)) return "wrong-form";
	if (value.length > most) return "over-bound";
	const copy = [];
	for (let index = 0; index < value.length; index += 1) {
		const item = readOwn(value, String(index));
		if (item.kind !== "data") return "wrong-form";
		const line = importLine(item.value, CONNECTION_IMPORT_SENTENCE_MAX_CHARACTERS, count);
		if (typeof line === "string") return line;
		copy.push(line.value);
	}
	return { value: Object.freeze(copy) };
}
/**
* An entry's fields: a plain record of at most `CONNECTION_IMPORT_FIELDS_MAX` own data members, each keyed by a name of
* the connection field name form and holding a value `importValue` reads, as Studio's own frozen copy. Whether each is
* a field its engine takes is its caller's to read, since the reader's engine is not handed here.
*/
function importFields(value, count) {
	if (!isPlainRecord(value)) return "wrong-form";
	const keys = Reflect.ownKeys(value);
	if (keys.length > 32) return "over-bound";
	const copy = [];
	for (const key of keys) {
		if (typeof key !== "string" || !SEED_REFUSAL_FIELD.test(key)) return "wrong-form";
		const member = readOwn(value, key);
		if (member.kind !== "data") return "wrong-form";
		const read = importValue(member.value, count);
		if (typeof read === "string") return read;
		count.characters += key.length;
		copy.push([key, read.value]);
	}
	return { value: Object.freeze(Object.fromEntries(copy)) };
}
/**
* An entry's SSL settings: a plain record whose own keys are among `mode`, `caCert`, `clientCert` and `clientKey`, each
* an own data member, `mode` one of the schema's TLS modes and each other a value `importValue` reads, as Studio's own
* frozen copy.
*/
function importSsl(value, count) {
	if (!isPlainRecord(value)) return "wrong-form";
	const copy = [];
	for (const key of Reflect.ownKeys(value)) {
		if (typeof key !== "string" || !IMPORT_SSL_KEYS.includes(key)) return "wrong-form";
		const member = readOwn(value, key);
		if (member.kind !== "data") return "wrong-form";
		if (key === "mode" && !(typeof member.value === "string" && Object.hasOwn(IMPORT_TLS_MODES, member.value))) return "wrong-form";
		const read = importValue(member.value, count);
		if (typeof read === "string") return read;
		copy.push([key, read.value]);
	}
	return { value: Object.freeze(Object.fromEntries(copy)) };
}
/**
* One entry of a connection import: a plain record whose own keys are exactly `name`, `fields` and `notices`, and
* `ssl` where the entry fills any SSL setting, every member an own data property: `name` a one-line text of 1 to
* `CONNECTION_IMPORT_NAME_MAX_CHARACTERS` code units, `fields` as `importFields` reads them, `ssl` as `importSsl` reads
* it, and `notices` a plain list of at most `CONNECTION_IMPORT_NOTICES_MAX` one-line sentences.
*/
function importEntry(value, count) {
	if (!isPlainRecord(value)) return "wrong-form";
	const sslStated = Reflect.ownKeys(value).includes("ssl");
	if (!hasExactKeys(value, sslStated ? [
		"name",
		"fields",
		"ssl",
		"notices"
	] : [
		"name",
		"fields",
		"notices"
	])) return "wrong-form";
	const statedName = readOwn(value, "name");
	const statedFields = readOwn(value, "fields");
	const statedNotices = readOwn(value, "notices");
	const statedSsl = sslStated ? readOwn(value, "ssl") : void 0;
	if (statedName.kind !== "data" || statedFields.kind !== "data" || statedNotices.kind !== "data") return "wrong-form";
	if (statedSsl !== void 0 && statedSsl.kind !== "data") return "wrong-form";
	const name = importLine(statedName.value, 512, count);
	if (typeof name === "string") return name;
	const fields = importFields(statedFields.value, count);
	if (typeof fields === "string") return fields;
	const ssl = statedSsl === void 0 ? void 0 : importSsl(statedSsl.value, count);
	if (typeof ssl === "string") return ssl;
	const notices = importLines(statedNotices.value, 16, count);
	if (typeof notices === "string") return notices;
	return { value: Object.freeze({
		name: name.value,
		fields: fields.value,
		...ssl === void 0 ? {} : { ssl: ssl.value },
		notices: notices.value
	}) };
}
/**
* A connection import's answer, held to its form and bounds and copied into Studio's own frozen record: a plain record
* whose own keys are exactly `entries`, a plain list of at most `CONNECTION_IMPORT_ENTRIES_MAX` entries each as
* `importEntry` reads it, and `refusals`, a plain list of at most `CONNECTION_IMPORT_REFUSALS_MAX` one-line sentences;
* every list item an own data property, no hole, and every text it holds at most
* `CONNECTION_IMPORT_ANSWER_MAX_CHARACTERS` code units in all. A name, a notice and a refusal are one line with no
* control or format character, since each is drawn as written; a value is held to form and length only.
*/
function connectionImportOf(answer) {
	if (!isPlainRecord(answer) || !hasExactKeys(answer, ["entries", "refusals"])) return "wrong-form";
	const listed = readOwn(answer, "entries");
	const refused = readOwn(answer, "refusals");
	if (listed.kind !== "data" || refused.kind !== "data" || !isPlainList(listed.value)) return "wrong-form";
	const list = listed.value;
	if (list.length > 1024) return "over-bound";
	const count = { characters: 0 };
	const entries = [];
	for (let index = 0; index < list.length; index += 1) {
		const item = readOwn(list, String(index));
		if (item.kind !== "data") return "wrong-form";
		const entry = importEntry(item.value, count);
		if (typeof entry === "string") return entry;
		if (count.characters > 4194304) return "over-bound";
		entries.push(entry.value);
	}
	const refusals = importLines(refused.value, CONNECTION_IMPORT_REFUSALS_MAX, count);
	if (typeof refusals === "string") return refusals;
	if (count.characters > 4194304) return "over-bound";
	return Object.freeze({
		entries: Object.freeze(entries),
		refusals: refusals.value
	});
}
/**
* A paste reading's fields: a plain record of at most `CONNECTION_PASTE_FIELDS_MAX` own data members, each keyed by a
* name of the connection field name form and holding a text of at most `CONNECTION_PASTE_VALUE_MAX_CHARACTERS` code
* units, `sslMode` one of the schema's TLS modes, as Studio's own frozen copy. Whether each is a field its engine takes
* is its caller's to read, since the reader's engine is not handed here.
*/
function pasteFields(value) {
	if (!isPlainRecord(value)) return "wrong-form";
	const keys = Reflect.ownKeys(value);
	if (keys.length > 32) return "over-bound";
	const copy = [];
	for (const key of keys) {
		if (typeof key !== "string" || !SEED_REFUSAL_FIELD.test(key)) return "wrong-form";
		const member = readOwn(value, key);
		if (member.kind !== "data" || typeof member.value !== "string") return "wrong-form";
		if (member.value.length > 16384) return "over-bound";
		if (key === "sslMode" && !Object.hasOwn(IMPORT_TLS_MODES, member.value)) return "wrong-form";
		copy.push([key, member.value]);
	}
	return { value: Object.freeze(Object.fromEntries(copy)) };
}
/** The one-line sentences of a plain list of at most `CONNECTION_PASTE_SENTENCES_MAX`, as Studio's own frozen copy. */
function pasteLines(value) {
	return importLines(value, 8, { characters: 0 });
}
/** The reading of a paste reader that does not read the text, one frozen value. */
const UNCLAIMED_PASTE = Object.freeze({ outcome: "unclaimed" });
/**
* A paste reading, held to its form and bounds and copied into Studio's own frozen record: a plain record whose own
* `outcome` member is `unclaimed` alone; `read` beside exactly `fields` as `pasteFields` reads them and `notices` and
* `cautions`, each a plain list of at most `CONNECTION_PASTE_SENTENCES_MAX` one-line sentences; or `refused` beside
* exactly `sentence`, one line, and `discardPaste`, a boolean. Every member is an own data property, and a sentence
* holds no control or format character, since each is drawn as written.
*/
function pasteReadingOf(answer) {
	if (!isPlainRecord(answer)) return "wrong-form";
	const outcome = readOwn(answer, "outcome");
	if (outcome.kind !== "data") return "wrong-form";
	if (outcome.value === "unclaimed") return hasExactKeys(answer, ["outcome"]) ? UNCLAIMED_PASTE : "wrong-form";
	if (outcome.value === "refused") {
		if (!hasExactKeys(answer, [
			"outcome",
			"sentence",
			"discardPaste"
		])) return "wrong-form";
		const stated = readOwn(answer, "sentence");
		const discard = readOwn(answer, "discardPaste");
		if (stated.kind !== "data" || discard.kind !== "data" || typeof discard.value !== "boolean") return "wrong-form";
		const sentence = importLine(stated.value, CONNECTION_PASTE_SENTENCE_MAX_CHARACTERS, { characters: 0 });
		if (typeof sentence === "string") return sentence;
		return Object.freeze({
			outcome: "refused",
			sentence: sentence.value,
			discardPaste: discard.value
		});
	}
	if (outcome.value !== "read" || !hasExactKeys(answer, [
		"outcome",
		"fields",
		"notices",
		"cautions"
	])) return "wrong-form";
	const statedFields = readOwn(answer, "fields");
	const statedNotices = readOwn(answer, "notices");
	const statedCautions = readOwn(answer, "cautions");
	if (statedFields.kind !== "data" || statedNotices.kind !== "data" || statedCautions.kind !== "data") return "wrong-form";
	const fields = pasteFields(statedFields.value);
	if (typeof fields === "string") return fields;
	const notices = pasteLines(statedNotices.value);
	if (typeof notices === "string") return notices;
	const cautions = pasteLines(statedCautions.value);
	if (typeof cautions === "string") return cautions;
	return Object.freeze({
		outcome: "read",
		fields: fields.value,
		notices: notices.value,
		cautions: cautions.value
	});
}
/**
* One refusal of a card check, held to its form and copied into Studio's own frozen record: a plain record whose own
* keys are exactly `code` and, where stated, `field`, each an own data property: `code` a text of the refusal code
* form of at most 32 characters, `field` a text of the card path form (`CARD_FIELD_PATH`). Whether the code is one the
* card declares and the path a leaf it states is its caller's to read, since the check is handed the values alone.
*/
function cardCheckRefusalOf(value) {
	if (!isPlainRecord(value)) return "wrong-form";
	const stated = Reflect.ownKeys(value).includes("field");
	if (!hasExactKeys(value, stated ? ["code", "field"] : ["code"])) return "wrong-form";
	const code = readOwn(value, "code");
	if (code.kind !== "data" || typeof code.value !== "string") return "wrong-form";
	if (code.value.length > REFUSAL_CODE_MAX_CHARACTERS || !REFUSAL_CODE.test(code.value)) return "wrong-form";
	if (!stated) return Object.freeze({ code: code.value });
	const field = readOwn(value, "field");
	if (field.kind !== "data" || typeof field.value !== "string" || !CARD_FIELD_PATH.test(field.value)) return "wrong-form";
	return Object.freeze({
		code: code.value,
		field: field.value
	});
}
/**
* A card check, held to its form and copied into Studio's own frozen record: a plain record whose own `accepted` is a
* boolean, with no other key where it is true, and exactly `refusals` beside it where it is false, a plain list of 1 to
* `CARD_CHECK_REFUSALS_MAX` refusals as `cardCheckRefusalOf` reads them, its length read before any item, each item an
* own data property and no hole. Every member is read by its own data descriptor, so a getter is refused and never
* called.
*/
function cardCheckOf(answer) {
	if (!isPlainRecord(answer)) return "wrong-form";
	const accepted = readOwn(answer, "accepted");
	if (accepted.kind !== "data" || typeof accepted.value !== "boolean") return "wrong-form";
	if (accepted.value) return hasExactKeys(answer, ["accepted"]) ? Object.freeze({ accepted: true }) : "wrong-form";
	if (!hasExactKeys(answer, ["accepted", "refusals"])) return "wrong-form";
	const listed = readOwn(answer, "refusals");
	if (listed.kind !== "data" || !isPlainList(listed.value)) return "wrong-form";
	const list = listed.value;
	if (list.length === 0) return "wrong-form";
	if (list.length > 16) return "over-bound";
	const refusals = [];
	for (let index = 0; index < list.length; index += 1) {
		const item = readOwn(list, String(index));
		if (item.kind !== "data") return "wrong-form";
		const refusal = cardCheckRefusalOf(item.value);
		if (typeof refusal === "string") return refusal;
		refusals.push(refusal);
	}
	return Object.freeze({
		accepted: false,
		refusals: Object.freeze(refusals)
	});
}
/** The answer of a discovery function that recognises nothing, one frozen value. */
const NOT_MATCHED = Object.freeze({ kind: "not-matched" });
/**
* A discovered connection, held to its form and bounds and copied into Studio's own frozen record: a plain record whose
* own `kind` is `not-matched` alone; `missing` beside exactly `key`, a text of the env key form; or `connection` beside
* exactly `fields`, a plain record of 1 to `DISCOVERED_FIELDS_MAX` own data members, each keyed by a name of the
* connection field name form other than `host`, `port` and `connectionString`, and holding a text of 1 to
* `DISCOVERED_VALUE_MAX_CHARACTERS` code units. Every member is read by its own data descriptor, so a getter is refused
* and never called. A value is held to form and length only: it is a credential the container's environment holds.
*/
function discoveredConnectionOf(answer) {
	if (!isPlainRecord(answer)) return "wrong-form";
	const kind = readOwn(answer, "kind");
	if (kind.kind !== "data") return "wrong-form";
	if (kind.value === "not-matched") return hasExactKeys(answer, ["kind"]) ? NOT_MATCHED : "wrong-form";
	if (kind.value === "missing") {
		if (!hasExactKeys(answer, ["kind", "key"])) return "wrong-form";
		const key = readOwn(answer, "key");
		if (key.kind !== "data" || typeof key.value !== "string" || !DISCOVERED_ENV_KEY.test(key.value)) return "wrong-form";
		return Object.freeze({
			kind: "missing",
			key: key.value
		});
	}
	if (kind.value !== "connection" || !hasExactKeys(answer, ["kind", "fields"])) return "wrong-form";
	const fields = discoveredFieldsOf(answer);
	if (typeof fields === "string") return fields;
	return Object.freeze({
		kind: "connection",
		fields
	});
}
/**
* The `fields` of a discovered connection's answer, held to their form and bounds and copied into Studio's own frozen
* record: a plain record of 1 to `DISCOVERED_FIELDS_MAX` own data members, each keyed by a name of the connection field
* name form other than `host`, `port` and `connectionString`, and holding a text of 1 to
* `DISCOVERED_VALUE_MAX_CHARACTERS` code units. A container's and a resource's connection read them alike.
*/
function discoveredFieldsOf(answer) {
	const stated = readOwn(answer, "fields");
	if (stated.kind !== "data" || !isPlainRecord(stated.value)) return "wrong-form";
	const keys = Reflect.ownKeys(stated.value);
	if (keys.length === 0) return "wrong-form";
	if (keys.length > 8) return "over-bound";
	const copy = [];
	for (const key of keys) {
		if (typeof key !== "string" || !SEED_REFUSAL_FIELD.test(key) || DISCOVERED_RESERVED_FIELDS.includes(key)) return "wrong-form";
		const member = readOwn(stated.value, key);
		if (member.kind !== "data") return "wrong-form";
		const refusal = textRefusal(member.value, DISCOVERED_VALUE_MAX_CHARACTERS, true);
		if (refusal !== void 0) return refusal;
		copy.push([key, member.value]);
	}
	return Object.freeze(Object.fromEntries(copy));
}
/**
* A resource connection, held to its form and bounds and copied into Studio's own frozen record: a plain record whose
* own `kind` is `missing` beside exactly `key`, a text of the Secret key form; `refused` beside exactly `id`, a text of
* the refusal code form of at most 32 characters; or `connection` beside `fields`, read as a discovered connection's
* are, and, each only where stated, `port`, an integer of 1 to 65535, and `member`, an RFC 1123 subdomain of at most
* 253 characters. Every member is read by its own data descriptor, so a getter is refused and never called. Whether
* the key is one the kind keeps, the id one the engine declares and each field one its connection takes is Studio's to
* read, since the engine is not handed here, and so is whether the host Studio builds on the member is a DNS name.
*/
function resourceConnectionOf(answer) {
	if (!isPlainRecord(answer)) return "wrong-form";
	const kind = readOwn(answer, "kind");
	if (kind.kind !== "data") return "wrong-form";
	if (kind.value === "missing") {
		if (!hasExactKeys(answer, ["kind", "key"])) return "wrong-form";
		const key = readOwn(answer, "key");
		if (key.kind !== "data" || typeof key.value !== "string" || !RESOURCE_SECRET_KEY.test(key.value)) return "wrong-form";
		return Object.freeze({
			kind: "missing",
			key: key.value
		});
	}
	if (kind.value === "refused") {
		if (!hasExactKeys(answer, ["kind", "id"])) return "wrong-form";
		const id = readOwn(answer, "id");
		if (id.kind !== "data" || typeof id.value !== "string") return "wrong-form";
		if (id.value.length > REFUSAL_CODE_MAX_CHARACTERS || !REFUSAL_CODE.test(id.value)) return "wrong-form";
		return Object.freeze({
			kind: "refused",
			id: id.value
		});
	}
	if (kind.value !== "connection") return "wrong-form";
	const own = Reflect.ownKeys(answer);
	const statesPort = own.includes("port");
	const statesMember = own.includes("member");
	if (!hasExactKeys(answer, [
		"kind",
		"fields",
		...statesPort ? ["port"] : [],
		...statesMember ? ["member"] : []
	])) return "wrong-form";
	const fields = discoveredFieldsOf(answer);
	if (typeof fields === "string") return fields;
	const connection = {
		kind: "connection",
		fields
	};
	if (statesPort) {
		const port = readOwn(answer, "port");
		if (port.kind !== "data" || !Number.isInteger(port.value)) return "wrong-form";
		const value = port.value;
		if (value < 1 || value > RESOURCE_PORT_MAX) return "wrong-form";
		connection.port = value;
	}
	if (statesMember) {
		const member = readOwn(answer, "member");
		if (member.kind !== "data" || typeof member.value !== "string" || member.value.length > RESOURCE_MEMBER_MAX_CHARACTERS || !RESOURCE_MEMBER.test(member.value)) return "wrong-form";
		connection.member = member.value;
	}
	return Object.freeze(connection);
}
/** The answer of an inventory check that reads nothing of the text, one frozen value. */
const UNREAD_INVENTORY = Object.freeze({ kind: "unread" });
/**
* An inventory check's problem held to its rules: a text of 1 to `INVENTORY_CHECK_PROBLEM_MAX_CHARACTERS` code units
* holding no control character, no format character and no line or paragraph separator, since Studio shows it on one
* line as the package wrote it. A name not listed is held to its length alone (`inventoryCheckOf`).
*/
function inventoryProblemRefusal(value) {
	const refusal = textRefusal(value, INVENTORY_CHECK_PROBLEM_MAX_CHARACTERS, true);
	if (refusal !== void 0) return refusal;
	if (SENTENCE_CONTROL_CHARACTER.test(value)) return "control-character";
	return REQUEST_FORMAT_CHARACTER.test(value) ? "format-character" : void 0;
}
/**
* An inventory check's answer, held to its form and bounds and copied into Studio's own frozen record: a plain record
* whose own `kind` is `unread` alone, or `checked` beside exactly `notListed`, a plain list of at most
* `INVENTORY_CHECK_NAMES_MAX` names of 1 to `INVENTORY_CHECK_NAME_MAX_CHARACTERS` code units, its length read before
* any item, and `problem`, null or a text of 1 to `INVENTORY_CHECK_PROBLEM_MAX_CHARACTERS` code units holding no
* control character, no format character and no line or paragraph separator. A name is data and may hold any
* character, as a catalog capture's table name may: a name a request writes with a zero width non-joiner, ordinary in
* Persian, is one the database can hold, and Studio quotes every name it shows. Every member is read by its own data
* descriptor, so a getter is refused and never called.
*/
function inventoryCheckOf(answer) {
	if (!isPlainRecord(answer)) return "wrong-form";
	const kind = readOwn(answer, "kind");
	if (kind.kind !== "data") return "wrong-form";
	if (kind.value === "unread") return hasExactKeys(answer, ["kind"]) ? UNREAD_INVENTORY : "wrong-form";
	if (kind.value !== "checked" || !hasExactKeys(answer, [
		"kind",
		"notListed",
		"problem"
	])) return "wrong-form";
	const listed = readOwn(answer, "notListed");
	const stated = readOwn(answer, "problem");
	if (listed.kind !== "data" || stated.kind !== "data" || !isPlainList(listed.value)) return "wrong-form";
	const list = listed.value;
	if (list.length > 256) return "over-bound";
	const notListed = [];
	for (let index = 0; index < list.length; index += 1) {
		const item = readOwn(list, String(index));
		if (item.kind !== "data") return "wrong-form";
		const refusal = textRefusal(item.value, 512, true);
		if (refusal !== void 0) return refusal;
		notListed.push(item.value);
	}
	if (stated.value !== null) {
		const refusal = inventoryProblemRefusal(stated.value);
		if (refusal !== void 0) return refusal;
	}
	return Object.freeze({
		kind: "checked",
		notListed: Object.freeze(notListed),
		problem: stated.value
	});
}
/** A plan statement's decline with no sentence, one frozen value. */
const DECLINED_WITHOUT_SENTENCE = Object.freeze({ declined: null });
/**
* A plan statement's answer, held to its form and copied into Studio's own frozen record: a plain record of exactly an
* own data `statement` or exactly an own data `declined`. A statement is a text of at least one UTF-8 byte and at most
* the bytes of `statement`, the one Studio handed the function, plus `PLAN_STATEMENT_SLACK_BYTES`, refused as
* `over-bound` past it before it is read further; it must read as exactly one statement under `grammar`, the grammar
* Studio handed (`countCodeStatements`), and lead with `EXPLAIN` under it (`readLeadingKeyword`), each failure
* `wrong-form`. So a statement that is not a plan of the one statement asked is never sent. A decline is null or a
* sentence of 1 to `PLAN_DECLINE_MAX_CHARACTERS` code units holding no control character, no format character and no
* line or paragraph separator, since a person reads it on one line as the package wrote it.
*/
function planStatementOf(answer, statement, grammar) {
	if (!isPlainRecord(answer)) return "wrong-form";
	if (hasExactKeys(answer, ["declined"])) {
		const declined = readOwn(answer, "declined");
		if (declined.kind !== "data") return "wrong-form";
		if (declined.value === null) return DECLINED_WITHOUT_SENTENCE;
		const refusal = textRefusal(declined.value, PLAN_DECLINE_MAX_CHARACTERS, true);
		if (refusal !== void 0) return refusal;
		const sentence = declined.value;
		if (SENTENCE_CONTROL_CHARACTER.test(sentence)) return "control-character";
		if (REQUEST_FORMAT_CHARACTER.test(sentence)) return "format-character";
		return Object.freeze({ declined: sentence });
	}
	if (!hasExactKeys(answer, ["statement"])) return "wrong-form";
	const built = readOwn(answer, "statement");
	if (built.kind !== "data") return "wrong-form";
	const bound = new TextEncoder().encode(statement).length + 256;
	const refusal = textRefusal(built.value, bound);
	if (refusal !== void 0) return refusal;
	const text = built.value;
	if (countCodeStatements(text, grammar) !== 1) return "wrong-form";
	if (readLeadingKeyword(text, grammar)?.keyword !== "EXPLAIN") return "wrong-form";
	return Object.freeze({ statement: text });
}
/** The roles a plan step may state, `PlanNodeRole`'s words. */
const PLAN_ROLES = Object.freeze([
	"full-scan",
	"index-scan",
	"scan",
	"join",
	"sort",
	"limit",
	"aggregate",
	"hash"
]);
/** The members a plan step may state, `PlanNode`'s. */
const PLAN_STEP_MEMBERS = Object.freeze([
	"label",
	"target",
	"detail",
	"role",
	"metrics",
	"filter",
	"index",
	"cacheHits",
	"diskReads",
	"children"
]);
/** The figures a plan step's metrics may state, `PlanNodeMetrics`'s. */
const PLAN_METRICS = Object.freeze([
	"estRows",
	"estCost",
	"actualRows",
	"actualTimeMs"
]);
/** Whether every own key of `record` is a text `allowed` lists, so a symbol key or an unknown member is refused. */
function hasOnlyKeys(record, allowed) {
	return Reflect.ownKeys(record).every((key) => typeof key === "string" && allowed.includes(key));
}
/** A finite number at an own data member that is required unless `optional`, undefined read as absent. */
function captureNumber(record, key, optional = false) {
	const read = readOwn(record, key);
	if (read.kind === "accessor") return "wrong-form";
	if (read.kind === "absent" || read.value === void 0) return optional ? { value: void 0 } : "wrong-form";
	return typeof read.value === "number" && Number.isFinite(read.value) ? { value: read.value } : "wrong-form";
}
/** One of `words` at an own data member that is required unless `optional`, undefined read as absent. */
function captureWord(record, key, words, optional = false) {
	const read = readOwn(record, key);
	if (read.kind === "accessor") return "wrong-form";
	if (read.kind === "absent" || read.value === void 0) return optional ? { value: void 0 } : "wrong-form";
	return words.includes(read.value) ? { value: read.value } : "wrong-form";
}
/**
* The metrics a plan step states, as Studio's own frozen record: a plain record of only the four figures of
* `PlanNodeMetrics`, each a finite number or left out.
*/
function planMetricsOf(value) {
	if (!isPlainRecord(value) || !hasOnlyKeys(value, PLAN_METRICS)) return "wrong-form";
	const entries = [];
	for (const name of PLAN_METRICS) {
		const read = captureNumber(value, name, true);
		if (typeof read === "string") return read;
		entries.push([name, read.value]);
	}
	return { value: definedRecord(entries) };
}
/**
* One plan step held to `PlanNode`'s form, its children listed but not read: a plain record of only `PlanNode`'s
* members, a `label` and a `children` list required; a `label`, `target` or `index` of at most
* `PLAN_LABEL_MAX_CHARACTERS` code units, a `detail` or `filter` of at most `PLAN_DETAIL_MAX_CHARACTERS`, the same
* bound, a `role` of `PlanNodeRole`'s words, `metrics` as `planMetricsOf` reads them, and `cacheHits` and `diskReads`
* finite numbers; an optional member stated as undefined is read as absent. The children are a plain list, each index
* an own data property, no hole.
*/
function planStepOf(value) {
	if (!isPlainRecord(value) || !hasOnlyKeys(value, PLAN_STEP_MEMBERS)) return "wrong-form";
	const label = captureText(value, "label", PLAN_LABEL_MAX_CHARACTERS);
	if (typeof label === "string") return label;
	const members = [["label", label.value]];
	for (const [key, max] of [["target", PLAN_LABEL_MAX_CHARACTERS], ["detail", PLAN_DETAIL_MAX_CHARACTERS]]) {
		const read = captureText(value, key, max, true);
		if (typeof read === "string") return read;
		members.push([key, read.value]);
	}
	const role = captureWord(value, "role", PLAN_ROLES, true);
	if (typeof role === "string") return role;
	members.push(["role", role.value]);
	const metrics = readOwn(value, "metrics");
	if (metrics.kind === "accessor") return "wrong-form";
	if (metrics.kind === "data" && metrics.value !== void 0) {
		const read = planMetricsOf(metrics.value);
		if (typeof read === "string") return read;
		members.push(["metrics", read.value]);
	}
	for (const [key, max] of [["filter", PLAN_DETAIL_MAX_CHARACTERS], ["index", PLAN_LABEL_MAX_CHARACTERS]]) {
		const read = captureText(value, key, max, true);
		if (typeof read === "string") return read;
		members.push([key, read.value]);
	}
	for (const key of ["cacheHits", "diskReads"]) {
		const read = captureNumber(value, key, true);
		if (typeof read === "string") return read;
		members.push([key, read.value]);
	}
	const listed = readOwn(value, "children");
	if (listed.kind !== "data" || !isPlainList(listed.value)) return "wrong-form";
	const list = listed.value;
	const children = [];
	for (let index = 0; index < list.length; index += 1) {
		const child = readOwn(list, String(index));
		if (child.kind !== "data") return "wrong-form";
		children.push(child.value);
	}
	return {
		members: members.filter(([, member]) => member !== void 0),
		children
	};
}
/**
* A plan's root step and every step under it, held to `planStepOf`'s form and copied into Studio's own frozen steps:
* walked depth first with a list in place of the call stack, at most `PLAN_STEPS_MAX` steps in all, counted before a
* step's children are listed for the walk, so a step that is its own child, or a list of children past the bound, is
* refused as `over-bound` without being walked; and at most `PLAN_DEPTH_MAX` steps deep, the root one deep.
*/
function planRootOf(value) {
	const roots = [];
	const copies = [];
	const pending = [{
		value,
		depth: 1,
		into: roots
	}];
	let read = 0;
	while (pending.length > 0) {
		const next = pending.pop();
		if (next.depth > 256) return "over-bound";
		read += 1;
		const step = planStepOf(next.value);
		if (typeof step === "string") return step;
		if (read + pending.length + step.children.length > 2e4) return "over-bound";
		const children = [];
		const copy = Object.fromEntries([...step.members, ["children", children]]);
		next.into.push(copy);
		copies.push({
			step: copy,
			children
		});
		for (let index = step.children.length - 1; index >= 0; index -= 1) pending.push({
			value: step.children[index],
			depth: next.depth + 1,
			into: children
		});
	}
	for (const { step, children } of copies) {
		Object.freeze(children);
		Object.freeze(step);
	}
	return { value: roots[0] };
}
/** One finding of a costed plan, as Studio's own frozen record of `PlanFinding`'s three members. */
function planFindingOf(value) {
	if (!isPlainRecord(value) || !hasExactKeys(value, [
		"severity",
		"title",
		"description"
	])) return "wrong-form";
	const severity = captureWord(value, "severity", [
		"critical",
		"warning",
		"info"
	]);
	if (typeof severity === "string") return severity;
	const title = captureText(value, "title", PLAN_LABEL_MAX_CHARACTERS);
	if (typeof title === "string") return title;
	const description = captureText(value, "description", PLAN_DETAIL_MAX_CHARACTERS);
	if (typeof description === "string") return description;
	return { value: Object.freeze({
		severity: severity.value,
		title: title.value,
		description: description.value
	}) };
}
/** One insight of a costed plan, as Studio's own frozen record of `PlanInsight`'s three members. */
function planInsightOf(value) {
	if (!isPlainRecord(value) || !hasExactKeys(value, [
		"label",
		"value",
		"status"
	])) return "wrong-form";
	const label = captureText(value, "label", PLAN_LABEL_MAX_CHARACTERS);
	if (typeof label === "string") return label;
	const stated = captureText(value, "value", PLAN_LABEL_MAX_CHARACTERS);
	if (typeof stated === "string") return stated;
	const status = captureWord(value, "status", [
		"good",
		"warning",
		"critical"
	]);
	if (typeof status === "string") return status;
	return { value: Object.freeze({
		label: label.value,
		value: stated.value,
		status: status.value
	}) };
}
/** The members of a costed plan's costing, `PlanCosting`'s, each required. */
const PLAN_COSTING_MEMBERS = Object.freeze([
	"executed",
	"plannedRows",
	"executionTimeMs",
	"totalRows",
	"totalCost",
	"findings",
	"insights"
]);
/**
* A costed plan's costing, as Studio's own frozen record: a plain record of exactly `PlanCosting`'s members, `executed`
* a boolean, the four figures finite numbers, at most `PLAN_FINDINGS_MAX` findings and `PLAN_INSIGHTS_MAX` insights,
* each held to its form.
*/
function planCostingOf(value) {
	if (!isPlainRecord(value) || !hasExactKeys(value, PLAN_COSTING_MEMBERS)) return "wrong-form";
	const executed = captureBoolean(value, "executed");
	if (typeof executed === "string") return executed;
	const figures = [];
	for (const key of [
		"plannedRows",
		"executionTimeMs",
		"totalRows",
		"totalCost"
	]) {
		const read = captureNumber(value, key);
		if (typeof read === "string") return read;
		figures.push(read.value);
	}
	const findings = captureList(value, "findings", 256, planFindingOf);
	if (typeof findings === "string") return findings;
	const insights = captureList(value, "insights", 16, planInsightOf);
	if (typeof insights === "string") return insights;
	const [plannedRows, executionTimeMs, totalRows, totalCost] = figures;
	return { value: Object.freeze({
		executed: executed.value,
		plannedRows,
		executionTimeMs,
		totalRows,
		totalCost,
		findings: findings.value,
		insights: insights.value
	}) };
}
/** The UTF-8 bytes of `text` written as a JSON string, its quotes and escapes included. */
function jsonTextBytes(text) {
	if (text.length > 4194304) return text.length;
	return new TextEncoder().encode(JSON.stringify(text)).length;
}
/**
* A plan's raw value, held to the JSON value form and copied into Studio's own frozen value: null, a boolean, a finite
* number, a text, a plain list or a plain record of such, each member and index read by its own data descriptor, never
* through `JSON.stringify`, which would call a getter or a `toJSON` of the answer; anything else, a hole, a symbol key
* or an accessor is `wrong-form`. Walked with a list in place of the call stack, counting the UTF-8 bytes of its JSON
* text as it goes, and refused as `over-bound` once they pass `PLAN_RAW_MAX_BYTES`, before a list or a record is
* listed for the walk whose items alone would pass it; so a value that holds itself is refused, not walked forever.
*/
function planRawOf(value) {
	const root = {};
	const containers = [];
	const pending = [{
		value,
		into: root,
		key: "value"
	}];
	let bytes = 0;
	while (pending.length > 0) {
		const next = pending.pop();
		const item = next.value;
		let copy;
		if (item === null || typeof item === "boolean") {
			bytes += item === false ? 5 : 4;
			copy = item;
		} else if (typeof item === "number") {
			if (!Number.isFinite(item)) return "wrong-form";
			bytes += String(item).length;
			copy = item;
		} else if (typeof item === "string") {
			bytes += jsonTextBytes(item);
			copy = item;
		} else if (isPlainList(item)) {
			const list = item;
			bytes += 2 + Math.max(0, list.length - 1);
			if (bytes + list.length > 4194304) return "over-bound";
			const listCopy = [];
			for (let index = 0; index < list.length; index += 1) {
				const at = readOwn(list, String(index));
				if (at.kind !== "data") return "wrong-form";
				listCopy.push(void 0);
				pending.push({
					value: at.value,
					into: listCopy,
					key: String(index)
				});
			}
			containers.push(listCopy);
			copy = listCopy;
		} else if (isPlainRecord(item)) {
			const keys = Reflect.ownKeys(item);
			bytes += 2 + Math.max(0, keys.length - 1);
			const members = [];
			for (const key of keys) {
				if (typeof key !== "string") return "wrong-form";
				const at = readOwn(item, key);
				if (at.kind !== "data") return "wrong-form";
				bytes += jsonTextBytes(key) + 1;
				if (bytes + 1 > 4194304) return "over-bound";
				members.push([key, at.value]);
			}
			const recordCopy = compactRecord(members.map(([key]) => [key, void 0]));
			for (const [key, member] of members) pending.push({
				value: member,
				into: recordCopy,
				key
			});
			containers.push(recordCopy);
			copy = recordCopy;
		} else return "wrong-form";
		if (bytes > 4194304) return "over-bound";
		Object.defineProperty(next.into, next.key, {
			value: copy,
			enumerable: true,
			writable: true,
			configurable: true
		});
	}
	for (const container of containers) Object.freeze(container);
	return { value: root.value };
}
/** The members a drawn plan may state, `Plan`'s. */
const PLAN_MEMBERS = Object.freeze([
	"root",
	"raw",
	"costing",
	"processed"
]);
/**
* A drawn plan, held to `Plan`'s form and bounds and copied into Studio's own frozen value, every step, record and list
* it holds included: null, a renderer's answer for rows it cannot read; or a plain record of only `Plan`'s members:
* `root` and `raw` required, `root` a step tree as `planRootOf` reads it, or null only beside `costing`; `raw` as
* `planRawOf` reads it; `costing`, where stated, as `planCostingOf` reads it; and `processed`, where stated, a text of
* 1 to `PLAN_PROCESSED_MAX_CHARACTERS` code units. An optional member stated as undefined is read as absent.
*/
function drawnPlanOf(answer) {
	if (answer === null) return { value: null };
	if (!isPlainRecord(answer) || !hasOnlyKeys(answer, PLAN_MEMBERS)) return "wrong-form";
	const rootRead = readOwn(answer, "root");
	const rawRead = readOwn(answer, "raw");
	if (rootRead.kind !== "data" || rawRead.kind !== "data") return "wrong-form";
	const costingRead = readOwn(answer, "costing");
	if (costingRead.kind === "accessor") return "wrong-form";
	let costing;
	if (costingRead.kind === "data" && costingRead.value !== void 0) {
		const read = planCostingOf(costingRead.value);
		if (typeof read === "string") return read;
		costing = read.value;
	}
	const processed = captureText(answer, "processed", 64, true);
	if (typeof processed === "string") return processed;
	if (processed.value === "") return "empty";
	let root = null;
	if (rootRead.value === null) {
		if (costing === void 0) return "wrong-form";
	} else {
		const read = planRootOf(rootRead.value);
		if (typeof read === "string") return read;
		root = read.value;
	}
	const raw = planRawOf(rawRead.value);
	if (typeof raw === "string") return raw;
	return { value: Object.freeze({
		root,
		raw: raw.value,
		...costing !== void 0 && { costing },
		...processed.value !== void 0 && { processed: processed.value }
	}) };
}
/** The words a plan summary's access may state, `AgentPlanAccess`'s. */
const PLAN_ACCESSES = Object.freeze([
	"full-scan",
	"index",
	"mixed",
	"unknown"
]);
/**
* A plan summary, held to `AgentPlanSummary`'s form and copied into Studio's own frozen record: a plain record of only
* its members, `access` one of its four words, `estimatedRows` and `estimatedCost` finite numbers and
* `uninterpretedStep` a boolean, each of these three only where stated; one stated as undefined is read as absent.
*/
function planSummaryOf(answer) {
	if (!isPlainRecord(answer)) return "wrong-form";
	if (!hasOnlyKeys(answer, [
		"access",
		"estimatedRows",
		"estimatedCost",
		"uninterpretedStep"
	])) return "wrong-form";
	const access = captureWord(answer, "access", PLAN_ACCESSES);
	if (typeof access === "string") return access;
	const estimatedRows = captureNumber(answer, "estimatedRows", true);
	if (typeof estimatedRows === "string") return estimatedRows;
	const estimatedCost = captureNumber(answer, "estimatedCost", true);
	if (typeof estimatedCost === "string") return estimatedCost;
	const uninterpretedStep = captureBoolean(answer, "uninterpretedStep", true);
	if (typeof uninterpretedStep === "string") return uninterpretedStep;
	return definedRecord([
		["access", access.value],
		["estimatedRows", estimatedRows.value],
		["estimatedCost", estimatedCost.value],
		["uninterpretedStep", uninterpretedStep.value]
	]);
}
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
function checkFunctionAnswer(slot, answer, args) {
	if (answer instanceof Promise) return {
		kind: "refused",
		refusal: "thenable"
	};
	const form = FUNCTION_ANSWER_FORMS[slot];
	if (form === "plan-statement") {
		const [, statement, , grammar] = args;
		if (typeof statement !== "string" || typeof grammar !== "object" || grammar === null) throw new TypeError("checkFunctionAnswer: a plan statement is checked against the statement and the grammar its function was handed");
		const read = planStatementOf(answer, statement, grammar);
		if (typeof read === "string") return {
			kind: "refused",
			refusal: read
		};
		return {
			kind: "read",
			answer: read
		};
	}
	if (form === "plan") {
		const read = drawnPlanOf(answer);
		if (typeof read === "string") return {
			kind: "refused",
			refusal: read
		};
		return {
			kind: "read",
			answer: read.value
		};
	}
	if (form === "plan-summary") {
		const read = planSummaryOf(answer);
		if (typeof read === "string") return {
			kind: "refused",
			refusal: read
		};
		return {
			kind: "read",
			answer: read
		};
	}
	if (form === "estimates") {
		const [rows] = args;
		const estimates = estimatesOf(answer, Array.isArray(rows) ? rows.length : 0);
		if (typeof estimates === "string") return {
			kind: "refused",
			refusal: estimates
		};
		return {
			kind: "read",
			answer: estimates.map
		};
	}
	if (form === "column-values") {
		const [rows, most] = args;
		const read = columnValuesOf(answer, Array.isArray(rows) ? rows.length : 0, Number.isInteger(most) ? most : 0);
		if (typeof read === "string") return {
			kind: "refused",
			refusal: read
		};
		return {
			kind: "read",
			answer: read.value
		};
	}
	if (form === "catalog-rows") {
		const [, rows] = args;
		const read = catalogRowsOf(answer, Array.isArray(rows) ? rows.length : 0);
		if (typeof read === "string") return {
			kind: "refused",
			refusal: read
		};
		return {
			kind: "read",
			answer: read
		};
	}
	if (form === "tables") {
		const tables = tablesOf(answer, rowCount(args[0]));
		if (typeof tables === "string") return {
			kind: "refused",
			refusal: tables
		};
		return {
			kind: "read",
			answer: tables.map
		};
	}
	if (form === "request-reading") {
		const reading = readingOf(answer);
		if (typeof reading === "string") return {
			kind: "refused",
			refusal: reading
		};
		return {
			kind: "read",
			answer: reading
		};
	}
	if (form === "confirmation-reading") {
		const reading = confirmationReadingOf(answer);
		if (typeof reading === "string") return {
			kind: "refused",
			refusal: reading
		};
		return {
			kind: "read",
			answer: reading
		};
	}
	if (form === "connection-import") {
		const read = connectionImportOf(answer);
		if (typeof read === "string") return {
			kind: "refused",
			refusal: read
		};
		return {
			kind: "read",
			answer: read
		};
	}
	if (form === "paste-reading") {
		const reading = pasteReadingOf(answer);
		if (typeof reading === "string") return {
			kind: "refused",
			refusal: reading
		};
		return {
			kind: "read",
			answer: reading
		};
	}
	if (form === "discovered-connection") {
		const connection = discoveredConnectionOf(answer);
		if (typeof connection === "string") return {
			kind: "refused",
			refusal: connection
		};
		return {
			kind: "read",
			answer: connection
		};
	}
	if (form === "resource-connection") {
		const connection = resourceConnectionOf(answer);
		if (typeof connection === "string") return {
			kind: "refused",
			refusal: connection
		};
		return {
			kind: "read",
			answer: connection
		};
	}
	if (form === "inventory-check") {
		const check = inventoryCheckOf(answer);
		if (typeof check === "string") return {
			kind: "refused",
			refusal: check
		};
		return {
			kind: "read",
			answer: check
		};
	}
	if (form === "card-check") {
		const check = cardCheckOf(answer);
		if (typeof check === "string") return {
			kind: "refused",
			refusal: check
		};
		return {
			kind: "read",
			answer: check
		};
	}
	if (form === "match") return typeof answer === "boolean" ? {
		kind: "read",
		answer
	} : {
		kind: "refused",
		refusal: "wrong-form"
	};
	if (form === "seed-refusals") {
		const refusals = seedRefusalsOf(answer);
		if (typeof refusals === "string") return {
			kind: "refused",
			refusal: refusals
		};
		return {
			kind: "read",
			answer: refusals
		};
	}
	if (form === "typed-literal") {
		const literal = typedLiteralOf(answer);
		if (typeof literal === "string") return {
			kind: "refused",
			refusal: literal
		};
		return {
			kind: "read",
			answer: literal.value
		};
	}
	if (form === "ddl-statements") {
		const statements = ddlStatementsOf(answer);
		if (typeof statements === "string") return {
			kind: "refused",
			refusal: statements
		};
		return {
			kind: "read",
			answer: statements
		};
	}
	const refusal = form === "statement" ? textRefusal(answer, COMPOSED_STATEMENT_MAX_BYTES) : form === "fragment" ? textRefusal(answer, SHAPE_TEST_MAX_BYTES) : form === "request" ? requestRefusal(answer) : form === "kept-statement" ? textRefusal(answer, KEPT_STATEMENT_MAX_BYTES) : form === "declared-type" ? declaredTypeRefusal(answer) : form === "bound-edit" ? answer === null ? void 0 : sqlTextRefusal(answer, SQL_DDL_TEXT_MAX_BYTES) : form === "ddl-fragment" || form === "ddl-statement" ? sqlTextRefusal(answer, SQL_DDL_TEXT_MAX_BYTES) : textRefusal(answer, 128, true);
	return refusal === void 0 ? {
		kind: "read",
		answer
	} : {
		kind: "refused",
		refusal
	};
}

// src/calls/define-provider.ts
/**
* The provider module record and its check.
*
* A package's entry default-exports what `defineProvider` returns: `{ contract, manifest, impl }`, and `functions`, the
* package's function table, where it exports one. `checkProviderModule`
* reads any value as such a record and answers every way it is not one, each a refusal naming its rule and a JSON
* Pointer into the record. The loader runs it on the entry's default export, so a record another copy of the SDK built
* is checked by the host's copy.
*
* The check reads only what the calls need: the two contracts, the manifest's `calls` segment, its console facets, its
* object facets, its maintenance facets, its monitoring facets, and its Test Connection and agent facets, segments a
* manifest may leave out, each of which then offers none, each engine's facets, of each maintenance spec only whether
* it previews, the implementation's functions, and each engine's id and the names its agent overlay, its statement
* language's request form, confirmation and recommendation card, its dialect row, its connection string's seed check,
* its SQL text's command redaction and its connection import state at the function table's slots
* (`FUNCTION_TABLE_SLOTS`), which the table holds both ways: every name stated is an own function of the engine's
* table, and the table holds no other name and no engine the manifest does not declare. An engine's maintenance
* operation is admitted only where the manifest offers `maintenance.run`, a spec that previews only where it offers
* `maintenance.preview`, and an offered monitoring panel only where it offers `monitoring.panel`, and an agent reading
* only where the call that serves it is offered: a panel reading where it offers `monitoring.panel`, and health always,
* since the health call is mandatory. Validating the manifest against the schema is the loader's, which holds the
* schema bytes; a manifest is typed `unknown` here and read defensively, because a JSON import's type is wider than the
* manifest's and a cast would hide a mismatch. Every key the check reads is read as an own data property, by its
* descriptor: a method a class instance inherits is not read, and a getter is never called but refused, so the
* functions checked are the functions the host calls. No refusal carries a value of the manifest or the implementation;
* a contract is named only when it has the form `MAJOR.MINOR`.
*/
/** Every rule a definition refusal can name. */
const DEFINITION_REFUSAL_RULES = Object.freeze([
	"module-not-a-record",
	"contract-not-served",
	"manifest-unreadable",
	"property-not-data",
	"impl-key-unknown",
	"impl-segment-not-a-record",
	"call-missing",
	"facet-undeclared",
	"facet-unimplemented",
	"engine-facet-call-not-offered",
	"functions-not-a-record",
	"functions-engine-unknown",
	"function-missing",
	"function-undeclared",
	"function-not-a-function"
]);
/** Thrown by `defineProvider` with every refusal, its message their sentences. */
var ProviderDefinitionError = class extends Error {
	refusals;
	constructor(refusals) {
		super(refusals.map(definitionRefusalSentence).join(" "));
		this.name = "ProviderDefinitionError";
		this.refusals = Object.freeze([...refusals]);
	}
};
const RECORD_KEYS = Object.freeze([
	"contract",
	"manifest",
	"impl"
]);
/** The record's keys it may leave out: the function table, absent where the package exports none. */
const OPTIONAL_RECORD_KEYS = Object.freeze(["functions"]);
const IMPL_KEYS = Object.freeze([
	"open",
	"close",
	"health",
	"console",
	"objects",
	"maintenance",
	"monitoring",
	"testConnection",
	"agent"
]);
/** The mandatory calls at the top level of the implementation, in the order they are read. */
const MANDATORY_CALLS = Object.freeze([
	"open",
	"close",
	"health"
]);
const CONSOLE_KEYS = Object.freeze(["execute", ...CONSOLE_FACETS]);
const OFFERS = Object.freeze(["offered", "not-offered"]);
const REQUEST_FIELDS = EXECUTE_REQUEST_FIELDS;
/**
* The longest engine list the schema admits, its `/properties/engines/maxItems`; sdk/tests holds it
* to the schema file.
*/
const ENGINES_MAX = 64;
/**
* The longest maintenance, maintenance specs and agent readings lists the schema admits, each list's `maxItems` under
* `/$defs/facets/properties`: the size of the maintenance or readings vocabulary, since each item is listed once and a
* spec is stated once for each operation listed.
*/
const FACET_LISTS_MAX = Object.freeze({
	maintenance: 11,
	maintenanceSpecs: 11,
	agentReadings: 6
});
const CONTRACT_FORM = /^(0|[1-9][0-9]{0,8})\.(0|[1-9][0-9]{0,8})$/;
/**
* The own property `key` of `target`, read by its descriptor, with a `property-not-data` refusal at `pointer` when it
* is an accessor, whose getter is never called.
*/
function own(target, key, pointer, refusals) {
	const read = readOwn(target, key);
	if (read.kind === "accessor") refusals.push({
		rule: "property-not-data",
		pointer
	});
	return read;
}
/** A refusal of a contract at `pointer`, naming the contract when it has the form of one. */
function contractRefusal(value, pointer) {
	return typeof value === "string" && CONTRACT_FORM.test(value) ? {
		rule: "contract-not-served",
		pointer,
		contract: value
	} : {
		rule: "contract-not-served",
		pointer
	};
}
/**
* `fields[key]` as a record of fields, or undefined with a refusal at `pointer`: `property-not-data` for an accessor,
* `manifest-unreadable` for a value that is missing or no record.
*/
function manifestRecord(fields, key, pointer, refusals) {
	const read = own(fields, key, pointer, refusals);
	if (read.kind === "accessor") return void 0;
	const record = fieldsOf(valueOf(read));
	if (record === void 0) refusals.push({
		rule: "manifest-unreadable",
		pointer
	});
	return record;
}
/**
* The refusals of execute's `honours`: it must be a list of request fields, each listed once, or left out, which reads
* as honouring none. A list longer than the request fields cannot be one, so it is refused as `manifest-unreadable` by
* its length, before any item is read: a sparse array's length bounds no loop over it.
*/
function readHonours(execute, refusals) {
	const pointer = "/manifest/calls/console/execute/honours";
	const read = own(execute, "honours", pointer, refusals);
	if (read.kind === "accessor" || read.kind === "absent") return;
	const honours = valueOf(read);
	if (!Array.isArray(honours) || honours.length > REQUEST_FIELDS.length) {
		refusals.push({
			rule: "manifest-unreadable",
			pointer
		});
		return;
	}
	const seen = [];
	for (let index = 0; index < honours.length; index += 1) {
		const item = own(honours, String(index), `${pointer}/${index}`, refusals);
		if (item.kind === "accessor") continue;
		const field = valueOf(item);
		if (!REQUEST_FIELDS.includes(field) || seen.includes(field)) refusals.push({
			rule: "manifest-unreadable",
			pointer: `${pointer}/${index}`
		});
		seen.push(field);
	}
}
/**
* The facets the schema leaves optional, by contract name: each was added to the schema later, so a manifest that
* leaves one out does not offer it.
*/
const OPTIONAL_FACETS = Object.freeze([
	"objects.keyScan",
	"objects.edit",
	"objects.content",
	"objects.upload"
]);
/**
* The offers of `facets` in `segment`, the manifest's `calls.<segment>`, each recorded under its contract name, with a
* refusal for every offer that is of the wrong type or an accessor, or missing where the schema requires it; a facet of
* `OPTIONAL_FACETS` left out is recorded as not offered.
*/
function readOffers(segment, name, facets, offers, refusals) {
	for (const facet of facets) {
		const pointer = `/manifest/calls/${name}/${facet}`;
		const read = own(segment, facet, pointer, refusals);
		if (read.kind === "accessor") continue;
		if (read.kind === "absent" && OPTIONAL_FACETS.includes(`${name}.${facet}`)) {
			offers[`${name}.${facet}`] = false;
			continue;
		}
		const offer = valueOf(read);
		if (OFFERS.includes(offer)) offers[`${name}.${facet}`] = offer === "offered";
		else refusals.push({
			rule: "manifest-unreadable",
			pointer
		});
	}
}
/**
* The offers of `facets` in the optional segment `name` of `calls`, the manifest's calls, as `readOffers` records them,
* each recorded as not offered where the segment is left out.
*/
function readOptionalSegment(calls, name, facets, offers, refusals) {
	if (readOwn(calls, name).kind === "absent") {
		for (const facet of facets) offers[`${name}.${facet}`] = false;
		return;
	}
	const segment = manifestRecord(calls, name, `/manifest/calls/${name}`, refusals);
	if (segment !== void 0) readOffers(segment, name, facets, offers, refusals);
}
/**
* The manifest's console, object, maintenance, monitoring, Test Connection and agent facet offers, by contract name,
* each `true` when offered, `false` when not, and absent when it cannot be read, with a refusal for every key the check
* reads that is missing, of the wrong type or an accessor. The Test Connection and the agent segments, added to
* the schema later, may be left out, which records their facets as not offered (`readOptionalSegment`).
*/
function readCalls(manifest, refusals) {
	const offers = {};
	const calls = manifestRecord(manifest, "calls", "/manifest/calls", refusals);
	if (calls === void 0) return offers;
	const consoleCalls = manifestRecord(calls, "console", "/manifest/calls/console", refusals);
	if (consoleCalls !== void 0) {
		const execute = manifestRecord(consoleCalls, "execute", "/manifest/calls/console/execute", refusals);
		if (execute !== void 0) readHonours(execute, refusals);
		readOffers(consoleCalls, "console", CONSOLE_FACETS, offers, refusals);
	}
	const objectsCalls = manifestRecord(calls, "objects", "/manifest/calls/objects", refusals);
	if (objectsCalls !== void 0) readOffers(objectsCalls, "objects", OBJECTS_FACETS, offers, refusals);
	const maintenanceCalls = manifestRecord(calls, "maintenance", "/manifest/calls/maintenance", refusals);
	if (maintenanceCalls !== void 0) readOffers(maintenanceCalls, "maintenance", MAINTENANCE_FACETS, offers, refusals);
	const monitoringCalls = manifestRecord(calls, "monitoring", "/manifest/calls/monitoring", refusals);
	if (monitoringCalls !== void 0) readOffers(monitoringCalls, "monitoring", MONITORING_FACETS, offers, refusals);
	readOptionalSegment(calls, "testConnection", TEST_CONNECTION_FACETS, offers, refusals);
	readOptionalSegment(calls, "agent", AGENT_FACETS, offers, refusals);
	return offers;
}
/** Each facet list's member, whose absent reading a facet list left out is read as. */
const FACET_LIST_MEMBERS = Object.freeze({
	maintenance: "engines[].facets.maintenance",
	maintenanceSpecs: "engines[].facets.maintenanceSpecs",
	agentReadings: "engines[].facets.agentReadings"
});
/**
* The facet list `list` of an engine's `facets`, or undefined with a refusal at its pointer: its absent reading, the
* empty list, where the facets leave it out (`absentReading`), so it refuses nothing; `property-not-data` for an
* accessor, `manifest-unreadable` for a value that is no list or is longer than the schema admits, refused by its
* length before any item is read, since a sparse array's length bounds no loop over it.
*/
function facetList(facets, list, pointer, refusals) {
	const read = own(facets, list, pointer, refusals);
	if (read.kind === "accessor") return void 0;
	if (read.kind === "absent") return absentReading(FACET_LIST_MEMBERS[list]);
	const items = valueOf(read);
	if (Array.isArray(items) && items.length <= FACET_LISTS_MAX[list]) return items;
	refusals.push({
		rule: "manifest-unreadable",
		pointer
	});
}
/**
* The refusals of an engine's monitoring panels: each must be a facet offer, and an offered one is refused by name as
* `engine-facet-call-not-offered` where the manifest declares `monitoring.panel` not-offered. An offer that could not
* be read refuses nothing more here, since its own refusal names it.
*/
function readMonitoring(facets, at, offers, refusals) {
	const monitoring = manifestRecord(facets, "monitoring", `${at}/facets/monitoring`, refusals);
	if (monitoring === void 0) return;
	for (const panel of Object.keys(monitoring)) {
		const pointer = `${at}/facets/monitoring/${token(panel)}`;
		const read = own(monitoring, panel, pointer, refusals);
		if (read.kind === "accessor") continue;
		const offer = valueOf(read);
		if (!OFFERS.includes(offer)) refusals.push({
			rule: "manifest-unreadable",
			pointer
		});
		else if (offer === "offered" && offers["monitoring.panel"] === false) refusals.push({
			rule: "engine-facet-call-not-offered",
			pointer,
			name: "monitoring.panel"
		});
	}
}
/**
* The refusals of an engine's maintenance list: each operation listed is refused by name as
* `engine-facet-call-not-offered` where the manifest declares `maintenance.run` not-offered. An offer that could not be
* read refuses nothing more here, since its own refusal names it; no item is read, since its vocabulary is the
* validator's.
*/
function readMaintenance(facets, at, offers, refusals) {
	const pointer = `${at}/facets/maintenance`;
	const items = facetList(facets, "maintenance", pointer, refusals);
	if (items === void 0 || offers["maintenance.run"] !== false) return;
	for (let item = 0; item < items.length; item += 1) refusals.push({
		rule: "engine-facet-call-not-offered",
		pointer: `${pointer}/${item}`,
		name: "maintenance.run"
	});
}
/**
* The refusals of an engine's maintenance specs, of which only `preview` is read: each spec must be a record whose
* `preview` is a boolean, and one that previews is refused by name as `engine-facet-call-not-offered` where the
* manifest declares `maintenance.preview` not-offered. Every other rule of a spec is the validator's.
*/
function readMaintenanceSpecs(facets, at, offers, refusals) {
	const pointer = `${at}/facets/maintenanceSpecs`;
	const specs = facetList(facets, "maintenanceSpecs", pointer, refusals);
	if (specs === void 0) return;
	for (let index = 0; index < specs.length; index += 1) {
		const spec = manifestRecord(specs, String(index), `${pointer}/${index}`, refusals);
		if (spec === void 0) continue;
		const previewPointer = `${pointer}/${index}/preview`;
		const read = own(spec, "preview", previewPointer, refusals);
		if (read.kind === "accessor") continue;
		const preview = valueOf(read);
		if (typeof preview !== "boolean") refusals.push({
			rule: "manifest-unreadable",
			pointer: previewPointer
		});
		else if (preview && offers["maintenance.preview"] === false) refusals.push({
			rule: "engine-facet-call-not-offered",
			pointer: previewPointer,
			name: "maintenance.preview"
		});
	}
}
/**
* The refusals of an engine's agent readings: a panel reading, one `AGENT_READING_PANELS` names a panel for, is refused
* by name as `engine-facet-call-not-offered` where the manifest declares `monitoring.panel` not-offered, and `health`,
* which the mandatory health call serves, is never refused. An offer that could not be read refuses nothing more here,
* since its own refusal names it; an item outside the readings vocabulary is the validator's.
*/
function readAgentReadings(facets, at, offers, refusals) {
	const pointer = `${at}/facets/agentReadings`;
	const items = facetList(facets, "agentReadings", pointer, refusals);
	if (items === void 0 || offers["monitoring.panel"] !== false) return;
	for (let index = 0; index < items.length; index += 1) {
		const read = own(items, String(index), `${pointer}/${index}`, refusals);
		if (read.kind === "accessor") continue;
		const reading = valueOf(read);
		if (typeof reading === "string" && Object.hasOwn(AGENT_READING_PANELS, reading) && AGENT_READING_PANELS[reading] !== null) refusals.push({
			rule: "engine-facet-call-not-offered",
			pointer: `${pointer}/${index}`,
			name: "monitoring.panel"
		});
	}
}
/**
* The refusals of one engine's facets, in the order the schema states them: its monitoring panels, its maintenance
* list, its maintenance specs and its agent readings.
*/
function readFacets(engine, at, offers, refusals) {
	const facets = manifestRecord(engine, "facets", `${at}/facets`, refusals);
	if (facets === void 0) return;
	readMonitoring(facets, at, offers, refusals);
	readMaintenance(facets, at, offers, refusals);
	readMaintenanceSpecs(facets, at, offers, refusals);
	readAgentReadings(facets, at, offers, refusals);
}
/**
* The refusals of each engine's facets. An engine list longer than the schema admits is refused as
* `manifest-unreadable` by its length, before any engine is read: a sparse array's length bounds no loop over it.
*/
function readEngines(manifest, offers, refusals) {
	const read = own(manifest, "engines", "/manifest/engines", refusals);
	if (read.kind === "accessor") return;
	const engines = valueOf(read);
	if (!Array.isArray(engines) || engines.length > ENGINES_MAX) {
		refusals.push({
			rule: "manifest-unreadable",
			pointer: "/manifest/engines"
		});
		return;
	}
	for (let index = 0; index < engines.length; index += 1) {
		const at = `/manifest/engines/${index}`;
		const item = own(engines, String(index), at, refusals);
		if (item.kind === "accessor") continue;
		const engine = fieldsOf(valueOf(item));
		if (engine === void 0) refusals.push({
			rule: "manifest-unreadable",
			pointer: at
		});
		else readFacets(engine, at, offers, refusals);
	}
}
/**
* The refusals of `facets` under `segmentImpl`, the implementation's `<segment>`, against the offers the manifest
* declares: an offered facet with no function of its own, and a key for one declared not-offered.
*/
function readFacetImpls(segmentImpl, segment, facets, offers, refusals) {
	for (const facet of facets) {
		const name = `${segment}.${facet}`;
		const offered = offers[name];
		const pointer = `/impl/${segment}/${facet}`;
		const read = own(segmentImpl, facet, pointer, refusals);
		if (read.kind === "accessor") continue;
		if (offered === true && typeof valueOf(read) !== "function") refusals.push({
			rule: "facet-unimplemented",
			pointer,
			name
		});
		else if (offered === false && read.kind === "data") refusals.push({
			rule: "facet-undeclared",
			pointer,
			name
		});
	}
}
/**
* The implementation's `<segment>` read as a record, with an `impl-key-unknown` refusal for each key not in `keys`.
* A segment that is present and not a record, such as `null`, a string or an array, is refused by name as
* `impl-segment-not-a-record`, and like an accessor nothing under it is read; an absent one, or one that is
* `undefined`, reads as a record of no key.
*/
function segmentOf(impl, segment, keys, refusals) {
	const pointer = `/impl/${segment}`;
	const read = own(impl, segment, pointer, refusals);
	if (read.kind === "accessor") return { unread: true };
	const value = valueOf(read);
	const fields = fieldsOf(value);
	if (value !== void 0 && fields === void 0) {
		refusals.push({
			rule: "impl-segment-not-a-record",
			pointer,
			key: segment
		});
		return { unread: true };
	}
	for (const key of Object.keys(fields ?? {})) if (!keys.includes(key)) refusals.push({
		rule: "impl-key-unknown",
		pointer: `/impl/${segment}/${token(key)}`,
		key
	});
	return {
		unread: false,
		fields
	};
}
/** The refusals of the implementation against the facets the manifest offers. */
function readImpl(value, offers, refusals) {
	const impl = fieldsOf(value);
	for (const key of Object.keys(impl ?? {})) if (!IMPL_KEYS.includes(key)) refusals.push({
		rule: "impl-key-unknown",
		pointer: `/impl/${token(key)}`,
		key
	});
	for (const call of MANDATORY_CALLS) {
		const pointer = `/impl/${call}`;
		const read = own(impl, call, pointer, refusals);
		if (read.kind !== "accessor" && typeof valueOf(read) !== "function") refusals.push({
			rule: "call-missing",
			pointer,
			name: call
		});
	}
	const consoleSegment = segmentOf(impl, "console", CONSOLE_KEYS, refusals);
	if (!consoleSegment.unread) {
		const consoleImpl = consoleSegment.fields;
		const execute = own(consoleImpl, "execute", "/impl/console/execute", refusals);
		if (execute.kind !== "accessor" && typeof valueOf(execute) !== "function") refusals.push({
			rule: "call-missing",
			pointer: "/impl/console/execute",
			name: "console.execute"
		});
		readFacetImpls(consoleImpl, "console", CONSOLE_FACETS, offers, refusals);
	}
	const objectsSegment = segmentOf(impl, "objects", OBJECTS_FACETS, refusals);
	if (!objectsSegment.unread) readFacetImpls(objectsSegment.fields, "objects", OBJECTS_FACETS, offers, refusals);
	const maintenanceSegment = segmentOf(impl, "maintenance", MAINTENANCE_FACETS, refusals);
	if (!maintenanceSegment.unread) readFacetImpls(maintenanceSegment.fields, "maintenance", MAINTENANCE_FACETS, offers, refusals);
	const monitoringSegment = segmentOf(impl, "monitoring", MONITORING_FACETS, refusals);
	if (!monitoringSegment.unread) readFacetImpls(monitoringSegment.fields, "monitoring", MONITORING_FACETS, offers, refusals);
	const testConnectionSegment = segmentOf(impl, "testConnection", TEST_CONNECTION_FACETS, refusals);
	if (!testConnectionSegment.unread) readFacetImpls(testConnectionSegment.fields, "testConnection", TEST_CONNECTION_FACETS, offers, refusals);
	const agentSegment = segmentOf(impl, "agent", AGENT_FACETS, refusals);
	if (!agentSegment.unread) readFacetImpls(agentSegment.fields, "agent", AGENT_FACETS, offers, refusals);
}
/**
* Each engine's id and the names it states at the function table's slots, by engine index, with a
* refusal for every key read that is an accessor or of another type than the schema states there. An engine whose id
* is not text is read as stating nothing, refused at its id. A list the engines' read refused is read as no engine.
*/
function readStatedNames(manifest, refusals) {
	const read = readOwn(manifest, "engines");
	const engines = valueOf(read);
	if (!Array.isArray(engines) || engines.length > ENGINES_MAX) return [];
	const stated = [];
	for (let index = 0; index < engines.length; index += 1) {
		const at = `/manifest/engines/${index}`;
		const engine = fieldsOf(valueOf(readOwn(engines, String(index))));
		if (engine === void 0) continue;
		const id = own(engine, "id", `${at}/id`, refusals);
		if (id.kind === "accessor") continue;
		if (typeof valueOf(id) !== "string") {
			refusals.push({
				rule: "manifest-unreadable",
				pointer: `${at}/id`
			});
			continue;
		}
		const slots = readFunctionSlots(engine);
		for (const unread of slots.unread) refusals.push({
			rule: unread.kind === "accessor" ? "property-not-data" : "manifest-unreadable",
			pointer: `${at}${unread.pointer}`
		});
		stated.push({
			id: valueOf(id),
			at,
			names: [...slots.names]
		});
	}
	return stated;
}
/**
* The refusals of the record's function table against the names the manifest states: the table, where present, and
* each engine's table in it, a plain record (`functions-not-a-record`); every key of the table an engine the manifest
* declares (`functions-engine-unknown`); every name an engine states an own function of its table, refused at the slot
* that states it where it is absent (`function-missing`) and at the table's key where it is no function
* (`function-not-a-function`); and every key of an engine's table a name it states (`function-undeclared`). An absent
* table, or an absent engine table, is a table of no name. Nothing under a table that is no record is read.
*/
function readFunctions(manifest, record, refusals) {
	const stated = readStatedNames(manifest, refusals);
	const tableRead = own(record, "functions", "/functions", refusals);
	if (tableRead.kind === "accessor") return;
	const table = valueOf(tableRead);
	if (table !== void 0 && !isPlainRecord(table)) {
		refusals.push({
			rule: "functions-not-a-record",
			pointer: "/functions"
		});
		return;
	}
	for (const key of Object.keys(table ?? {})) if (!stated.some((engine) => engine.id === key)) refusals.push({
		rule: "functions-engine-unknown",
		pointer: `/functions/${token(key)}`,
		key
	});
	for (const engine of stated) {
		const at = `/functions/${token(engine.id)}`;
		const engineRead = own(table, engine.id, at, refusals);
		if (engineRead.kind === "accessor") continue;
		const engineTable = valueOf(engineRead);
		if (engineTable !== void 0 && !isPlainRecord(engineTable)) {
			refusals.push({
				rule: "functions-not-a-record",
				pointer: at
			});
			continue;
		}
		const names = engine.names.map((item) => item.name);
		for (const name of new Set(names)) {
			const pointer = `${at}/${token(name)}`;
			const exported = own(engineTable, name, pointer, refusals);
			if (exported.kind === "absent") {
				for (const item of engine.names) if (item.name === name) refusals.push({
					rule: "function-missing",
					pointer: `${engine.at}${item.slot}`
				});
			} else if (exported.kind === "data" && typeof exported.value !== "function") refusals.push({
				rule: "function-not-a-function",
				pointer
			});
		}
		for (const key of Object.keys(engineTable ?? {})) if (!names.includes(key)) refusals.push({
			rule: "function-undeclared",
			pointer: `${at}/${token(key)}`,
			key
		});
	}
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
function checkProviderModule(value) {
	if (!isPlainRecord(value)) return [{
		rule: "module-not-a-record",
		pointer: ""
	}];
	const keyRefusals = [...Object.keys(value).filter((key) => !RECORD_KEYS.includes(key) && !OPTIONAL_RECORD_KEYS.includes(key)), ...RECORD_KEYS.filter((key) => !Object.hasOwn(value, key))].map((key) => ({
		rule: "module-not-a-record",
		pointer: "",
		key
	}));
	if (keyRefusals.length > 0) return keyRefusals;
	const refusals = [];
	const manifestRead = own(value, "manifest", "/manifest", refusals);
	if (manifestRead.kind === "accessor") return refusals;
	const manifest = fieldsOf(valueOf(manifestRead));
	if (manifest === void 0) return [{
		rule: "manifest-unreadable",
		pointer: "/manifest"
	}];
	const contract = own(value, "contract", "/contract", refusals);
	if (contract.kind === "data" && contract.value !== "0.1") refusals.push(contractRefusal(contract.value, "/contract"));
	const manifestContract = own(manifest, "contract", "/manifest/contract", refusals);
	if (manifestContract.kind === "absent") refusals.push({
		rule: "manifest-unreadable",
		pointer: "/manifest/contract"
	});
	else if (manifestContract.kind === "data" && manifestContract.value !== "0.1") refusals.push(contractRefusal(manifestContract.value, "/manifest/contract"));
	if (refusals.length > 0) return refusals;
	const offers = readCalls(manifest, refusals);
	readEngines(manifest, offers, refusals);
	const impl = own(value, "impl", "/impl", refusals);
	if (impl.kind === "data") readImpl(impl.value, offers, refusals);
	readFunctions(manifest, value, refusals);
	return refusals;
}
/** `value` frozen, with every object and array it holds, at every depth. */
function deepFreeze(value) {
	if (typeof value === "object" && value !== null) {
		for (const item of Object.values(value)) deepFreeze(item);
		Object.freeze(value);
	}
	return value;
}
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
function defineProvider(manifest, impl, functions) {
	const table = functions === void 0 ? {} : { functions };
	const refusals = checkProviderModule({
		contract: "0.1",
		manifest,
		impl,
		...table
	});
	if (refusals.length > 0) throw new ProviderDefinitionError(refusals);
	const copy = deepFreeze(structuredClone(manifest));
	Object.freeze(impl.console);
	if (impl.objects !== void 0) Object.freeze(impl.objects);
	if (impl.maintenance !== void 0) Object.freeze(impl.maintenance);
	if (impl.monitoring !== void 0) Object.freeze(impl.monitoring);
	if (impl.testConnection !== void 0) Object.freeze(impl.testConnection);
	if (impl.agent !== void 0) Object.freeze(impl.agent);
	if (functions !== void 0) {
		for (const engineTable of Object.values(functions)) Object.freeze(engineTable);
		Object.freeze(functions);
	}
	return Object.freeze({
		contract: "0.1",
		manifest: copy,
		impl: Object.freeze(impl),
		...table
	});
}
/**
* A refusal in one sentence for people, naming where it is and, for a key, which, each quoted as a JSON string so the
* sentence stays one line; never a value of the manifest or the implementation.
*/
function definitionRefusalSentence(refusal) {
	const at = refusal.pointer === "" ? "the top level" : JSON.stringify(refusal.pointer);
	const key = JSON.stringify(refusal.key ?? "");
	const name = refusal.name === void 0 ? "" : ` ${refusal.name}`;
	switch (refusal.rule) {
		case "module-not-a-record": return refusal.key === void 0 ? `The value at ${at} is not a provider module record, a plain object with exactly the keys contract, manifest and impl, and functions where it has a function table.` : `The key ${key} is missing from the provider module record at ${at}, or is not one of its keys contract, manifest, impl and functions.`;
		case "contract-not-served": return refusal.contract === void 0 ? `The value at ${at} is not the provider contract this SDK serves.` : `The value at ${at} names provider contract ${refusal.contract}, which this SDK does not serve.`;
		case "manifest-unreadable": return `The manifest value at ${at}, which defining a provider reads, is missing or not of the type the provider contract defines there.`;
		case "impl-key-unknown": return `The implementation has the key ${key} at ${at}, for which the provider contract defines no call.`;
		case "impl-segment-not-a-record": return `The implementation segment ${key} at ${at} is not a record of its calls, an object that is not an array, so nothing under it was read.`;
		case "call-missing": return `The implementation has no function of its own at ${at} for a mandatory call${name}.`;
		case "property-not-data": return `The value at ${at} is an accessor, whose getter was not called, where the provider contract reads only a data property.`;
		case "facet-undeclared": return `The implementation has the key${name} at ${at}, a facet the manifest declares not-offered.`;
		case "facet-unimplemented": return `The manifest offers the facet${name}, for which the implementation has no function of its own at ${at}.`;
		case "engine-facet-call-not-offered": return `The engine facet at ${at} is offered, and the manifest does not offer the call${name} that serves it.`;
		case "functions-not-a-record": return `The function table at ${at} is not a record keyed by name, an object that is not an array, so nothing under it was read.`;
		case "functions-engine-unknown": return `The function table has the key ${key} at ${at}, an engine the manifest does not declare.`;
		case "function-missing": return `The manifest names a function at ${at}, which the function table does not export as an own property.`;
		case "function-undeclared": return `The function table has the key ${key} at ${at}, a name the manifest states at none of the function table's slots.`;
		case "function-not-a-function": return `The function table's value at ${at}, a name the manifest states, is not a function.`;
	}
}

// src/calls/deadline.ts
/** The longest delay a timer waits on Node.js, which runs a longer one after one millisecond. */
const TIMER_MAX_MS = 0x7fffffff;
/**
* Whether `value` is a statement timeout a host may hand an open (`OpenContext.statementTimeoutMs`): a whole number of
* milliseconds from 1 to the longest delay a timer waits. The one check of that range: the testing kit's open context
* frame refuses any other value, and Studio's host raises one as a host defect before a package's open is called, so
* zero, a fraction or NaN never reaches a package.
*/
function isStatementTimeout(value) {
	return typeof value === "number" && Number.isInteger(value) && value >= 1 && value <= TIMER_MAX_MS;
}
/** How long a cleanup call may take: a close, or the cancel a stopped wait sends. */
const CLEANUP_DEADLINE_MS = 1e4;
/**
* How long the host waits for an open of an engine whose manifest leaves `connection.connectBudgetMs` out, and for
* its Test connection, in milliseconds from the open's start. An engine
* states its own budget there when its connect takes longer.
*/
const DEFAULT_CONNECT_BUDGET_MS = 7e4;
/**
* @throws {RangeError} When `deadline` is not a finite number, a host defect.
*/
function checkDeadline(deadline) {
	if (typeof deadline !== "number" || !Number.isFinite(deadline)) throw new RangeError("The call deadline must be a finite number of epoch milliseconds.");
}
/**
* The signal a host passes in a call's context: aborted at `deadline` with a DOMException named `TimeoutError`, or with
* `caller`'s own reason when `caller` aborts first. A deadline already past answers a signal already aborted, and a
* caller already aborted answers its reason.
*
* @throws {RangeError} For a deadline that is not a finite number, or one further ahead than a timer waits, both host
* defects, before any signal is built.
*/
function deadlineSignal(deadline, caller) {
	checkDeadline(deadline);
	const remaining = Math.ceil(deadline - Date.now());
	if (remaining > TIMER_MAX_MS) throw new RangeError(`The call deadline must be at most ${TIMER_MAX_MS} milliseconds ahead, the longest a timer waits.`);
	const timeout = remaining <= 0 ? AbortSignal.abort(new DOMException("The call's deadline has passed.", "TimeoutError")) : AbortSignal.timeout(remaining);
	return caller === void 0 ? timeout : AbortSignal.any([caller, timeout]);
}
/**
* A cleanup call's own context: a deadline `CLEANUP_DEADLINE_MS` after now, a signal that aborts only at it, never one
* that already aborted, and `env`, the reader of the call it cleans up after, by reference, with `socketEgress`, that
* call's socket egress service, by reference where it is given, and `studioVersion`, that call's Studio version, where
* it is given; a context without either carries none.
*/
function cleanupContext(env, socketEgress, studioVersion) {
	const deadline = Date.now() + CLEANUP_DEADLINE_MS;
	return {
		deadline,
		signal: deadlineSignal(deadline),
		env,
		...socketEgress !== void 0 && { socketEgress },
		...studioVersion !== void 0 && { studioVersion }
	};
}
/**
* Why a call with the context `ctx` must not start: `call-deadline-passed` at `/deadline` when `Date.now()` has reached
* the deadline, then `call-signal-aborted` at `/signal` when the signal has aborted; none when the call may start.
*
* @throws {RangeError} For a deadline that is not a finite number, a host defect.
*/
function checkCallStart(ctx) {
	checkDeadline(ctx.deadline);
	const refusals = [];
	if (Date.now() >= ctx.deadline) refusals.push({
		rule: "call-deadline-passed",
		pointer: "/deadline"
	});
	if (ctx.signal.aborted) refusals.push({
		rule: "call-signal-aborted",
		pointer: "/signal"
	});
	return refusals;
}
/**
* Throws when a call with the context `ctx` must not start, as `checkCallStart` answers, the signal's reason as the
* error's cause when the signal has aborted.
*
* @throws {CallRefusalError} With every refusal `checkCallStart` answers.
* @throws {RangeError} For a deadline that is not a finite number, a host defect.
*/
function refuseCallStart(ctx) {
	const refusals = checkCallStart(ctx);
	if (refusals.length === 0) return;
	throw new CallRefusalError(refusals, ctx.signal.aborted ? { cause: ctx.signal.reason } : void 0);
}
/**
* The host's wait on `answer`, a provider's answer, ended by `signal`.
*
* When `answer` settles first, the wait settles the same way, a rejection with the same error, and its listener on
* `signal` is removed, so a long-lived signal gathers none. When `signal` aborts first, or had aborted already, the
* wait rejects with the signal's reason at once, and `answer` keeps a handler for its value and for its error that
* calls `late` once with its outcome, by reference. The host's `late` closes what a late answer handed over and logs a late
* failure. A `late` that throws is a host defect, and its error is a detached rejection.
*/
function awaitWithin(answer, signal, late) {
	return new Promise((resolve, reject) => {
		let abandoned = false;
		const stop = () => {
			abandoned = true;
			reject(signal.reason);
		};
		if (signal.aborted) stop();
		else signal.addEventListener("abort", stop, { once: true });
		answer.then((value) => {
			signal.removeEventListener("abort", stop);
			if (abandoned) late({
				kind: "answered",
				value
			});
			else resolve(value);
		}, (error) => {
			signal.removeEventListener("abort", stop);
			if (abandoned) late({
				kind: "failed",
				error
			});
			else reject(error);
		});
	});
}

// src/calls/cautions.ts
/**
* An open's cautions.
*
* An engine declares its Test Connection cautions in its manifest, each a sentence in the package's own words with a
* slot `{name}` for each count it carries (`cautions` of its declaration); its `open` names the ones that apply, with
* their counts (`OpenAnswer.cautions`). `checkOpenCautions` reads what an open answered there against the engine's
* declared cautions, every member by its own data descriptor, so no getter is called, and answers each named caution
* with the declaration itself and a frozen copy of its counts, or the refusals, each `open-answer-unreadable` pointed
* into the open answer and never carrying a value of it. Never throws. `cautionText` writes a named caution's sentence
* with its counts, the text Test Connection shows, so a package's own test reads what Studio shows.
*
* Browser-safe: it imports types, the leaf table of absent readings and the defensive readers only.
*/
/** The greatest count a caution's value holds, 2^31 - 1. */
const COUNT_MAX = 0x7fffffff;
/** Whether `value` is a count a caution carries: an integer from 0 to `COUNT_MAX`. */
function isCautionCount(value) {
	return typeof value === "number" && Number.isInteger(value) && value >= 0 && value <= COUNT_MAX;
}
/** A refusal of the open answer at `pointer`, or of the key `name` there, which the declaration does not state. */
function unreadable$1(pointer, name) {
	return name === void 0 ? {
		rule: "open-answer-unreadable",
		pointer
	} : {
		rule: "open-answer-unreadable",
		pointer,
		name
	};
}
/**
* The counts `answered` holds for `caution`, at `pointer`, the item's `values`: absent, or present with the value
* `undefined`, where the caution declares no value, and otherwise a plain record whose own keys are exactly the
* declared names, each an own data count (`isCautionCount`). A key the caution does not declare is refused by name,
* then each declared name the record does not hold as a count at its pointer.
*/
function countsOf(caution, item, pointer, refusals) {
	const declared = caution.values ?? absentReading("engines[].cautions[].values");
	const read = readOwn(item, "values");
	const absent = read.kind === "absent" || read.kind === "data" && read.value === void 0;
	if (declared.length === 0) {
		if (absent) return Object.freeze({});
		refusals.push(unreadable$1(pointer));
		return;
	}
	if (read.kind !== "data" || !isPlainRecord(read.value)) {
		refusals.push(unreadable$1(pointer));
		return;
	}
	const record = read.value;
	const names = declared.map((value) => value.name);
	const before = refusals.length;
	for (const key of Object.getOwnPropertyNames(record)) if (!names.includes(key)) refusals.push(unreadable$1(pointerTo(pointer, key), key));
	const counts = {};
	for (const name of names) {
		const value = readOwn(record, name);
		if (value.kind === "data" && isCautionCount(value.value)) counts[name] = value.value;
		else refusals.push(unreadable$1(pointerTo(pointer, name)));
	}
	return refusals.length === before ? Object.freeze(counts) : void 0;
}
/**
* `answered`, an open answer's `cautions`, read against `declared`, the cautions its engine declares (none where
* undefined): an own data array, refused at `/cautions` otherwise, whose length is read once and refused there where it
* is no count or longer than `declared`, before any item is read; then each index in order, a hole or an accessor
* refused at it, each item a plain record of `id` and, where its caution declares values, `values`: a key other than
* those two refused by name; an `id` that is missing, an accessor, no text, no declared caution's or one an earlier item
* named, refused at `/cautions/<i>/id`; and its counts read by `countsOf`. Never throws.
*/
function checkOpenCautions(declared, answered) {
	const list = "/cautions";
	const cautions = declared ?? [];
	const refusals = [];
	const named = [];
	try {
		if (!Array.isArray(answered)) return {
			kind: "refused",
			refusals: [unreadable$1(list)]
		};
		const length = readOwn(answered, "length");
		if (length.kind !== "data" || typeof length.value !== "number" || length.value > cautions.length) return {
			kind: "refused",
			refusals: [unreadable$1(list)]
		};
		const seen = /* @__PURE__ */ new Set();
		for (let index = 0; index < length.value; index += 1) {
			const at = pointerTo(list, index);
			const read = readOwn(answered, String(index));
			if (read.kind !== "data" || !isPlainRecord(read.value)) {
				refusals.push(unreadable$1(at));
				continue;
			}
			const item = read.value;
			for (const key of Object.getOwnPropertyNames(item)) if (key !== "id" && key !== "values") refusals.push(unreadable$1(pointerTo(at, key), key));
			const id = readOwn(item, "id");
			const caution = id.kind === "data" && typeof id.value === "string" && !seen.has(id.value) ? cautions.find((candidate) => candidate.id === id.value) : void 0;
			if (caution === void 0) {
				refusals.push(unreadable$1(`${at}/id`));
				continue;
			}
			seen.add(caution.id);
			const values = countsOf(caution, item, `${at}/values`, refusals);
			if (values !== void 0) named.push(Object.freeze({
				caution,
				values
			}));
		}
	} catch {
		return {
			kind: "refused",
			refusals: [unreadable$1(list)]
		};
	}
	return refusals.length > 0 ? {
		kind: "refused",
		refusals: Object.freeze(refusals)
	} : {
		kind: "named",
		named: Object.freeze(named)
	};
}
/**
* The text of `named`, as Test Connection shows it: its caution's `sentenceOne` where the caution declares exactly one
* value, a count, and that count is 1, and its `sentence` otherwise, each slot `{name}` written as its count in decimal
* digits with no grouping.
*
* @throws {TypeError} For a slot whose value `named` does not hold: the validator admits no slot its caution does not
* declare and `checkOpenCautions` answers every declared value, so only a caller that built `named` itself reaches it.
*/
function cautionText(named) {
	const { caution, values } = named;
	const declared = caution.values ?? absentReading("engines[].cautions[].values");
	return (declared.length === 1 && declared[0]?.kind === "count" && values[declared[0].name] === 1 && caution.sentenceOne !== void 0 ? caution.sentenceOne : caution.sentence).replace(/\{([a-z][a-z0-9]*)\}/g, (_slot, name) => {
		if (!Object.hasOwn(values, name)) throw new TypeError(`The named caution holds no value for its slot ${JSON.stringify(name)}.`);
		return String(values[name]);
	});
}

// src/calls/freeze.ts
/**
* The contexts and requests the host passes, deep-frozen.
*
* The host passes every context and request through these functions on every call, in every environment, so a
* provider that writes to what the host passed fails at the line that writes, the same way in a test and in production.
* Both freeze in place, so the host builds a fresh context and request for each call.
*
* What is frozen is data in the value codec's domain: every plain object and array, at every depth, walked by every own
* key, symbols included. A `Uint8Array` and a valid `Date` are left as they are, since JavaScript cannot freeze a typed
* array's elements and a date's time is no property. Anything else is a host defect and is refused by its JSON Pointer
* before anything is frozen: any other object, a function, an invalid `Date` (a NaN time, which `encodeValue` refuses
* as "an invalid Date"), an accessor property, by its own pointer and without calling its getter, so the object behind
* it is never left unfrozen, and a symbol-keyed property, by the pointer of the object that holds it, since a JSON
* Pointer cannot name a symbol. The context's `signal`, `env`, `socketEgress` and `readAllowance`, and an open
* context's `metadataEgress`, are host services, not data, and are left exactly as the host passed them: a frozen
* AbortSignal can no longer be aborted or listened to on Node.
*/
/** The context members that are host services, never frozen. */
const SERVICES = Object.freeze([
	"signal",
	"env",
	"socketEgress",
	"readAllowance",
	"metadataEgress"
]);
/**
* Every plain object and array `value` holds, at every depth, into `found`, a set local to one call; each object once,
* so a cycle ends.
*
* @throws {TypeError} For an object that is not a plain object, an array, a `Uint8Array` or a valid `Date`, for a
* function, or for a member `collectMembers` refuses, naming its JSON Pointer.
*/
function collect(value, pointer, found) {
	if (typeof value === "function") throw outsideDomain(pointer);
	if (typeof value !== "object" || value === null) return;
	if (value instanceof Date) {
		if (Number.isNaN(Date.prototype.getTime.call(value))) throw refused(pointer, "is an invalid Date, which encodeValue refuses");
		return;
	}
	if (value instanceof Uint8Array || found.has(value)) return;
	if (!Array.isArray(value) && !isPlainRecord(value)) throw outsideDomain(pointer);
	found.add(value);
	collectMembers(value, pointer, found, []);
}
/**
* The members of `holder`, at `pointer`, by every own key but those in `skip`, each into `found` as `collect` reads it.
*
* @throws {TypeError} For a symbol-keyed property, naming the pointer of `holder`; for an accessor property, naming its
* own pointer, its getter never called; or for a member `collect` refuses.
*/
function collectMembers(holder, pointer, found, skip) {
	for (const key of Reflect.ownKeys(holder)) {
		if (typeof key === "symbol") throw refused(pointer, "holds a symbol-keyed property, which a JSON Pointer cannot name");
		if (skip.includes(key)) continue;
		const read = readOwn(holder, key);
		if (read.kind === "accessor") throw refused(pointerTo(pointer, key), "is an accessor property, whose getter the host does not call");
		collect(valueOf(read), pointerTo(pointer, key), found);
	}
}
function refused(pointer, what) {
	const at = pointer === "" ? "the top level" : JSON.stringify(pointer);
	return /* @__PURE__ */ new TypeError(`The value at ${at} ${what}, so the host cannot pass it frozen.`);
}
function outsideDomain(pointer) {
	return refused(pointer, "is outside the value codec's domain, neither a plain object, an array, a Uint8Array nor a Date");
}
/**
* `value`, with every plain object and array it holds frozen in place, at every depth; a `Uint8Array` and a valid `Date`
* are left as they are, and a primitive is returned as it is. Nothing is frozen when anything is refused.
*
* @throws {TypeError} For any other object, a function, an invalid `Date`, an accessor property or a symbol-keyed
* property, naming its JSON Pointer.
*/
function freezeData(value) {
	const found = /* @__PURE__ */ new Set();
	collect(value, "", found);
	for (const item of found) Object.freeze(item);
	return value;
}
/**
* `ctx`, frozen in place: every member but `signal`, `env`, `socketEgress`, `readAllowance` and `metadataEgress` as
* `freezeData` freezes it, then the context record itself. Those five are left exactly as they are. Nothing is frozen when anything is
* refused.
*
* @throws {TypeError} For a symbol-keyed property of the context, or a member that is an accessor or holds what
* `freezeData` refuses, naming its JSON Pointer.
*/
function freezeContext(ctx) {
	const found = /* @__PURE__ */ new Set([ctx]);
	collectMembers(ctx, "", found, SERVICES);
	for (const item of found) Object.freeze(item);
	return ctx;
}

// src/calls/test-connection-check.ts
/** The most cautions one check answers: the bound of the cautions an engine declares. */
const CHECK_CAUTIONS_MAX = 16;
/**
* The longest caution text a check answers, in UTF-16 code units: room for a caution that names a server's objects,
* each quoted and escaped, of which the longest a legacy check writes was measured at 2,569 code units.
*/
const CHECK_CAUTION_TEXT_MAX = 4096;
/**
* How long, in milliseconds, Studio waits for a Test Connection check, from the moment it calls it, at most: the
* check's `ctx.deadline` is the earlier of this bound and the test's own deadline. A check sizes its own probes by it.
*/
const TEST_CONNECTION_CHECK_BUDGET_MS = 15e3;
/**
* The characters a caution's text never holds, the ones a declared caution sentence excludes: the control characters
* (U+0000 to U+001F, U+007F to U+009F), the line and paragraph separators, the bidi embeddings, overrides and isolates,
* and the direction marks.
*/
const EXCLUDED = /[\u0000-\u001f\u007f-\u009f\u061c\u200e\u200f\u2028-\u202e\u2066-\u2069]/;
/** The form of a caution's id: a declared caution id's. */
const ID_FORM = /^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/;
/** The longest id. */
const ID_MAX = 32;
/** A refusal of the answer at `pointer`, or of the key `name` there, which the form does not define. */
function unreadable(pointer, name) {
	return name === void 0 ? {
		rule: "test-connection-answer-unreadable",
		pointer
	} : {
		rule: "test-connection-answer-unreadable",
		pointer,
		name
	};
}
/** Whether `value` is a caution's text: a string of 1 to `CHECK_CAUTION_TEXT_MAX` code units, length first. */
function isCautionText(value) {
	return typeof value === "string" && value.length >= 1 && value.length <= 4096 && !EXCLUDED.test(value);
}
/** Whether `value` is a caution's id. */
function isCautionId(value) {
	return typeof value === "string" && value.length <= ID_MAX && ID_FORM.test(value);
}
/**
* The caution at `at`, read into a frozen copy, or undefined with its refusals: a plain record of an own data `text`
* and, optionally, an own data `id`, an own `id` of `undefined` reading as absent; any other key refused by name.
*/
function readCaution(item, at, refusals) {
	const before = refusals.length;
	for (const key of Object.getOwnPropertyNames(item)) if (key !== "text" && key !== "id") refusals.push(unreadable(pointerTo(at, key), key));
	const text = readOwn(item, "text");
	if (text.kind !== "data" || !isCautionText(text.value)) refusals.push(unreadable(`${at}/text`));
	const id = readOwn(item, "id");
	const absent = id.kind === "absent" || id.kind === "data" && id.value === void 0;
	if (!absent && (id.kind !== "data" || !isCautionId(id.value))) refusals.push(unreadable(`${at}/id`));
	if (refusals.length > before) return void 0;
	const copy = absent ? { text: text.value } : {
		text: text.value,
		id: id.value
	};
	return Object.freeze(copy);
}
/**
* `answer`, what a Test Connection check answered, read against the form: a plain record of exactly one own data key,
* `cautions`, any other key refused by name; an own data array, refused at `/cautions` otherwise, whose length is read
* once and refused there where it is no count or past `CHECK_CAUTIONS_MAX`, before any item is read; then each index in
* order, the first hole refused at it and ending the list, an accessor or an item that is no plain record refused at
* it, and each caution read by `readCaution`. A reading that throws, a revoked Proxy or a trap that throws, is refused
* at the pointer being read. Answers Studio's frozen copy of every caution, in order, where it refuses nothing.
*/
function checkTestConnectionAnswer(answer) {
	const refusals = [];
	const cautions = [];
	let at = "";
	try {
		if (!isPlainRecord(answer)) return {
			kind: "refused",
			refusals: [unreadable("")]
		};
		for (const key of Object.getOwnPropertyNames(answer)) if (key !== "cautions") refusals.push(unreadable(pointerTo("", key), key));
		at = "/cautions";
		const read = readOwn(answer, "cautions");
		const list = read.kind === "data" ? read.value : void 0;
		if (!Array.isArray(list)) return {
			kind: "refused",
			refusals: [...refusals, unreadable(at)]
		};
		const length = readOwn(list, "length");
		if (length.kind !== "data" || typeof length.value !== "number" || !Number.isInteger(length.value) || length.value > 16) return {
			kind: "refused",
			refusals: [...refusals, unreadable(at)]
		};
		for (let index = 0; index < length.value; index += 1) {
			at = pointerTo("/cautions", index);
			const item = readOwn(list, String(index));
			if (item.kind === "absent") {
				refusals.push(unreadable(at));
				break;
			}
			if (item.kind !== "data" || !isPlainRecord(item.value)) {
				refusals.push(unreadable(at));
				continue;
			}
			const caution = readCaution(item.value, at, refusals);
			if (caution !== void 0) cautions.push(caution);
		}
	} catch {
		refusals.push(unreadable(at));
	}
	if (refusals.length > 0) return {
		kind: "refused",
		refusals: Object.freeze(refusals)
	};
	return {
		kind: "read",
		answer: Object.freeze({ cautions: Object.freeze(cautions) })
	};
}

// src/calls/object-edit.ts
/**
* An object edit's bounds and the host's reading of what `objects.edit` answered.
*
* A package that offers `objects.edit` answers three things about one editable part of one object: what an apply would
* send (a plan), what the part holds now, and what an apply did. Studio decides everything else, so an answer is data
* Studio reads, never a decision it takes on trust. `checkEditAnswer` reads an answer once, against the SDK's form for
* its request's action, every member by its own data descriptor, so no getter is called and no inherited member is
* read, and answers a frozen copy Studio built from the values it read, so nothing the package keeps a reference to is
* read after the check, or the refusals, each `edit-answer-unreadable` pointed into the answer and never carrying a
* value of it. Any refusal refuses the whole answer, and nothing throws.
*
* What the check holds, beyond each record being exactly the members of the arm its discriminant names: every
* discriminant and class a member of its closed list; a step's segments, laid end to end and rendered over the
* request's text (a user segment its half-open range of the reader's text), equal to the step's text, so a preview of
* the segments is the text an apply sends; a unit within `EDIT_PLAN_EXECUTABLE_LIMIT`; a plan's preimage within
* `EDIT_CHARACTER_LIMIT` and never cut, since a plan is never built over a cut text; a current text within the same
* bound, cut only with a filled reason; every sentence and one-line datum (a command's name, arguments, trailing tokens
* and payload label, a pin's setting and value, a revision's token, basis and reason, a fact's source and observed
* value, `wrote`, a code, a hint, a language) a single line holding no control character, line or paragraph separator,
* or format character such as a bidi control or a zero-width character, since the preview claims to show what will be
* sent and such a character is the one thing it cannot show; each list within its `ANSWER_LIST_MAX` bound. A step's
* text and a preimage's or current text are the reader's and the database's, so they may hold any character.
*
* Browser-safe: it imports types, the defensive readers and the bounds only.
*/
/**
* The most UTF-16 code units a reader may submit for one part, and a plan's preimage or a current text may hold: equal
* to `SOURCE_CHARACTER_LIMIT` by construction, since a readable part must be a submittable one.
*/
const EDIT_CHARACTER_LIMIT = SOURCE_CHARACTER_LIMIT;
/**
* The most UTF-16 code units one apply sends, counted by `editUnitExecutableLength`: the reader's text plus whatever the
* package wraps around it, with room above `EDIT_CHARACTER_LIMIT` for that wrapping, and below the request body bound
* the plan comes back to Studio through.
*/
const EDIT_PLAN_EXECUTABLE_LIMIT = 12e5;
/**
* How many UTF-16 code units `unit` sends: every step's text of a statement unit; a command unit's name, its arguments,
* its payload's text and its trailing tokens. The payload's label is never sent, so it is not counted.
*/
function editUnitExecutableLength(unit) {
	if (unit.medium === "command") {
		const tokens = [...unit.arguments, ...unit.trailing ?? []];
		return unit.name.length + tokens.reduce((total, token) => total + token.length, 0) + unit.payload.text.length;
	}
	return unit.steps.reduce((total, step) => total + step.text.length, 0);
}
/**
* The characters a sentence or a one-line datum never holds: the control characters (Cc), the format characters (Cf:
* the bidi embeddings, overrides, isolates and marks, the zero-width characters, the byte order mark, the soft hyphen),
* and the line and paragraph separators (Zl, Zp).
*/
const NOT_ONE_LINE = /[\p{Cc}\p{Cf}\p{Zl}\p{Zp}]/u;
/** Refuses the member at `pointer`, or, where `name` is given, the key `name` there, which its form cannot have. */
function refuse(out, pointer, name) {
	out.push(name === void 0 ? {
		rule: "edit-answer-unreadable",
		pointer
	} : {
		rule: "edit-answer-unreadable",
		pointer,
		name
	});
}
/** `reader`, with a throw while it reads, a revoked Proxy or a trap that throws, refused at the value's pointer. */
function guarded(reader) {
	return (value, pointer, out) => {
		try {
			return reader(value, pointer, out);
		} catch {
			return refuse(out, pointer);
		}
	};
}
/** A reader of the values `admits` answers true for, each copied as it is. */
function scalar(admits) {
	return (value, pointer, out) => admits(value) ? value : refuse(out, pointer);
}
/** Exactly `expected`. */
function exactly(expected) {
	return scalar((value) => value === expected);
}
/** One of `words`, a closed list. */
function word(words) {
	return scalar((value) => typeof value === "string" && Object.hasOwn(words, value));
}
/** Text of at most `bound` code units, any character and empty included. */
function textWithin(bound) {
	return scalar((value) => typeof value === "string" && value.length <= bound);
}
/** A one-line datum: text of at most `SOURCE_CHARACTER_LIMIT` code units holding no `NOT_ONE_LINE` character. */
function isLine(value) {
	return typeof value === "string" && value.length <= 1e6 && !NOT_ONE_LINE.test(value);
}
const line = scalar(isLine);
/** A filled one-line datum or sentence: a one-line datum that is not empty or spaces only. */
const filledLine = scalar((value) => isLine(value) && value.trim() !== "");
const flag = scalar((value) => typeof value === "boolean");
/** A 1-based coordinate or a bound: a positive safe integer. */
const positive = scalar((value) => Number.isSafeInteger(value) && value >= 1);
/** A 0-based offset: a non-negative safe integer. */
const offset = scalar((value) => Number.isSafeInteger(value) && value >= 0);
const req = (read) => ({ read });
const opt = (read) => ({
	read,
	optional: true
});
/**
* A closed record of `members`, copied: a plain record, refused once at its pointer otherwise; each own key `members`
* does not name refused by name, in the answer's order; then each member in the form's order, a required one absent
* refused at its pointer, an optional one absent or `undefined` left out, an accessor refused, and a data value read by
* its reader. Answers a frozen copy of the members read, where nothing was refused.
*/
function recordOf(members) {
	return guarded((value, pointer, out) => {
		if (!isPlainRecord(value)) return refuse(out, pointer);
		const before = out.length;
		for (const key of Object.getOwnPropertyNames(value)) if (!Object.hasOwn(members, key)) refuse(out, pointerTo(pointer, key), key);
		const copy = {};
		for (const [key, member] of Object.entries(members)) {
			const at = pointerTo(pointer, key);
			const read = readOwn(value, key);
			if (read.kind === "absent" || member.optional === true && read.kind === "data" && read.value === void 0) {
				if (member.optional !== true) refuse(out, at);
				continue;
			}
			if (read.kind === "accessor") {
				refuse(out, at);
				continue;
			}
			const got = member.read(read.value, at, out);
			if (got !== void 0) copy[key] = got;
		}
		return out.length === before ? Object.freeze(copy) : void 0;
	});
}
/**
* A record of one of `arms`, chosen by its own data member `key`, a text or a boolean, and read as that arm's form,
* which names `key` too; a record whose `key` is absent, an accessor or no arm's is refused at `key`, and any other
* value at its pointer.
*/
function armsBy(key, arms) {
	return guarded((value, pointer, out) => {
		if (!isPlainRecord(value)) return refuse(out, pointer);
		const read = readOwn(value, key);
		const chosen = read.kind === "data" ? read.value : void 0;
		const name = typeof chosen === "string" || typeof chosen === "boolean" ? String(chosen) : void 0;
		if (name === void 0 || !Object.hasOwn(arms, name)) return refuse(out, pointerTo(pointer, key));
		return arms[name](value, pointer, out);
	});
}
/** Whether `key` is an index of a list of `length` items: a canonical array index below the length. */
function isIndexOf(key, length) {
	return /^(0|[1-9][0-9]*)$/.test(key) && Number(key) < length;
}
/**
* A list of `item`, copied: an own data array, refused at the list otherwise, whose length is read once from its own
* descriptor and refused at the list where it is no count, past `bound`, or 0 where the list is `filled`, before any
* item is read; each index then read in order, the first hole refused at its index and ending the list, an accessor
* refused at its index, and an own key that is neither an index nor `length` refused by name. Answers a frozen copy.
*/
function listOf(item, bound, filled = false) {
	return guarded((value, pointer, out) => {
		if (!Array.isArray(value)) return refuse(out, pointer);
		const read = readOwn(value, "length");
		const length = read.kind === "data" ? read.value : void 0;
		if (typeof length !== "number" || !Number.isSafeInteger(length) || length > bound || filled && length === 0) return refuse(out, pointer);
		const before = out.length;
		const items = [];
		for (let index = 0; index < length; index += 1) {
			const at = pointerTo(pointer, index);
			const member = readOwn(value, String(index));
			if (member.kind === "absent") return refuse(out, at);
			if (member.kind === "accessor") {
				refuse(out, at);
				continue;
			}
			const got = item(member.value, at, out);
			if (got !== void 0) items.push(got);
		}
		for (const key of Object.getOwnPropertyNames(value)) if (key !== "length" && !isIndexOf(key, length)) refuse(out, pointerTo(pointer, key), key);
		return out.length === before ? Object.freeze(items) : void 0;
	});
}
const STRATEGIES = Object.freeze({
	"guarded-atomic-batch": true,
	"transactional-replace": true,
	"replace-in-place-statement": true,
	"replace-in-place-command": true,
	"alter-in-place": true,
	"temp-name-test-create": true
});
const CONSEQUENCE_CLASSES = Object.freeze({
	"replaces-whole-container": true,
	"destroys-sibling-part": true,
	"destroys-overloads": true,
	"destroys-index": true,
	"destroys-comment": true,
	"forks-object": true,
	"transfers-security-principal": true,
	"changes-module-semantics": true
});
const REFUSAL_CLASSES = Object.freeze({
	identity: true,
	privilege: true,
	definition: true,
	guard: true,
	unsupported: true
});
const SCOPES = Object.freeze({
	server: true,
	connection: true
});
const COMMITTED = Object.freeze({
	unknown: true,
	"rolled-back": true
});
/** A user segment: a half-open range of the reader's text, refused at the segment where it starts after its end. */
const userSegment = (value, pointer, out) => {
	const segment = recordOf({
		from: req(exactly("user")),
		start: req(offset),
		end: req(offset)
	})(value, pointer, out);
	if (segment === void 0) return void 0;
	return segment.start <= segment.end ? segment : refuse(out, pointer);
};
const segment = armsBy("from", {
	provider: recordOf({
		from: req(exactly("provider")),
		text: req(textWithin(EDIT_PLAN_EXECUTABLE_LIMIT))
	}),
	user: userSegment
});
/**
* A step of a plan over `userText`, the request's text: its text, language and segments, each user segment's range
* within the reader's text, refused at the segment otherwise, and the segments rendered over the reader's text equal to
* the step's text, refused at the step otherwise.
*/
function stepOver(userText) {
	const read = recordOf({
		text: req(textWithin(EDIT_PLAN_EXECUTABLE_LIMIT)),
		language: req(filledLine),
		segments: req(listOf(segment, ANSWER_LIST_MAX.segments, true))
	});
	return (value, pointer, out) => {
		const step = read(value, pointer, out);
		if (step === void 0) return void 0;
		const before = out.length;
		step.segments.forEach((piece, index) => {
			if (piece.from === "user" && piece.end > userText.length) refuse(out, pointerTo(`${pointer}/segments`, index));
		});
		if (out.length !== before) return void 0;
		let rendered = "";
		for (const piece of step.segments) {
			rendered += piece.from === "provider" ? piece.text : userText.slice(piece.start, piece.end);
			if (rendered.length > step.text.length) return refuse(out, pointer);
		}
		return rendered === step.text ? step : refuse(out, pointer);
	};
}
/** The unit of a plan over `userText`: a statement or command unit, within `EDIT_PLAN_EXECUTABLE_LIMIT`. */
function unitOver(userText) {
	const step = stepOver(userText);
	const read = armsBy("medium", {
		statement: recordOf({
			medium: req(exactly("statement")),
			steps: req(listOf(step, ANSWER_LIST_MAX.steps, true))
		}),
		command: recordOf({
			medium: req(exactly("command")),
			name: req(filledLine),
			arguments: req(listOf(line, ANSWER_LIST_MAX.arguments)),
			payload: req(step),
			trailing: opt(listOf(line, ANSWER_LIST_MAX.trailing)),
			payloadLabel: opt(filledLine)
		})
	});
	return (value, pointer, out) => {
		const unit = read(value, pointer, out);
		if (unit === void 0) return void 0;
		return editUnitExecutableLength(unit) <= 12e5 ? unit : refuse(out, pointer);
	};
}
const pin = armsBy("mode", {
	asserted: recordOf({
		mode: req(exactly("asserted")),
		setting: req(filledLine),
		value: req(line)
	}),
	pinned: recordOf({
		mode: req(exactly("pinned")),
		setting: req(filledLine),
		value: req(line)
	})
});
const revision = armsBy("check", {
	guarded: recordOf({
		check: req(exactly("guarded")),
		token: req(filledLine),
		basis: req(filledLine),
		scope: req(word(SCOPES))
	}),
	compared: recordOf({
		check: req(exactly("compared")),
		token: req(filledLine),
		basis: req(filledLine),
		scope: req(word(SCOPES))
	}),
	unavailable: recordOf({
		check: req(exactly("unavailable")),
		reason: req(filledLine)
	})
});
const consequence = recordOf({
	loses: req(word(CONSEQUENCE_CLASSES)),
	fact: req(recordOf({
		source: req(filledLine),
		observed: req(filledLine)
	}))
});
const position = armsBy("within", {
	user: recordOf({
		within: req(exactly("user")),
		line: req(positive),
		column: req(positive)
	}),
	outside: recordOf({ within: req(exactly("outside")) }),
	none: recordOf({ within: req(exactly("none")) })
});
const refusal = recordOf({
	refusal: req(word(REFUSAL_CLASSES)),
	sentence: req(filledLine),
	code: opt(filledLine),
	hint: opt(filledLine),
	at: req(position)
});
/** A plan's preimage: the whole text the plan read, within `EDIT_CHARACTER_LIMIT`, never cut, so no `truncated`. */
const preimage = recordOf({
	text: req(textWithin(EDIT_CHARACTER_LIMIT)),
	language: req(filledLine)
});
/** A current text: within `EDIT_CHARACTER_LIMIT`, cut only with the bound and a filled reason. */
const currentText = recordOf({
	text: req(textWithin(EDIT_CHARACTER_LIMIT)),
	language: req(filledLine),
	truncated: opt(recordOf({
		limit: req(positive),
		reason: req(filledLine)
	}))
});
/** The form a plan answer to a request of the reader's text `userText` is read as. */
function planAnswerOver(userText) {
	return armsBy("built", {
		true: recordOf({
			built: req(exactly(true)),
			strategy: req(word(STRATEGIES)),
			unit: req(unitOver(userText)),
			session: req(listOf(pin, ANSWER_LIST_MAX.session)),
			revision: req(revision),
			consequences: req(listOf(consequence, ANSWER_LIST_MAX.consequences)),
			preimage: req(preimage)
		}),
		false: recordOf({
			built: req(exactly(false)),
			refusal: req(refusal)
		})
	});
}
const currentAnswer = recordOf({ current: req(currentText) });
const applyAnswer = armsBy("outcome", {
	applied: recordOf({
		outcome: req(exactly("applied")),
		revision: req(revision)
	}),
	"applied-with-collateral": recordOf({
		outcome: req(exactly("applied-with-collateral")),
		lost: req(listOf(consequence, ANSWER_LIST_MAX.consequences, true)),
		revision: req(revision)
	}),
	"applied-elsewhere": recordOf({
		outcome: req(exactly("applied-elsewhere")),
		undone: req(flag),
		wrote: opt(filledLine)
	}),
	conflict: armsBy("conflict", {
		"object-changed": recordOf({
			outcome: req(exactly("conflict")),
			conflict: req(exactly("object-changed")),
			current: req(currentText)
		}),
		"engine-refused-concurrent": recordOf({
			outcome: req(exactly("conflict")),
			conflict: req(exactly("engine-refused-concurrent")),
			sentence: req(filledLine),
			code: opt(filledLine)
		})
	}),
	refused: recordOf({
		outcome: req(exactly("refused")),
		refusal: req(refusal)
	}),
	interrupted: recordOf({
		outcome: req(exactly("interrupted")),
		committed: req(word(COMMITTED)),
		sentence: req(filledLine)
	})
});
/**
* `answer`, what `objects.edit` answered to `request`, read against the form of the request's action (the module
* docblock lists what each holds): a plan answer's steps against the request's text, a current answer, or an apply
* outcome. Answers Studio's frozen copy of the answer, typed as its action's form, where it refuses nothing, and its
* refusals, each `edit-answer-unreadable` at a pointer into the answer, otherwise. Never throws.
*/
function checkEditAnswer(request, answer) {
	const reader = request.action === "plan" ? planAnswerOver(request.text) : request.action === "current" ? currentAnswer : applyAnswer;
	const out = [];
	const copy = reader(answer, "", out);
	if (out.length > 0) return {
		kind: "refused",
		refusals: Object.freeze(out)
	};
	return {
		kind: "read",
		answer: copy
	};
}

export { AGENT_CARD_VALUE_RULES, AGENT_DNS_LABEL_PATTERN, AGENT_READING_COLUMNS_MAX, ANSWER_LIST_MAX, CALL_REFUSAL_KEY, CALL_REFUSAL_RULES, CAPTURE_NAME_MAX_CHARACTERS, CAPTURE_TEXT_MAX_CHARACTERS, CARD_CHECK_REFUSALS_MAX, CHECK_CAUTIONS_MAX, CHECK_CAUTION_TEXT_MAX, CLEANUP_DEADLINE_MS, COLUMN_VALUE_MAX_CHARACTERS, COMPOSED_STATEMENT_MAX_BYTES, CONFIRMATION_REFUSAL_MAX_CHARACTERS, CONFIRMATION_TARGETS_MAX, CONFIRMATION_TARGET_MAX_CHARACTERS, CONFIRMATION_TEXT_MAX_BYTES, CONFIRMATION_TYPED_TEXT_MAX_CHARACTERS, CONNECTION_IMPORT_ANSWER_MAX_CHARACTERS, CONNECTION_IMPORT_ENTRIES_MAX, CONNECTION_IMPORT_FIELDS_MAX, CONNECTION_IMPORT_NAME_MAX_CHARACTERS, CONNECTION_IMPORT_NOTICES_MAX, CONNECTION_IMPORT_REFUSALS_MAX, CONNECTION_IMPORT_SENTENCE_MAX_CHARACTERS, CONNECTION_IMPORT_TEXT_MAX_BYTES, CONNECTION_IMPORT_VALUE_MAX_CHARACTERS, CONNECTION_PASTE_FIELDS_MAX, CONNECTION_PASTE_SENTENCES_MAX, CONNECTION_PASTE_SENTENCE_MAX_CHARACTERS, CONNECTION_PASTE_TEXT_MAX_BYTES, CONNECTION_PASTE_VALUE_MAX_CHARACTERS, CONTENT_CHUNK_MAX_BYTES, CONTENT_TEXT_MAX, CallRefusalError, DEFAULT_CONNECT_BUDGET_MS, DEFINITION_REFUSAL_RULES, DIALECT_REQUEST_MAX_BYTES, DISCOVERED_FIELDS_MAX, DISCOVERED_VALUE_MAX_CHARACTERS, EDIT_CHARACTER_LIMIT, EDIT_PLAN_EXECUTABLE_LIMIT, ESTIMATE_NAME_MAX_CHARACTERS, FUNCTION_ANSWER_FORMS, FUNCTION_TABLE_SLOTS, INVENTORY_CHECK_NAMES_MAX, INVENTORY_CHECK_NAME_MAX_CHARACTERS, INVENTORY_CHECK_PROBLEM_MAX_CHARACTERS, KEPT_STATEMENT_MAX_BYTES, KEY_SCAN_OPAQUE_CURSOR_MAX_LENGTH, OVERVIEW_METRIC_TEXT_MAX, PLAN_DECLINE_MAX_CHARACTERS, PLAN_DEPTH_MAX, PLAN_DETAIL_MAX_CHARACTERS, PLAN_FINDINGS_MAX, PLAN_INSIGHTS_MAX, PLAN_LABEL_MAX_CHARACTERS, PLAN_PROCESSED_MAX_CHARACTERS, PLAN_RAW_MAX_BYTES, PLAN_STATEMENT_SLACK_BYTES, PLAN_STEPS_MAX, ProviderDefinitionError, REQUEST_IDENTITY_MAX_CHARACTERS, SEED_REFUSALS_MAX, SEED_REFUSAL_SENTENCE_MAX_CHARACTERS, SHAPE_TEST_MAX_BYTES, SOURCE_CHARACTER_LIMIT, SOURCE_PART_LIMIT, SQL_DDL_STATEMENTS_MAX, SQL_DDL_TEXT_MAX_BYTES, SQL_DECLARED_TYPE_MAX_CHARACTERS, SQL_LITERAL_MAX_BYTES, SQL_UNWRITABLE_MAX_CHARACTERS, STAT_TEXT_MAX, TEST_CONNECTION_CHECK_BUDGET_MS, TEST_DATA_ROWS_MAX, UPLOAD_NOTICES_MAX, UPLOAD_PARTS_MAX, UPLOAD_PART_BYTES, UPLOAD_TEXT_MAX, agentCardArguments, agentCardLeafPaths, agentCardValueSentence, applySourceBound, awaitWithin, boundSourceAnswer, callRefusalRecord, callRefusalSentence, cautionText, checkAgentFacet, checkAgentReadingAnswer, checkAgentReadingRequest, checkAgentReadingSession, checkCallStart, checkCancelAnswer, checkConsoleFacet, checkContentAnswer, checkContentRequest, checkEditAnswer, checkEditRequest, checkEndScopeAnswer, checkExecuteAnswer, checkExecuteRequest, checkFunctionAnswer, checkHealthAnswer, checkKeyScanAnswer, checkKeyScanRequest, checkMaintenanceFacet, checkMaintenancePreviewAnswer, checkMaintenancePreviewRequest, checkMaintenanceRunAnswer, checkMaintenanceRunRequest, checkMonitoringFacet, checkMonitoringPanelRequest, checkNewColumns, checkObjectsFacet, checkOpenCautions, checkPanelAnswer, checkPoolStatsAnswer, checkProviderModule, checkReadOnlyRequest, checkRefinement, checkSourceAnswer, checkSourceEnd, checkSourceRequest, checkTestConnectionAnswer, checkTestConnectionFacet, checkTreeAnswer, checkTreeRequest, checkUploadAnswer, checkUploadRequest, cleanupContext, confirmationConnection, deadlineSignal, declaredCardCheck, declaredExplainFormats, defineProvider, definitionRefusalSentence, dialectRequestArguments, dialectRowActionArguments, editUnitExecutableLength, fieldValueFault, freezeContext, freezeData, indentedJson, isContractField, isKeyScanCursor, isPlainRecord, isStatementTimeout, pointerTo, readAgentCardValues, readFunctionSlots, readOwn, refuseCallStart, runsStatementsOnHostThread, sessionCalls, sessionExplainFormat, sessionMaintenance, sessionObjectModel, sourceBoundTruncationReason, testDataRequestArguments, transactionalDdlNotGuaranteed, uploadPartBytes, valueOf };