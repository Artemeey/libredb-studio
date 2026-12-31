import { answerBytes } from "./byte-transport-f14eccb4.js";
import { INVALID_MAX_RESPONSE_BYTES, SIGNER_FAILED, SWITCHED_PROTOCOLS, admit, answeredHeaders, checkedSigner, connectionOf, dispatch, encodingRefusal, endpointUrl, failuresOf, isPositiveInteger, isTextContentType, isTlsFailureCode, lowerCased, optedIn, originHost, perRequestHeaders, redirectRefusal, responseHeaderNamesOf, retryAfterOf, signedHeaders, tooLarge, transportCore } from "./transport-core-0543a648.js";
import { BATCH_MAX_BYTES } from "./results-63d0829d.js";
import { CONNECTION_REUSE_MAX_BYTES, ROW_MAX_PARTS } from "./reading-d2dcf055.js";
import { createHash, createHmac } from "node:crypto";
import { urlToHttpOptions } from "node:url";

// src/net/fetch-failure.ts
/**
* Why a request to an HTTP-speaking engine never got an answer, in the user's terms (#1431).
*
* Node's `fetch` reports every network failure as `TypeError: fetch failed` and keeps the reason in
* `cause`: `{ code: "ECONNREFUSED", address, port }`, or an `AggregateError` with one entry per
* address tried (`::1` and `127.0.0.1` for `localhost`). Bun puts the code on the error itself
* (`ConnectionRefused`, `ENOTFOUND`) and names no address. A raw `http.request` error carries the
* code and address directly. Reading only `error.message` made a wrong port, a stopped container and
* an unknown host all read "fetch failed". Measured 2026-10-07 on Node 24.18 and Bun 1.4.2.
*/
const REFUSED = Object.freeze(["ECONNREFUSED", "ConnectionRefused"]);
const NOT_FOUND = Object.freeze([
	"ENOTFOUND",
	"EAI_AGAIN",
	"EAI_NONAME"
]);
const TIMED_OUT = Object.freeze(["ETIMEDOUT", "UND_ERR_CONNECT_TIMEOUT"]);
const RESET = Object.freeze([
	"ECONNRESET",
	"EPIPE",
	"UND_ERR_SOCKET",
	"ConnectionClosed"
]);
/** A runtime error code: Node's `ECONNREFUSED` style and Bun's `ConnectionRefused` style. */
const ERROR_CODE = /^[A-Za-z][A-Za-z0-9_]{0,63}$/;
function asFailure(value) {
	return typeof value === "object" && value !== null ? value : void 0;
}
function codeOf(failure) {
	const code = failure?.code;
	return typeof code === "string" && ERROR_CODE.test(code) ? code : void 0;
}
function textOf(value) {
	return typeof value === "string" && value.length > 0 ? value : void 0;
}
/** `host:port`, bracketing an IPv6 address. */
function endpoint(failure) {
	const address = textOf(failure.address);
	if (address === void 0) return void 0;
	const host = address.includes(":") ? `[${address}]` : address;
	return typeof failure.port === "number" ? `${host}:${String(failure.port)}` : host;
}
/** Every address the runtime named, or the request's own `host:port` when it named none. */
function addressesOf(failure, target) {
	const named = [failure, ...Array.isArray(failure.errors) ? failure.errors : []].map((entry) => asFailure(entry)).flatMap((entry) => entry === void 0 ? [] : [endpoint(entry)]).filter((address) => address !== void 0);
	const unique = [...new Set(named)];
	return unique.length > 0 ? unique.join(" and ") : target.host;
}
/** The error, its cause, or its cause's cause: whichever first carries a code. */
function failureWithCode(error) {
	let current = error;
	for (let depth = 0; depth < 3 && current !== void 0; depth++) {
		const failure = asFailure(current);
		const code = codeOf(failure);
		if (failure !== void 0 && code !== void 0) return {
			failure,
			code
		};
		current = failure?.cause;
	}
}
function messageOf(error) {
	return error instanceof Error ? error.message : String(error);
}
function kindOfCode(code) {
	if (REFUSED.includes(code)) return "refused";
	if (NOT_FOUND.includes(code)) return "not-found";
	if (TIMED_OUT.includes(code)) return "timed-out";
	if (RESET.includes(code)) return "reset";
	if (isTlsFailureCode(code)) return "tls";
}
/**
* The kind of network failure behind `error`, read from its code, or undefined when the runtime
* named none of these. A deadline or a cancellation (`DOMException`) is not a network failure.
* Providers classify by this rather than by the wording of `describeFetchFailure`: its "timed out"
* means the connection never opened, which a message-based mapping would read as a slow query.
*/
function networkFailureKind(error) {
	if (error instanceof DOMException) return void 0;
	const found = failureWithCode(error);
	return found === void 0 ? void 0 : kindOfCode(found.code);
}
/**
* The reason a request to `url` failed, as a sentence fragment a transport prefixes with its own
* "<Engine> request failed: ". Falls back to the error's message, and its cause's, when the runtime
* names no code it can read.
*/
function describeFetchFailure(error, url) {
	if (error instanceof DOMException) return error.message;
	const target = new URL(url);
	const found = failureWithCode(error);
	if (found === void 0) {
		const cause = textOf(asFailure(asFailure(error)?.cause)?.message);
		return cause === void 0 ? messageOf(error) : `${messageOf(error)}: ${cause}`;
	}
	const { failure, code } = found;
	switch (kindOfCode(code)) {
		case "refused": return `connection refused at ${addressesOf(failure, target)}`;
		case "not-found": return `host ${textOf(failure.hostname) ?? target.hostname} not found (${code})`;
		case "timed-out": return `connection to ${addressesOf(failure, target)} timed out (${code})`;
		case "reset": return `connection to ${addressesOf(failure, target)} was reset (${code})`;
		case "tls": return `TLS connection to ${target.host} failed (${code})`;
		default: return `${textOf(failure.message) ?? messageOf(error)} (${code})`;
	}
}

