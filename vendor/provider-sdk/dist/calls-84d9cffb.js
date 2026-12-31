import { CallRefusalError, checkNewColumns, checkSourceEnd, isPlainRecord, pointerTo, readOwn, refuseCallStart, valueOf } from "./object-edit-6a0ea02b.js";
import { encodedLengthWithin, encodedSparseRowLengthWithin } from "./codec-f4061510.js";
import "./reading-d2dcf055.js";
import "./results-63d0829d.js";
import { SESSION_STATES } from "./errors/index.js";
import "./types-0b29a7d5.js";

// src/calls/env.ts
/** Thrown when a package asks for an environment variable its manifest does not declare. */
var UndeclaredEnvironmentError = class extends Error {
	/** The name asked for. */
	variable;
	constructor(variable) {
		super(`The provider asked for the environment variable ${JSON.stringify(variable)}, which its manifest does not declare in runtime.env, so it was not read.`);
		this.name = "UndeclaredEnvironmentError";
		this.variable = variable;
	}
};
/**
* A reader over the names `declared` lists, which reads each through `read`. The caller builds one for each call it
* makes; the reader holds a frozen copy of the declared names and nothing else.
*/
function envReader(declared, read) {
	const names = Object.freeze((declared ?? []).map((declaration) => declaration.name));
	return Object.freeze({ get(name) {
		if (!names.includes(name)) throw new UndeclaredEnvironmentError(name);
		return read(name);
	} });
}

