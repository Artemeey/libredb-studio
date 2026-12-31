import { BATCH_MAX_BYTES, PAGE_MAX_BYTES, utf8Length } from "./results-63d0829d.js";

// src/calls/row-parts.ts
/**
* When the documents and lists of a row stay the text they came as.
*
* As a value such a text can take many times its own size, and what it takes goes by how many parts it has rather than
* by how long it is, a part being a comma or an opening bracket. So where the documents and lists of a row take 1 MiB or
* more together, their parts are counted before a value is made of any, and too many are shown as their text, of which
* nothing is lost. Smaller ones are not counted.
*
* Measured on Node 24, a list of one number takes 64 bytes in the list around it. The most of any found is an object with
* a number for its one key, 349 bytes, which is a part by itself where one stands in the other. So the values of one row
* take 87 MB at the very most at `ROW_MAX_PARTS`, and 53 MB where they are not counted. The smallest server Studio is
* made for has 512 MiB and a heap of 256, and holds the values of one row at a time. It serves one person who reads 15
* rows of the first kind, and ten people at once who read 30 of the second each. Four times the parts ended it for one.
*/
/** The most parts the documents and lists of one row may have together for values to be made of them. */
const ROW_MAX_PARTS = 25e4;
/** The most columns the warning of a result names, and how much of a name it shows. */
const NAMED_COLUMNS = 5;
const SHOWN_NAME = 60;
const QUOTE = 34;
const COMMA = 44;
const LIST_OPENS = 91;
const BACKSLASH = 92;
const OBJECT_OPENS = 123;
/** Where the string that opens at `start` ends: its closing quote, or the end of the text. */
function endOfString(text, start) {
	for (let end = text.indexOf("\"", start + 1); end !== -1; end = text.indexOf("\"", end + 1)) {
		let escapes = 0;
		while (text.charCodeAt(end - 1 - escapes) === BACKSLASH) escapes += 1;
		if (escapes % 2 === 0) return end;
	}
	return text.length;
}
/** How many parts `text` has, counted no further than one past `limit`. */
function partsOf(text, limit) {
	let parts = 0;
	for (let at = 0; at < text.length && parts <= limit; at += 1) {
		const code = text.charCodeAt(at);
		if (code === QUOTE) at = endOfString(text, at);
		else if (code === COMMA || code === LIST_OPENS || code === OBJECT_OPENS) parts += 1;
	}
	return parts;
}
/** Whether `texts` take a batch or more together, as UTF-8. */
function takeBatch(texts) {
	const units = texts.reduce((sum, { length }) => sum + length, 0);
	if (units >= 1048576 || units * 3 < 1048576) return units >= BATCH_MAX_BYTES;
	return texts.reduce((bytes, text) => bytes + utf8Length(text), 0) >= BATCH_MAX_BYTES;
}
/**
* Whether the documents and lists of one row, `texts` as the server wrote them, stay those texts: they take 1 MiB or more
* together and have more than `ROW_MAX_PARTS` parts. It reads JSON, and any text with JSON's strings, brackets and commas.
*/
function staysText(texts) {
	if (!takeBatch(texts)) return false;
	let left = ROW_MAX_PARTS;
	for (const text of texts) {
		left -= partsOf(text, left);
		if (left < 0) return true;
	}
	return false;
}
/** How many characters of its pieces a text holds as they came. */
const PIECES_LENGTH = 16384;
/**
* The text of a row's document or list whose server sends none, for a package to write where it has more than
* `ROW_MAX_PARTS` parts: each scalar in it as a piece, and each bracket, comma and key. It takes the memory of its text,
* and not of all its pieces, which many small strings and the string they are added to take many times.
*/
function textInPieces() {
	const written = [];
	let pieces = [];
	let held = 0;
	let length = 0;
	return {
		add(piece) {
			if (length > 33554432) return;
			pieces.push(piece);
			length += piece.length;
			held += piece.length;
			if (held < PIECES_LENGTH) return;
			written.push(pieces.join(""));
			pieces = [];
			held = 0;
		},
		get isTooLong() {
			return length > PAGE_MAX_BYTES;
		},
		toString: () => [...written, ...pieces].join("")
	};
}
/** What a result says of itself where documents and lists in `columns`, their columns' names, stay text. */
function staysTextWarning(columns) {
	const named = columns.slice(0, NAMED_COLUMNS).map((name) => `"${name.length > SHOWN_NAME ? `${name.slice(0, SHOWN_NAME).toWellFormed()}...` : name}"`);
	const more = columns.length - named.length;
	const where = `${columns.length === 1 ? "column" : "columns"} ${named.join(", ")}${more > 0 ? ` and ${more} more` : ""}`;
	return { message: `A row with more than ${ROW_MAX_PARTS.toLocaleString("en-US")} items in its documents and lists shows them as text, here in ${where}.` };
}