// src/net/json-elements.ts
/**
* The text of a JSON list read from its bytes with few copies of them, for a list whose elements are many megabytes.
*
* `JSON.parse` reads a text, so the bytes, their text and the values it makes of that stand in memory at the same time,
* and a text takes two bytes for each of its characters once one of them is outside Latin-1: a row that holds a value
* of 30 MB takes 150 that way. Here a long string is decoded from the bytes it stands in, its escapes resolved in place
* before that, and is set into what the parser reads of the list without it. The bytes are given back before the parser
* runs, so no more than two copies of such a string ever stand there.
*
* The parser alone says what is JSON. A long string it would refuse stays in the text it reads, and of the others the
* quotes stay, an empty string in their place, so a text is refused here where `JSON.parse` refuses it. A long string
* stays in that text as well, at a third copy, where it has no place to be set to by indexes alone (in an object, or more
* than `MOST_LISTS` lists deep) or where UTF-8 cannot hold it (with half a surrogate pair).
*
* An element that is a list is a row, and where its lists and objects have too many parts together to be made values of
* (row-parts.ts), each of these is decoded and set the same way, as the text it came as. The parser never sees such a
* text: its brackets are held to close as they opened, and what stands between them is shown as it came.
*/
const QUOTE$1 = 34;
const COMMA$1 = 44;
const SLASH = 47;
const LIST_OPENS$1 = 91;
const BACKSLASH$1 = 92;
const LIST_CLOSES$1 = 93;
const LETTER_U = 117;
const OBJECT_OPENS$1 = 123;
const OBJECT_CLOSES$1 = 125;
/** The first byte that may stand in a string as it is: JSON has the control characters below it escaped. */
const SPACE = 32;
/** From how many bytes a string is a long one: below that, its own decoding costs more than its copies. */
const LONG_STRING_BYTES = 4096;
/** How many lists deep a long string may stand: an element, a cell of a row, or an item of a cell that is a list. */
const MOST_LISTS = 3;
/** What stands in the place of an index for an object around what is read: its members have none. */
const IN_OBJECT = -1;
/** The failure of a text whose brackets close crosswise, of the class the parser's own has. */
function crosswise() {
	return /* @__PURE__ */ new SyntaxError("A bracket of the JSON text is closed by one of the other kind.");
}
/** The character an escape of one letter stands for, or -1 where JSON has no such escape. */
function escapedCharacter(letter) {
	switch (letter) {
		case QUOTE$1:
		case SLASH:
		case BACKSLASH$1: return letter;
		case 98: return 8;
		case 102: return 12;
		case 110: return 10;
		case 114: return 13;
		case 116: return 9;
		default: return -1;
	}
}
/** The number of the four hexadecimal digits at `at`, or -1 where there are none. */
function hexadecimal(bytes, at) {
	let number = 0;
	for (let digit = at; digit < at + 4; digit += 1) {
		const byte = bytes[digit] ?? 0;
		const letter = byte | 32;
		if (byte >= 48 && byte <= 57) number = number * 16 + byte - 48;
		else if (letter >= 97 && letter <= 102) number = number * 16 + letter - 87;
		else return -1;
	}
	return number;
}
/** The character of the `\u` escape at `at`, a surrogate pair's two escapes as one, or -1 of no escape and half a pair. */
function unicodeCharacter(bytes, at) {
	const unit = hexadecimal(bytes, at + 2);
	if (unit < 55296 || unit > 57343) return unit;
	const second = bytes[at + 6] === BACKSLASH$1 && bytes[at + 7] === LETTER_U ? hexadecimal(bytes, at + 8) : -1;
	if (unit > 56319 || second < 56320 || second > 57343) return -1;
	return 65536 + (unit - 55296) * 1024 + second - 56320;
}
/**
* What of the list `bytes` is decoded from its bytes, in its order: the strings of `longBytes` or more, and the lists and
* objects of a row that has too many parts.
*
* @throws {SyntaxError} Where a bracket is closed by one of the other kind.
*/
function piecesOf(bytes, longBytes) {
	const found = [];
	/** The index in each list around what is read, with `IN_OBJECT` for each object, and how many of these there are. */
	const place = [];
	let objects = 0;
	/** Of the row that is read: how much was found before it, and its lists and objects with their parts and bytes. */
	let before = 0;
	let nested = [];
	let parts = 0;
	let size = 0;
	/** Where the list or object of the row began that is read, or -1 outside of one. */
	let opened = -1;
	const opens = (at) => {
		if (objects === 0 && place.length === 1) {
			before = found.length;
			nested = [];
			parts = 0;
			size = 0;
		}
		if (objects === 0 && place.length === 2) opened = at;
		if (opened !== -1) parts += 1;
	};
	const closed = (at) => {
		if (objects !== 0) return;
		if (opened !== -1 && place.length === 2) {
			nested.push({
				kind: "text",
				from: opened + 1,
				to: at,
				place: [...place]
			});
			size += at + 1 - opened;
			opened = -1;
		}
		if (place.length === 1 && parts > 25e4 && size >= 1048576) {
			const own = found.splice(before).filter((string) => string.place.length === 2);
			for (const piece of [...own, ...nested].toSorted((one, other) => one.from - other.from)) found.push(piece);
		}
	};
	for (let at = 0; at < bytes.length; at += 1) switch (bytes[at]) {
		case QUOTE$1: {
			const from = at + 1;
			let hasEscapes = false;
			let isWhole = true;
			for (at = from; at < bytes.length && bytes[at] !== QUOTE$1; at += 1) {
				if (bytes[at] !== BACKSLASH$1) {
					if (bytes[at] < SPACE) isWhole = false;
					continue;
				}
				hasEscapes = true;
				at += 1;
				if (bytes[at] !== LETTER_U) {
					if (escapedCharacter(bytes[at]) === -1) isWhole = false;
					continue;
				}
				const character = unicodeCharacter(bytes, at - 1);
				if (character === -1) isWhole = false;
				else at += character < 65536 ? 4 : 10;
			}
			if (isWhole && at - from >= longBytes && objects === 0 && place.length <= MOST_LISTS) found.push({
				kind: hasEscapes ? "escaped string" : "string",
				from,
				to: at,
				place: [...place]
			});
			break;
		}
		case LIST_OPENS$1:
			opens(at);
			place.push(0);
			break;
		case LIST_CLOSES$1:
			if (place.pop() === IN_OBJECT) throw crosswise();
			closed(at);
			break;
		case OBJECT_OPENS$1:
			opens(at);
			place.push(IN_OBJECT);
			objects += 1;
			break;
		case OBJECT_CLOSES$1:
			if (place.pop() !== IN_OBJECT) throw crosswise();
			objects -= 1;
			closed(at);
			break;
		case COMMA$1:
			if (opened !== -1) parts += 1;
			if (objects === 0) place[place.length - 1] += 1;
	}
	return found;
}
/** Writes `character` at `at` as UTF-8, and answers where what follows it goes. */
function write(bytes, at, character) {
	if (character < 128) {
		bytes[at] = character;
		return at + 1;
	}
	const more = character < 2048 ? 1 : character < 65536 ? 2 : 3;
	bytes[at] = 65280 >> more + 1 | character >> 6 * more;
	for (let byte = 1; byte <= more; byte += 1) bytes[at + byte] = 128 | character >> 6 * (more - byte) & 63;
	return at + 1 + more;
}
/**
* What `piece` is as a string. The escapes of one are resolved in `bytes`, since each takes more of them than its
* character does, and one that stays text leaves quotes there in the place of its brackets.
*/
function decoded(bytes, { kind, from, to }) {
	if (kind === "string") return bytes.toString("utf8", from, to);
	if (kind === "text") {
		const text = bytes.toString("utf8", from - 1, to + 1);
		bytes[from - 1] = QUOTE$1;
		bytes[to] = QUOTE$1;
		return text;
	}
	let written = from;
	for (let at = from; at < to; at += 1) if (bytes[at] !== BACKSLASH$1) {
		bytes[written] = bytes[at];
		written += 1;
	} else if (bytes[at + 1] === LETTER_U) {
		const character = unicodeCharacter(bytes, at);
		written = write(bytes, written, character);
		at += character < 65536 ? 5 : 11;
	} else {
		at += 1;
		bytes[written] = escapedCharacter(bytes[at]);
		written += 1;
	}
	return bytes.toString("utf8", from, written);
}
/** Gives back the memory of `bytes`, which has it for itself: a collection of the heap can be long in coming. */
function giveBack(bytes) {
	bytes.buffer.transfer(0);
}
/**
* What `parse` answers of the text of the list `bytes`, its strings of `longBytes` or more decoded from their bytes, and
* the lists and objects of a row with too many parts as the text they are, whose places in their rows go into
* `textPlaces`: `parse` finds an empty string in the place of each. It takes over the memory of `bytes`, which holds
* nothing else: it writes there and gives it back.
*
* @throws What `parse` throws, a SyntaxError of `JSON.parse` where the text is no JSON; a SyntaxError where a bracket is
* closed by one of the other kind; and a TypeError where `parse` left no empty string in the place of one it found there.
*/
function readList(bytes, longBytes, parse = JSON.parse, textPlaces = /* @__PURE__ */ new Set()) {
	let pieces;
	let values;
	let text;
	try {
		pieces = piecesOf(bytes, longBytes);
		values = pieces.map((piece) => decoded(bytes, piece));
		/** How much of the text is in its place, once what stands in the pieces is left out. */
		let length = pieces[0]?.from ?? bytes.length;
		for (const [index, { to }] of pieces.entries()) {
			const next = pieces[index + 1]?.from ?? bytes.length;
			bytes.copyWithin(length, to, next);
			length += next - to;
		}
		text = bytes.toString("utf8", 0, length);
	} finally {
		giveBack(bytes);
	}
	const list = parse(text);
	for (const [index, { kind, place }] of pieces.entries()) {
		const last = place.at(-1);
		let around = list;
		for (const at of place.slice(0, -1)) around = Array.isArray(around) ? around[at] : void 0;
		if (!Array.isArray(around) || around[last] !== "") throw new TypeError("The parser of a JSON answer's rows has to keep every list and the place of each of its items.");
		around[last] = values[index];
		if (kind === "text") textPlaces.add(last);
	}
	return list;
}