// src/calls/metadata-only.ts
/** A cell that does not fit its declared kind; the message names the column and the kind, never the value. */
var MetadataProjectionError = class MetadataProjectionError extends Error {
	column;
	kind;
	constructor(column, kind) {
		super(`The answer's ${JSON.stringify(column)} is not ${KIND_WORDS[kind]}, so the answer was withheld: a metadata-only read answers names, counts and flags, never a stored value.`);
		this.column = column;
		this.kind = kind;
		this.name = "MetadataProjectionError";
		Object.setPrototypeOf(this, MetadataProjectionError.prototype);
	}
};
const KIND_WORDS = Object.freeze({
	name: "a name of 1 to 512 printable characters",
	count: "a whole number from 0",
	flag: "true or false"
});
const MAX_NAME_LENGTH = 512;
/** Whether `text` holds a control character (C0, DEL or C1) or a line or paragraph separator. */
function holdsControl(text) {
	for (let index = 0; index < text.length; index += 1) {
		const code = text.charCodeAt(index);
		if (code <= 31 || code >= 127 && code <= 159 || code === 8232 || code === 8233) return true;
	}
	return false;
}
function fits(kind, value) {
	switch (kind) {
		case "name": return typeof value === "string" && value.length > 0 && value.length <= MAX_NAME_LENGTH && !holdsControl(value);
		case "count": return typeof value === "number" && Number.isSafeInteger(value) && value >= 0;
		case "flag": return typeof value === "boolean";
	}
}
/** The rows of `sources` under `projection`: the declared columns only, each cell checked against its kind. */
function projectMetadata(projection, sources) {
	const fields = [];
	for (const field of projection) {
		if (fields.includes(field.column)) throw new Error(`A metadata projection declares the column ${JSON.stringify(field.column)} twice.`);
		fields.push(field.column);
	}
	return {
		fields,
		rows: sources.map((source) => {
			const row = {};
			for (const field of projection) {
				const value = field.read(source);
				if (field.optional === true && (value === void 0 || value === null)) row[field.column] = null;
				else if (fits(field.kind, value)) row[field.column] = value;
				else throw new MetadataProjectionError(field.column, field.kind);
			}
			return row;
		})
	};
}
/** The capability's statement of `projections`: every operation's columns and kinds, without the readers. */
function declareMetadataOnly(projections) {
	return Object.freeze(Object.fromEntries(Object.entries(projections).map(([operation, fields]) => [operation, Object.freeze(fields.map(({ column, kind }) => Object.freeze({
		column,
		kind
	})))])));
}
/** The refusal of a metadata-only answer at `pointer`, naming the declared column `name` where one is given. */
function unreadable(pointer, name) {
	return {
		kind: "refused",
		refusals: [name === void 0 ? {
			rule: "metadata-only-answer-unreadable",
			pointer
		} : {
			rule: "metadata-only-answer-unreadable",
			pointer,
			name
		}]
	};
}
/** The own data property `key` of `target`, read by its descriptor once, so a getter is never called. */
function ownData(target, key) {
	if (typeof target !== "object" || target === null) return void 0;
	try {
		const descriptor = Object.getOwnPropertyDescriptor(target, key);
		return descriptor !== void 0 && "value" in descriptor ? { value: descriptor.value } : void 0;
	} catch {
		return;
	}
}
/** Whether `value` is a count: a non-negative safe integer. */
function isCount(value) {
	return typeof value === "number" && Number.isSafeInteger(value) && value >= 0;
}
/**
* The names of the first result's `length` columns, `columns` read by own data descriptor, or undefined where a column
* or its name is not own data text.
*/
function columnNames(columns, length) {
	const names = [];
	for (let index = 0; index < length; index += 1) {
		const name = ownData(ownData(columns, index)?.value, "name");
		if (name === void 0 || typeof name.value !== "string") return void 0;
		names.push(name.value);
	}
	return names;
}
/**
* The stated operation `results`, an execute answer's result list that `checkExecuteAnswer` admitted, answers: the
* first of `operations`, in declaration order, whose columns are the first result's column names, same count and same
* order. A list with no first result is refused at `/results`, and a first result whose columns are no stated
* operation's at `/results/0/columns`, never naming a column the answer wrote. Every member is read by its own data
* descriptor, and a column name only when some operation states as many columns as the result has, so at most the
* longest operation's column count of names is read. Never throws.
*/
function checkMetadataOnlyColumns(operations, results) {
	const resultCount = ownData(results, "length")?.value;
	const first = isCount(resultCount) && resultCount > 0 ? ownData(results, 0) : void 0;
	if (first === void 0 || typeof first.value !== "object" || first.value === null) return unreadable("/results");
	const columns = ownData(first.value, "columns")?.value;
	const length = ownData(columns, "length")?.value;
	if (!Array.isArray(columns) || !isCount(length) || length === 0) return unreadable("/results/0/columns");
	if (!operations.some((operation) => operation.columns.length === length)) return unreadable("/results/0/columns");
	const names = columnNames(columns, length);
	const operation = names === void 0 ? void 0 : operations.find((stated) => stated.columns.length === length && stated.columns.every((column, index) => column.column === names[index]));
	if (operation === void 0) return unreadable("/results/0/columns");
	return {
		kind: "read",
		answer: operation
	};
}
/**
* `rows`, a pumped page of an answer held to `operation` (`checkMetadataOnlyColumns`), read cell by cell: each of the
* operation's columns of each row read once by its own data descriptor, never through a `get` and never descending
* into the cell, so rows that share one array cost what distinct rows cost. The first cell that is a hole, an
* accessor, or neither null nor of its column's kind refuses the whole page at `/rows/<row>/<column>`, naming the
* declared column; otherwise the page is answered as fresh frozen rows of the cells read. Never throws.
*/
function checkMetadataOnlyRows(operation, rows) {
	const checked = [];
	for (let rowIndex = 0; rowIndex < rows.length; rowIndex += 1) {
		const row = rows[rowIndex];
		const cells = [];
		for (let columnIndex = 0; columnIndex < operation.columns.length; columnIndex += 1) {
			const { column, kind } = operation.columns[columnIndex];
			const cell = ownData(row, columnIndex);
			if (cell === void 0 || cell.value !== null && !fits(kind, cell.value)) return unreadable(`/rows/${rowIndex}/${columnIndex}`, column);
			cells.push(cell.value);
		}
		checked.push(Object.freeze(cells));
	}
	return {
		kind: "read",
		answer: Object.freeze(checked)
	};
}