// src/calls/reading.ts
/**
* The provider's side of a result read as it is asked for, so a large one never stands in memory whole.
*
* `readerSource` is the result source over a `RowReader`, which answers the next rows of a result still being read: it
* asks for more only when it holds none, and cuts what it holds to each pull's limit with the pull's own measure.
* `rowQueue` holds the rows of a driver that pushes them, as one with a row event does, until such a reader reads them:
* it makes the driver wait while it is full, and lets it go on once its rows are read. The rows in memory are then at
* most the queue's, the ones that were already on their way when the driver was told to wait, and the ones being read.
* A driver that knows the size of a large row before it reads it announces it (`RowQueue.announce`), and the row is
* read only once the host, which was told its size (`RowBatch.nextRowBytes`) where it reads that, asks for it.
*
* A package that answers a result this way still answers `execute` with the whole result where it is small: it waits for
* `RowQueue.filled`, and where the queue has `ended` by then it holds every row, the count and all the engine said. Of
* a larger one the reader reads the queue, and its close is `RowQueue.discard` where the statement is read to its end,
* followed by what the end said.
*/
/** The bytes a row queue holds before it makes its driver wait: a quarter of a batch. */
const ROW_QUEUE_BYTES = BATCH_MAX_BYTES / 4;
/** The rows a row queue holds before it makes its driver wait, however small they are. */
const ROW_QUEUE_ROWS = 1e4;
/**
* The most one statement reads on a connection that is used again; one that read more is closed once its statement and
* a transaction open on it ended. A server that sends a result without being asked for more fills the connection's
* receive buffer while the driver waits. The kernel counts that buffer as the memory of Studio's container, and grows it
* with what the connection has read, to 32 MiB on a current Linux. So a result that waits on a connection that read much
* before takes that much at once, and on a new one little.
*/
const CONNECTION_REUSE_MAX_BYTES = 4 * BATCH_MAX_BYTES;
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
function readerSource(columns, reader, stated = {}) {
	/** What was read and not answered yet. */
	let read = {
		rows: [],
		done: false
	};
	let closed = false;
	const names = columns.map(({ name }) => name);
	/** The columns, by their places, in which a row it answered has a text where others have documents or lists. */
	const texts = /* @__PURE__ */ new Set();
	return Object.freeze({
		columns,
		...stated,
		async next(limit) {
			if (closed) throw new Error("The result source was closed, so it answers no more batches.");
			if (read.rows.length === 0 && !read.done) {
				read = await reader.read();
				if (read.rows.length === 0 && read.nextRowBytes !== void 0 && !limit.readsNextRowBytes) read = await reader.read();
			}
			const { rows, done, newColumns, nextRowBytes } = read;
			let taken = 0;
			let bytes = 0;
			while (taken < rows.length && taken < limit.maxRows) {
				const size = limit.measure(rows[taken]);
				if (taken > 0 && bytes + size > limit.maxBytes) break;
				bytes += size;
				taken += 1;
			}
			const last = taken === rows.length;
			const answered = rows.slice(0, taken);
			for (const { name } of newColumns ?? []) names.push(name);
			for (const place of reader.textPlaces ?? []) if (!texts.has(place) && answered.some((row) => typeof row[place] === "string")) texts.add(place);
			read = {
				rows: rows.slice(taken),
				done,
				...nextRowBytes === void 0 ? {} : { nextRowBytes }
			};
			return {
				rows: answered,
				done: last && done,
				...newColumns === void 0 ? {} : { newColumns },
				...last && nextRowBytes !== void 0 && limit.readsNextRowBytes ? { nextRowBytes } : {}
			};
		},
		async close() {
			closed = true;
			read = {
				rows: [],
				done: true
			};
			const end = await reader.close() ?? {};
			if (texts.size === 0) return end;
			return {
				...end,
				warnings: [...end.warnings ?? [], staysTextWarning(names.filter((_, at) => texts.has(at)))]
			};
		}
	});
}
/** A row queue over the driver `flow` drives, full at `ROW_QUEUE_BYTES` or `ROW_QUEUE_ROWS`. */
function rowQueue(flow) {
	let rows = [];
	/** What each of them came as, and all of them together. */
	let sizes = [];
	let bytes = 0;
	/** The size of the next row, where the driver announced it and waits with it, and whether a read has said it. */
	let next;
	/** Whether the driver was made to wait, which it is while the queue is full and the result has not ended. */
	let paused = false;
	let ended = false;
	let kept = true;
	let failure;
	/** Whether a call threw the failure. */
	let told = false;
	let waiting = [];
	/** Makes the driver wait where it does not, and has every waiting call look at the queue again. */
	function hold() {
		const waited = paused;
		paused = true;
		if (!waited) flow.pause();
		wake();
	}
	/** Lets the driver go on where it was made to wait. */
	function letGo() {
		next = void 0;
		if (!paused) return;
		paused = false;
		flow.resume();
	}
	/** The rows held that take `atMost` bytes together, one at least where there is any, which are held no more. */
	function taken(atMost = Number.POSITIVE_INFINITY) {
		let count = 0;
		let size = 0;
		for (; count < rows.length && (count === 0 || size + sizes[count] <= atMost); count += 1) size += sizes[count];
		const held = rows.slice(0, count);
		rows = rows.slice(count);
		sizes = sizes.slice(count);
		bytes -= size;
		return held;
	}
	/** Has every waiting call look at the queue again. */
	function wake() {
		const woken = waiting;
		waiting = [];
		for (const look of woken) look();
	}
	/**
	* What `take` answers once `ready` answers true, or the result's failure. The two run in one step: a failure that
	* comes right after the look is not one that this call has to tell.
	*/
	async function once(ready, take) {
		for (;;) {
			if (failure !== void 0) {
				told = true;
				throw failure.error;
			}
			if (ready()) return take();
			await new Promise((resolve) => waiting.push(resolve));
		}
	}
	const nothing = () => {};
	return Object.freeze({
		get ended() {
			return ended;
		},
		push(row, size) {
			if (!kept) return;
			next = void 0;
			rows.push(row);
			sizes.push(size);
			bytes += size;
			if (bytes >= ROW_QUEUE_BYTES || rows.length >= 1e4) hold();
		},
		announce(size) {
			if (!kept) return;
			next = {
				bytes: size,
				told: false
			};
			hold();
		},
		end() {
			ended = true;
			letGo();
			wake();
		},
		fail(error) {
			failure = { error };
			kept = false;
			taken();
			letGo();
			wake();
		},
		filled: () => once(() => paused || ended, nothing),
		async read(atMost) {
			if (next?.told === true) letGo();
			return once(() => paused || ended, () => {
				const held = taken(atMost);
				if (rows.length > 0) return {
					rows: held,
					done: false
				};
				if (next !== void 0) {
					next = {
						...next,
						told: true
					};
					return {
						rows: held,
						done: false,
						nextRowBytes: next.bytes
					};
				}
				const batch = {
					rows: held,
					done: ended
				};
				letGo();
				return batch;
			});
		},
		async discard() {
			kept = false;
			taken();
			letGo();
			if (!told) await once(() => ended, nothing);
		}
	});
}

export { CONNECTION_REUSE_MAX_BYTES, ROW_MAX_PARTS, ROW_QUEUE_BYTES, ROW_QUEUE_ROWS, readerSource, rowQueue, staysText, staysTextWarning, textInPieces };