// src/net/json-list.ts
/**
* A JSON object's text read as it arrives: the elements of its one large list as soon as they ended, and the rest of
* the object apart from them. A server that answers a result as one JSON object with the rows in a list is read a part
* at a time this way (`AnswerParts`), so neither the text nor what it parses to ever stands in memory whole. One that
* answers the list alone is read the same way, with nothing beside its elements.
*
* It finds where an element ends, which takes no more than counting brackets outside strings, and has a parser read it,
* an element of many megabytes with few copies of it (json-elements.ts). That parser is also what finds a text that is
* not JSON: whatever is wrong with it is wrong in what is read of the list or in the rest, wherever the text was cut.
* Only the lists and objects of a row that has too many parts are shown as they came and not read (`textPlaces`).
*/
const QUOTE = 34;
const BACKSLASH = 92;
const COMMA = 44;
const COLON = 58;
const LIST_OPENS = 91;
const LIST_CLOSES = 93;
const OBJECT_OPENS = 123;
const OBJECT_CLOSES = 125;
const isSpace = (byte) => byte === 32 || byte === 10 || byte === 13 || byte === 9;
/**
* The reader of an object whose list is its first member `name`, ASCII and written without escapes, that is one. A list
* that stands deeper is named by its path, the names of the objects around it before its own, and for a `name` of null
* the text is the list itself.
*
* `parse` reads the text of a list of its elements, for a server whose numbers have to be rewritten before a parser
* reads them. It keeps every list a list, with each of its items in its place: where the elements that ended in one part
* take 1 MiB or more together, it finds an empty string in the place of a long one, and of a list or object that stays
* text, which is set there once it answered.
*/
function jsonListReader(name, parse = JSON.parse) {
	const path = name === null ? [] : typeof name === "string" ? [name] : name;
	/** How deep the list's elements stand: in the list, and in the objects around it. */
	const elementDepth = path.length + 1;
	/** The object without its elements, and how many of these pieces came before its list. */
	const rest = [];
	let restBytes = 0;
	let headPieces = 0;
	/**
	* The element that has not ended: the pieces it came in, or once it is a large one its text in memory of its own, so
	* that the parts it came in can go, after the bracket of a list of its own.
	*/
	let pieces = [];
	let memory;
	let unfinished = 0;
	const textPlaces = /* @__PURE__ */ new Set();
	let place = "before";
	let state = "unread";
	let depth = 0;
	let inString = false;
	let escaped = false;
	/** How deep the members stand among which the next name of the path is looked for, and that name. */
	let memberDepth = 1;
	let wanted = path[0] ?? "";
	/** How much of that name the last string among these members was, or -1 where it was another. */
	let matched = -1;
	/** Whether the value that comes is that of the name. */
	let named = false;
	/** Whether anything but space came since the list opened or its last comma, and whether it had a comma. */
	let begun = false;
	let separated = false;
	const keepRest = (piece) => {
		if (piece.length > 0) rest.push(piece);
		restBytes += piece.length;
	};
	const keepElement = (piece) => {
		const length = unfinished + piece.length;
		if (memory === void 0 && length < 1048576) {
			if (piece.length > 0) pieces.push(piece);
		} else {
			if (memory === void 0 || memory.length < length + 2) {
				const larger = Buffer.allocUnsafeSlow(2 * length + 2);
				larger[0] = LIST_OPENS;
				let filled = 1;
				for (const held of memory === void 0 ? pieces : [memory.subarray(1, 1 + unfinished)]) filled += held.copy(larger, filled);
				if (memory !== void 0) giveBack(memory);
				pieces = [];
				memory = larger;
			}
			piece.copy(memory, 1 + unfinished);
		}
		unfinished = length;
	};
	/** Puts away what came up to the list's opening bracket at `at`, and answers where its first element begins. */
	const listBegins = (part, from, at) => {
		keepRest(part.subarray(from, at + 1));
		headPieces = rest.length;
		place = "inside";
		begun = false;
		return at + 1;
	};
	/** The elements in the text of the unfinished one and `piece`, which ends it, and nothing of it held any more. */
	const ended = (piece) => {
		keepElement(piece);
		const [small, large, length] = [
			pieces,
			memory,
			unfinished
		];
		pieces = [];
		memory = void 0;
		unfinished = 0;
		if (large === void 0) return parse(`[${(small.length === 1 ? small[0] : Buffer.concat(small)).toString("utf8")}]`);
		large[1 + length] = LIST_CLOSES;
		return readList(large.subarray(0, length + 2), LONG_STRING_BYTES, parse, textPlaces);
	};
	return {
		take(part) {
			let elements = [];
			/** Where what was not put away yet begins, and the last comma between two elements after it. */
			let from = 0;
			let comma = -1;
			let at = 0;
			while (at < part.length) {
				if (inString) {
					if (escaped) {
						escaped = false;
						at += 1;
						continue;
					}
					const start = at;
					while (at < part.length && part[at] !== QUOTE && part[at] !== BACKSLASH) at += 1;
					if (depth === memberDepth && matched !== -1) {
						const read = part.toString("latin1", start, Math.min(at, start + wanted.length + 1));
						matched = wanted.startsWith(read, matched) ? matched + read.length : -1;
					}
					if (at === part.length) break;
					if (part[at] === BACKSLASH) {
						escaped = true;
						matched = -1;
					} else inString = false;
					at += 1;
					continue;
				}
				const byte = part[at];
				if (depth === 0) {
					if (state === "unread" && byte === (path.length === 0 ? LIST_OPENS : OBJECT_OPENS)) {
						state = "open";
						depth = 1;
						if (path.length === 0) from = listBegins(part, from, at);
					} else if (!isSpace(byte)) {
						state = "other";
						break;
					}
					at += 1;
					continue;
				}
				switch (byte) {
					case QUOTE:
						inString = true;
						matched = 0;
						begun = true;
						break;
					case LIST_OPENS:
					case OBJECT_OPENS:
						begun = true;
						if (depth === memberDepth && named && place === "before") {
							if (memberDepth === path.length) {
								if (byte === LIST_OPENS) from = listBegins(part, from, at);
							} else if (byte === OBJECT_OPENS) {
								wanted = path[memberDepth];
								memberDepth += 1;
							}
						}
						depth += 1;
						break;
					case LIST_CLOSES:
					case OBJECT_CLOSES:
						depth -= 1;
						if (depth < elementDepth && place === "inside") {
							elements = ended(!begun && comma === -1 && separated ? Buffer.from(",") : part.subarray(from, at));
							from = at;
							place = "after";
						}
						if (depth === 0) state = "ended";
						else if (depth < memberDepth) {
							memberDepth = depth;
							wanted = path[depth - 1];
						}
						break;
					case COMMA:
						if (depth === elementDepth && place === "inside") {
							if (begun) {
								comma = at;
								separated = true;
							}
							begun = !begun;
						}
						break;
					case COLON:
						begun = true;
						if (depth === memberDepth) named = matched === wanted.length;
						break;
					default: if (!begun) begun = !isSpace(byte);
				}
				at += 1;
			}
			if (place !== "inside") {
				keepRest(part.subarray(from));
				return elements;
			}
			if (comma !== -1) {
				elements = ended(part.subarray(from, comma));
				from = comma + 1;
			}
			keepElement(part.subarray(from));
			return elements;
		},
		head: () => headPieces === 0 ? null : `${Buffer.concat(rest.slice(0, headPieces)).toString("utf8")}]${"}".repeat(path.length)}`,
		end: () => state === "ended" ? Buffer.concat(rest).toString("utf8") : null,
		get unfinished() {
			return unfinished;
		},
		get rest() {
			return restBytes;
		},
		textPlaces
	};
}