// src/calls/pump.ts
/**
* The result pump, the host's side of a result source: run in the host's copy of the SDK so every package's batches are
* measured by one rule.
*
* `pumpRows` pulls one batch at a time, the pull being the credit, measures and checks every batch, hands its rows on,
* cuts the page by size, and closes the source once on every path. `pumpPage` is `pumpRows` that keeps the rows it is
* handed, for a host that needs them as values. The pump never keeps a source open across pages, and it starts no pull
* once the call's signal has aborted or its deadline has passed.
*
* Each row is measured once: every pull's limit carries the pump's own measure for that pull (`BatchLimit.measure`),
* a source sizes each row it answers with it, and the pump takes the size its measure recorded for that same row array
* and measures any other row itself. A pull's measure answers only during its pull. The measure stops at the page's
* byte limit: it reads a row's cells in order only until the size passes that limit, and answers one byte more than
* the limit for a larger row, so its work is bounded by the page and not by the row.
*/
/** Why a page ended: the source had no row left, the page held its rows, or it held its bytes. */
const PAGE_ENDS = Object.freeze([
	"done",
	"row-limit",
	"byte-limit"
]);
const LIMIT_NAMES = Object.freeze([
	"maxRows",
	"maxBytes",
	"batchMaxBytes"
]);
/** The members of a batch; the last two it has only where it says something by them. */
const BATCH_MEMBERS = Object.freeze([
	"rows",
	"done",
	"newColumns",
	"nextRowBytes"
]);
function readBatch(batch) {
	if (!isPlainRecord(batch)) return {
		kind: "refused",
		refusals: [{
			rule: "batch-malformed",
			pointer: ""
		}]
	};
	const refusals = [];
	const malformed = (pointer) => {
		refusals.push({
			rule: "batch-malformed",
			pointer
		});
	};
	for (const key of Object.getOwnPropertyNames(batch)) if (!BATCH_MEMBERS.includes(key)) malformed(pointerTo("", key));
	const rows = readOwn(batch, "rows");
	const done = readOwn(batch, "done");
	const newColumns = readOwn(batch, "newColumns");
	const nextRowBytes = readOwn(batch, "nextRowBytes");
	const rowsValue = rows.kind === "data" && Array.isArray(rows.value) ? rows.value : void 0;
	const doneValue = done.kind === "data" && typeof done.value === "boolean" ? done.value : void 0;
	if (rowsValue === void 0) malformed("/rows");
	if (doneValue === void 0) malformed("/done");
	if (newColumns.kind === "accessor") malformed("/newColumns");
	const size = valueOf(nextRowBytes);
	const announcesRow = nextRowBytes.kind === "accessor" || size !== void 0;
	if (announcesRow && (doneValue !== false || !Number.isSafeInteger(size) || size <= 0)) malformed("/nextRowBytes");
	if (rowsValue === void 0 || doneValue === void 0 || refusals.length > 0) return {
		kind: "refused",
		refusals
	};
	return {
		kind: "read",
		rows: rowsValue,
		done: doneValue,
		newColumns: valueOf(newColumns),
		announcesRow
	};
}
const MEASURE_AFTER_PULL = "A pull's row measure was called after its pull answered, a defect of the result source: a source sizes each row with the measure of the pull that answers it.";
/**
* A new measure for one pull, sizing each row with `rowLength`. The cursor only moves forward, so a source that answers
* the rows it measured, in the order it measured them, has each one's size taken once; a copy of a measured row, a row
* measured in another pull, a row answered twice or a row measured out of that order is measured by the pump, at the
* cost of one more measure. Every measure stops at `maxBytes`, the page's byte limit, answering `maxBytes + 1` for a
* larger row.
*/
function pullMeasure(maxBytes, rowLength) {
	let measured = [];
	let sizes = [];
	let ended = false;
	let cursor = 0;
	return {
		measure(row) {
			if (ended) throw new Error(MEASURE_AFTER_PULL);
			const size = rowLength(row, maxBytes);
			measured.push(row);
			sizes.push(size);
			return size;
		},
		sizeOf(row) {
			if (cursor < measured.length && measured[cursor] === row) {
				cursor += 1;
				return sizes[cursor - 1];
			}
			return rowLength(row, maxBytes);
		},
		end() {
			ended = true;
			measured = [];
			sizes = [];
		}
	};
}
const NO_COLUMNS = Object.freeze([]);
/** The columns of `source`, a result whose rows are sparse where `sparse` is true: only such a one adds any. */
function pumpedColumns(source, sparse) {
	let { length: width } = source.columns;
	/** The names so far, of a result that adds any. */
	const names = new Set(sparse ? source.columns.map(({ name }) => name) : []);
	return {
		get width() {
			return width;
		},
		added(columns, rows) {
			if (columns === void 0) return NO_COLUMNS;
			const read = checkNewColumns(columns, names);
			if (read.kind === "refused") throw new CallRefusalError(read.refusals);
			const { answer } = read;
			if (answer.length > 0 && (!sparse || rows === 0)) throw new CallRefusalError([{
				rule: "batch-malformed",
				pointer: "/newColumns"
			}]);
			return Object.freeze(Array.from({ length: answer.length }, (_, index) => answer[index]));
		},
		widen(columns) {
			width += columns.length;
		}
	};
}
/**
* What `batch`, answered to `limit`, adds to a page that has `bytesLeft` of `maxBytes` left and rows under `columns`,
* each row sized by `sizeOf`, which answers `maxBytes + 1` for a row larger than the page. `owesRow` says that the batch
* before it held none and said the size of this one's row. A refusal states a size only when every row of the batch was
* measured within the page's limit, since a larger row's size is not known.
*
* @throws {CallRefusalError} For a batch a source should not have answered.
* @throws {ValueCodecError} For a cell outside the value codec's domain that the measure read.
*/
function step(batch, limit, columns, owesRow, bytesLeft, maxBytes, sizeOf) {
	const read = readBatch(batch);
	if (read.kind === "refused") throw new CallRefusalError(read.refusals);
	const { rows, done } = read;
	if (rows.length > limit.maxRows) throw new CallRefusalError([{
		rule: "batch-over-rows",
		pointer: "/rows",
		limit: limit.maxRows,
		size: rows.length
	}]);
	const newColumns = columns.added(read.newColumns, rows.length);
	const width = columns.width + newColumns.length;
	const positional = [];
	const refusals = [];
	for (let index = 0; index < rows.length; index += 1) {
		const row = readOwn(rows, String(index));
		if (row.kind === "data" && Array.isArray(row.value) && row.value.length === width) positional.push(row.value);
		else refusals.push({
			rule: "row-not-positional",
			pointer: pointerTo("/rows", index)
		});
	}
	if (refusals.length > 0) throw new CallRefusalError(refusals);
	if (positional.length === 0 && !done && (owesRow || !read.announcesRow)) throw new CallRefusalError([{
		rule: "batch-empty-not-done",
		pointer: ""
	}]);
	let bytes = 0;
	let overPage = false;
	for (const row of positional) {
		const size = sizeOf(row);
		if (size > maxBytes) overPage = true;
		bytes += size;
	}
	if (bytes > limit.maxBytes && positional.length > 1) throw new CallRefusalError([{
		rule: "batch-over-bytes",
		pointer: "/rows",
		limit: limit.maxBytes,
		...overPage ? {} : { size: bytes }
	}]);
	if (bytes > maxBytes) throw new CallRefusalError([{
		rule: "row-over-page",
		pointer: "/rows/0",
		limit: maxBytes
	}]);
	if (bytes > bytesLeft) return {
		rows: [],
		bytes: 0,
		newColumns: NO_COLUMNS,
		end: "byte-limit"
	};
	return {
		rows: positional,
		bytes,
		newColumns,
		...done ? { end: "done" } : {}
	};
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
async function pumpRows(source, limits, ctx, take) {
	let rows = 0;
	let bytes = 0;
	const brought = [];
	let end;
	let failure;
	try {
		for (const name of LIMIT_NAMES) if (!Number.isSafeInteger(limits[name]) || limits[name] <= 0) throw new RangeError(`The pump limit ${name} must be a positive safe integer.`);
		const { maxRows, maxBytes, batchMaxBytes } = limits;
		const stated = readOwn(source, "sparseRows");
		const sparse = stated.kind === "data" && stated.value === true;
		const rowLength = sparse ? encodedSparseRowLengthWithin : encodedLengthWithin;
		const columns = pumpedColumns(source, sparse);
		let owesRow = false;
		while (end === void 0) {
			const pull = pullMeasure(maxBytes, rowLength);
			const limit = Object.freeze({
				maxRows: maxRows - rows,
				maxBytes: Math.min(batchMaxBytes, maxBytes - bytes),
				measure: pull.measure,
				readsNextRowBytes: true
			});
			refuseCallStart(ctx);
			let added;
			try {
				added = step(await source.next(limit), limit, columns, owesRow, maxBytes - bytes, maxBytes, pull.sizeOf);
			} finally {
				pull.end();
			}
			owesRow = added.rows.length === 0;
			columns.widen(added.newColumns);
			for (const column of added.newColumns) brought.push(column);
			if (added.rows.length > 0) take(added.rows, added.bytes, added.newColumns);
			rows += added.rows.length;
			bytes += added.bytes;
			if (added.end !== void 0) end = added.end;
			else if (rows >= maxRows) end = "row-limit";
			else if (bytes >= maxBytes) end = "byte-limit";
		}
	} catch (error) {
		failure = { error };
	}
	let said;
	try {
		said = await source.close();
	} catch (closeError) {
		if (failure === void 0) throw closeError;
		throw new AggregateError([failure.error, closeError], "Pumping a page failed, and closing its result source failed too.", { cause: closeError });
	}
	if (failure !== void 0) throw failure.error;
	const last = checkSourceEnd(said);
	if (last.kind === "refused") throw new CallRefusalError(last.refusals);
	const sourceEnd = last.answer;
	return Object.freeze({
		rows,
		bytes,
		end,
		...brought.length === 0 ? {} : { newColumns: Object.freeze(brought) },
		...sourceEnd === void 0 ? {} : { sourceEnd }
	});
}
/**
* `pumpRows` that keeps the rows it is handed: one page of `source` with its rows as values, in the order they came.
*
* @throws What `pumpRows` throws.
*/
async function pumpPage(source, limits, ctx) {
	const rows = [];
	const pumped = await pumpRows(source, limits, ctx, (batch) => {
		for (const row of batch) rows.push(row);
	});
	return Object.freeze({
		...pumped,
		rows
	});
}

// src/calls/transaction.ts
/**
* The host's reading of the session state a transaction answers.
*
* Every `console.transaction` answer carries `sessionState`, the state of the session after the call, and only a begin
* may carry `stateReported`, whether the server reported the transaction state; every answer to a statement sent with
* `transaction` carries `sessionState` too. A provider that cannot tell answers `unknown`. The host decides on this
* value whether a transaction is still held, so a value it cannot read is refused by name as
* `transaction-answer-unreadable`, never read as any state.
*
* Each reader reads the answer by its own property descriptors: a getter is never called but refused, and no refusal
* carries a value of the answer.
*/
const STATES = SESSION_STATES;
/** The refusal of the session state at `/sessionState` of `answer`, when it is missing, an accessor or no state. */
function sessionStateRefusals(answer) {
	const read = readOwn(answer, "sessionState");
	if (read.kind === "data" && STATES.includes(read.value)) return [];
	return [{
		rule: "transaction-answer-unreadable",
		pointer: "/sessionState"
	}];
}
/**
* Every way `answer`, what `console.transaction` answered to `request`, is not a transaction answer, in the answer's
* own key order with a missing `sessionState` last: a session state that is missing, outside `SESSION_STATES` or an
* accessor; a `stateReported` on another action than begin, or one that is no boolean or an accessor; any other own
* key, enumerable or not, named; and an answer that is no plain record, refused once at the empty pointer.
*/
function checkTransactionAnswer(request, answer) {
	if (!isPlainRecord(answer)) return [{
		rule: "transaction-answer-unreadable",
		pointer: ""
	}];
	const keys = Object.getOwnPropertyNames(answer);
	const refusals = [];
	for (const key of keys) {
		const pointer = pointerTo("", key);
		if (key === "sessionState") refusals.push(...sessionStateRefusals(answer));
		else if (key === "stateReported") {
			const read = readOwn(answer, key);
			if (request.action !== "begin" || read.kind !== "data" || typeof read.value !== "boolean") refusals.push({
				rule: "transaction-answer-unreadable",
				pointer
			});
		} else refusals.push({
			rule: "transaction-answer-unreadable",
			pointer,
			name: key
		});
	}
	if (!keys.includes("sessionState")) refusals.push(...sessionStateRefusals(answer));
	return refusals;
}
/**
* The refusal of the session state an execute answer to a statement sent with `transaction` carries: one at
* `/sessionState` when it is missing, outside `SESSION_STATES` or an accessor, none when it is a state. The answer's
* other members are not read here; the pump reads its results.
*/
function checkTransactionStatement(answer) {
	return sessionStateRefusals(answer);
}

export { MetadataProjectionError, PAGE_ENDS, UndeclaredEnvironmentError, checkMetadataOnlyColumns, checkMetadataOnlyRows, checkTransactionAnswer, checkTransactionStatement, declareMetadataOnly, envReader, projectMetadata, pumpPage, pumpRows };