// src/net/line.ts
/**
* @throws {RangeError} For `places` that is no whole number of at least one.
*/
function createLine(places) {
	if (!Number.isSafeInteger(places) || places < 1) throw new RangeError(`a line needs a place, not ${places}`);
	let free = places;
	const waiting = [];
	const turn = (waited) => {
		let left = false;
		return {
			waited,
			leave() {
				if (left) return;
				left = true;
				const next = waiting.shift();
				if (next === void 0) free += 1;
				else next();
			}
		};
	};
	return { async enter(signal) {
		signal.throwIfAborted();
		if (free > 0) {
			free -= 1;
			return turn(false);
		}
		return new Promise((resolve, reject) => {
			const come = () => {
				signal.removeEventListener("abort", give);
				resolve(turn(true));
			};
			const give = () => {
				waiting.splice(waiting.indexOf(come), 1);
				reject(signal.reason);
			};
			waiting.push(come);
			signal.addEventListener("abort", give, { once: true });
		});
	} };
}

// src/net/sigv4.ts
/**
* AWS Signature Version 4 for the text transport: the signing function, held to AWS's published suite, and the
* `RequestSigner` of a service whose requests name their operation in an `x-amz-*` header and carry a text body.
*
* The canonical request is the method, the URI, the query, `name:value\n` per sorted header, the signed header list and
* the payload hash, joined by "\n"; the string to sign is the algorithm, the date, the scope and the hex SHA-256 of
* the canonical request; the key is HMAC("AWS4" + secret, date), then region, service and `aws4_request`.
*
* Only the keys a caller passes sign: this module reads no environment variable, no file and no instance metadata.
*/
const ALGORITHM = "AWS4-HMAC-SHA256";
const sha256Hex = (text) => createHash("sha256").update(text, "utf8").digest("hex");
const hmac = (key, text) => createHmac("sha256", key).update(text, "utf8").digest();
/** A header value as SigV4 canonicalises it: each run of white space as one space, and none at the ends. */
const canonicalValue = (value) => value.replace(/\s+/g, " ").trim();
/** YYYYMMDDTHHMMSSZ in UTC. */
function amzDateOf(date) {
	return date.toISOString().replace(/[-:]|\.\d{3}/g, "");
}
/** The Authorization header's value for a canonical request. */
function signatureV4(request, keys, scope) {
	const { method, canonicalUri, canonicalQuery, headers, payloadHash } = request;
	const day = scope.amzDate.slice(0, 8);
	const names = Object.keys(headers).sort();
	const canonical = [
		method,
		canonicalUri,
		canonicalQuery,
		names.map((name) => `${name}:${canonicalValue(headers[name])}\n`).join(""),
		names.join(";"),
		payloadHash
	].join("\n");
	const credentialScope = `${day}/${scope.region}/${scope.service}/aws4_request`;
	const toSign = [
		ALGORITHM,
		scope.amzDate,
		credentialScope,
		sha256Hex(canonical)
	].join("\n");
	const key = [
		scope.region,
		scope.service,
		"aws4_request"
	].reduce(hmac, hmac(`AWS4${keys.secretAccessKey}`, day));
	const signature = hmac(key, toSign).toString("hex");
	return `${ALGORITHM} Credential=${keys.accessKeyId}/${credentialScope}, SignedHeaders=${names.join(";")}, Signature=${signature}`;
}
/**
* A path every service reads as it is sent. Most take an empty segment, `.` and `..` out of it and encode it once more,
* so it holds none of those, and only characters that the encoding leaves as they are.
*/
const PLAIN_PATH = /^(?!.*\/(?:\.{0,2}\/|\.{1,2}$))\/[A-Za-z0-9._~/-]*$/;
const NOT_SIGNED = "sigV4Signer signs a text request to a plain path without a query. Nothing was sent.";
/**
* The signer of one connection's requests on the text transport: Host, Content-Type and every `x-amz-*` header a
* request carries are signed with its text.
*
* What it would sign wrongly it refuses with a TypeError, which ends that request before anything of it is sent, since
* the service would blame the key: a path with a character outside `A-Z a-z 0-9 . _ ~ / -` or with an empty segment,
* `.` or `..` in it, a query, and a body of the byte transport. An option left empty is a TypeError when the signer is
* made, which names the option alone.
*/
function sigV4Signer({ credentials, region, service, clock }) {
	const { accessKeyId, secretAccessKey, sessionToken } = credentials;
	for (const [option, value] of Object.entries({
		"credentials.accessKeyId": accessKeyId,
		"credentials.secretAccessKey": secretAccessKey,
		"credentials.sessionToken": sessionToken,
		region,
		service
	})) if (value === "") throw new TypeError(`sigV4Signer: ${option} is empty`);
	const token = sessionToken === void 0 ? {} : { "x-amz-security-token": sessionToken };
	return {
		headerNames: [
			"authorization",
			"x-amz-date",
			...Object.keys(token)
		],
		sign({ method, host, path, query, headers, body, bodyBytes }) {
			if (!PLAIN_PATH.test(path) || query !== "" || bodyBytes !== void 0) throw new TypeError(NOT_SIGNED);
			const amzDate = amzDateOf(clock());
			const added = {
				"x-amz-date": amzDate,
				...token
			};
			const carried = Object.entries(headers).filter(([name]) => name === "content-type" || name.startsWith("x-amz-"));
			const canonical = {
				method,
				canonicalUri: path,
				canonicalQuery: "",
				headers: {
					...Object.fromEntries(carried),
					host,
					...added
				},
				payloadHash: sha256Hex(body)
			};
			return {
				...added,
				authorization: signatureV4(canonical, credentials, {
					region,
					service,
					amzDate
				})
			};
		}
	};
}

// src/net/answer-parts.ts
const CLOSED_ANSWER = "The answer was closed, so no more of it is read";
const READ_TWICE = "The answer is being read already, and it is read one part after the other";
/**
* Answers the caller of `pending` with `head` and the body of `answer` in parts. A connection that read more than
* `CONNECTION_REUSE_MAX_BYTES` is closed at the end of the body: the kernel has grown its receive buffer, and a later
* answer that waits there would fill it.
*/
function handOverInParts(failures, head, answer, outgoing, pending) {
	let received = 0;
	let ended = false;
	let failure;
	/** Whether what had come is answered no more: this side stopped the request, or let go of the answer. */
	let dropped = false;
	/** The read that found nothing yet, tried again once the stream says more. */
	let waiting;
	const again = () => {
		const take = waiting;
		waiting = void 0;
		take?.();
	};
	const failed = (error, ofConnection) => {
		failure = error;
		if (!ofConnection) dropped = true;
		again();
	};
	const read = () => new Promise((resolve, reject) => {
		if (waiting !== void 0) throw failures.refusal(READ_TWICE);
		const take = () => {
			const part = dropped ? null : answer.read();
			if (part !== null) {
				received += part.length;
				resolve(part);
			} else if (failure !== void 0) reject(failure);
			else if (ended) resolve(null);
			else waiting = take;
		};
		take();
	});
	const handed = {
		...head,
		read,
		async rest(maxBytes) {
			if (!isPositiveInteger(maxBytes)) throw failures.refusal(INVALID_MAX_RESPONSE_BYTES);
			const held = answerBytes();
			let bytes = 0;
			for (let part = await read(); part !== null; part = await read()) {
				bytes += part.length;
				if (bytes > maxBytes) {
					const past = tooLarge(failures, maxBytes);
					pending.fail(past);
					throw past;
				}
				held.add(part);
			}
			return held.bytes().toString("utf8");
		},
		close() {
			dropped = true;
			if (!pending.resolveCut(handed, outgoing)) return;
			answer.destroy();
			outgoing.destroy();
			failed(failures.failure("aborted", CLOSED_ANSWER), false);
		}
	};
	answer.on("readable", again);
	answer.on("end", () => {
		pending.ended();
		ended = pending.resolve(handed, received > CONNECTION_REUSE_MAX_BYTES);
		again();
	});
	pending.handOver(handed, failed);
}

// src/net/text-transport.ts
const FOREIGN_URL = "Invalid host: the request URL would not address the configured host, so it was not sent";
const BODY_AND_FORM = "Invalid request: give a body or form fields, not both";
const TWO_BODIES = "Invalid request: give a text body, a JSON body or form fields, not two";
const INVALID_TEXT_BODY = "Invalid text body: expected a string text and a content type text/<subtype> of visible ASCII and space, at most 1024 bytes";
const INVALID_TEXT_METHOD = "Invalid method: this transport sends GET, POST and DELETE only";
const INVALID_JSON_CONTENT_TYPE = "Invalid jsonContentType: expected application/json, application/x-amz-json-1.0 or application/x-amz-json-1.1";
const JSON_CONTENT_TYPES = Object.freeze([
	"application/json",
	"application/x-amz-json-1.0",
	"application/x-amz-json-1.1"
]);
/** The text transport's JSON content type as checked when the transport is built: one of three, never repeated. */
function jsonContentTypeOf(failures, value) {
	if (value === void 0) return "application/json";
	if (!JSON_CONTENT_TYPES.includes(value)) throw failures.refusal(INVALID_JSON_CONTENT_TYPE);
	return value;
}
/**
* A request's text body as checked before any socket, read once: undefined when absent, else a copy of its content type
* and text, so a getter cannot send another than was checked.
*/
function textBodyOf(failures, value) {
	if (value === void 0) return void 0;
	if (typeof value !== "object" || value === null) throw failures.refusal(INVALID_TEXT_BODY);
	const { contentType, text } = value;
	if (!isTextContentType(contentType) || typeof text !== "string") throw failures.refusal(INVALID_TEXT_BODY);
	return {
		text,
		contentType
	};
}
/**
* The request's payload: a text body as checked, a form serialised here, a JSON body as given under the transport's
* JSON content type, or undefined for none.
*/
function payloadOf(request, jsonContentType, textBody) {
	if (textBody !== void 0) return textBody;
	if (request.form !== void 0) return {
		text: new URLSearchParams(request.form).toString(),
		contentType: "application/x-www-form-urlencoded"
	};
	return request.body === void 0 ? void 0 : {
		text: request.body,
		contentType: jsonContentType
	};
}
/**
* The connection's headers, then the request's own, then the transport's, which no earlier one can replace. `host` is
* set only for a signed request and where the connection states its authority, so any other keeps the Host node:http
* writes and the order it writes it in.
*/
function requestHeaders(connection, perRequest, payload, host) {
	return {
		...connection,
		...perRequest,
		...host === void 0 ? {} : { host },
		"accept-encoding": "identity",
		...payload === void 0 ? {} : {
			"content-type": payload.contentType,
			"content-length": String(Buffer.byteLength(payload.text, "utf8"))
		}
	};
}
function parsedUrl(text) {
	try {
		return new URL(text);
	} catch {
		return null;
	}
}
function createTextTransport(options) {
	const failures = failuresOf(options.failures);
	const refusesUpgrade = optedIn(failures, options.refusesUpgrade, "refusesUpgrade");
	const reportsUnreachable = optedIn(failures, options.reportsUnreachable, "reportsUnreachable");
	const jsonContentType = jsonContentTypeOf(failures, options.jsonContentType);
	const responseHeaderNames = responseHeaderNamesOf(failures, options.responseHeaderNames);
	const { address: { origin: connectionOrigin, host: originsHost }, authorityHost, connectionHeaders, requestHeaderNames, coreSettings } = connectionOf(options, (origin) => ({
		origin: new URL(endpointUrl(origin, "/", failures.refusal)).origin,
		host: originHost(origin, failures.refusal)
	}), {
		reportsUnreachable,
		headersOf: (headers) => lowerCased(failures, headers)
	});
	const host = authorityHost ?? originsHost;
	const signer = options.signer === void 0 ? void 0 : checkedSigner(failures, options.signer, connectionHeaders, requestHeaderNames);
	const core = transportCore(coreSettings);
	/** Sends one checked request and hands `body` its answer once the answer's head passed every check. */
	const exchange = ({ request, method, target, perRequest, textBody, closesConnection, signalUntilSent }, body) => core.queue({
		signal: request.signal,
		signalUntilSent
	}, (pending) => {
		const { hostname, port, path } = urlToHttpOptions(target);
		const payload = payloadOf(request, jsonContentType, textBody);
		let signedRequestHeaders;
		if (signer !== void 0) {
			try {
				const headers = requestHeaders(connectionHeaders, perRequest, payload, host);
				const signed = signedHeaders(failures, signer, {
					method,
					host,
					path: target.pathname,
					query: target.search.slice(1),
					headers: Object.freeze({ ...headers }),
					body: payload?.text ?? ""
				});
				signedRequestHeaders = {
					...headers,
					...signed
				};
			} catch (error) {
				pending.fail(error instanceof Error ? error : new Error(SIGNER_FAILED));
				return;
			}
			if (pending.settled()) return;
		}
		dispatch(core, pending, () => ({
			options: {
				hostname,
				port,
				path,
				method,
				headers: signedRequestHeaders ?? requestHeaders(connectionHeaders, perRequest, payload, authorityHost)
			},
			body: payload?.text,
			closesConnection
		}), (answer, status, outgoing) => {
			if (refusesUpgrade && status === 101) {
				pending.fail(failures.failure("network", SWITCHED_PROTOCOLS));
				return;
			}
			const redirect = redirectRefusal(answer, status, request.url);
			if (redirect !== null) {
				pending.fail(failures.failure("redirect", redirect));
				return;
			}
			const encoding = answer.headers["content-encoding"];
			if (encoding !== void 0 && encoding.trim().toLowerCase() !== "identity") {
				pending.fail(encodingRefusal(failures, encoding));
				return;
			}
			const headers = responseHeaderNames === void 0 ? void 0 : answeredHeaders(failures, answer.rawHeaders, responseHeaderNames);
			if (headers instanceof Error) {
				pending.fail(headers);
				return;
			}
			body({
				status,
				contentType: answer.headers["content-type"] ?? null,
				retryAfter: retryAfterOf(answer.headers["retry-after"]),
				...headers === void 0 ? {} : { headers }
			}, answer, pending, outgoing);
		});
	});
	/** Every check of a request before any socket, but the one of a whole answer's cap. */
	const checkedRequest = (request) => {
		const { signalUntilSent } = request;
		admit(core, {
			signal: request.signal,
			signalUntilSent
		});
		const { method } = request;
		if (method !== "GET" && method !== "POST" && method !== "DELETE") throw failures.refusal(INVALID_TEXT_METHOD);
		const closesConnection = optedIn(failures, request.closesConnection, "closesConnection");
		if (request.body !== void 0 && request.form !== void 0) throw failures.refusal(BODY_AND_FORM);
		const givenTextBody = request.textBody;
		if (givenTextBody !== void 0 && (request.body !== void 0 || request.form !== void 0)) throw failures.refusal(TWO_BODIES);
		const textBody = textBodyOf(failures, givenTextBody);
		const perRequest = perRequestHeaders(failures, request.headers, requestHeaderNames);
		const target = parsedUrl(request.url);
		if (target === null || target.origin !== connectionOrigin || target.username !== "" || target.password !== "") throw failures.refusal(FOREIGN_URL);
		return {
			request,
			method,
			target,
			perRequest,
			textBody,
			closesConnection,
			signalUntilSent
		};
	};
	return {
		async request(request) {
			const checked = checkedRequest(request);
			if (!isPositiveInteger(request.maxResponseBytes)) throw failures.refusal(INVALID_MAX_RESPONSE_BYTES);
			return exchange(checked, (head, answer, pending) => {
				const held = answerBytes();
				let received = 0;
				answer.on("data", (chunk) => {
					received += chunk.length;
					if (received > request.maxResponseBytes) {
						pending.fail(tooLarge(failures, request.maxResponseBytes));
						return;
					}
					held.add(chunk);
				});
				answer.on("end", () => {
					pending.ended();
					if (pending.settled()) return;
					pending.resolve({
						...head,
						text: held.bytes().toString("utf8")
					});
				});
			});
		},
		async requestInParts(request) {
			return exchange(checkedRequest(request), (head, answer, pending, outgoing) => handOverInParts(failures, head, answer, outgoing, pending));
		},
		close() {
			core.close();
		}
	};
}

export { createLine, createTextTransport, describeFetchFailure, jsonListReader, networkFailureKind, sigV4Signer };