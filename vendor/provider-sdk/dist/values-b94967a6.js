import "./codec-f4061510.js";

// src/values/byte-count.ts
/**
* A byte count as display text: `1536` is `1.5 KB`.
*
* A negative or non-finite input is not a magnitude, so it is refused as "N/A"
* rather than drawn as a figure. All five of -1, -1536, NaN, Infinity and
* -Infinity measured as the literal "NaN undefined" before this guard, by two
* different routes: `Math.log` is NaN for a negative and for NaN, so the unit
* index is NaN, while `Math.log(Infinity)` is Infinity, so the index is Infinity
* - either way it lands outside the array and the division reduces to NaN. "N/A"
* is the string a panel shows for a size it does not have. A real 0 stays "0 B"
* because zero bytes IS a measurement, and `-0` reaches that arm first
* (`-0 === 0` is true), so it never sees the refusal below.
*
* The ladder gains PB and EB, and the index is CLAMPED to its end. Two rungs is
* a judgement, the clamp is the guarantee: a byte count stops being an exact
* integer in a double at 2^53, which is 8 PB, so rungs past EB would spell
* magnitudes the input can no longer carry - and a double stays finite up to
* 1024^102 (measured), so no ladder length can outrun the input range. Without
* the clamp a petabyte read as "1 undefined" - a number wearing a missing unit,
* which scans as a figure rather than as garbage - and so did every larger
* input. A size summed over every part of a large database reaches PB scale.
*/
function formatBytes(bytes) {
	if (bytes === 0) return "0 B";
	if (!Number.isFinite(bytes) || bytes < 0) return "N/A";
	const k = 1024;
	const sizes = [
		"B",
		"KB",
		"MB",
		"GB",
		"TB",
		"PB",
		"EB"
	];
	const i = Math.min(Math.floor(Math.log(bytes) / Math.log(k)), sizes.length - 1);
	return `${parseFloat((bytes / Math.pow(k, i)).toFixed(2))} ${sizes[i]}`;
}

// src/values/json-integers.ts
/**
* 64-bit integers in JSON text.
*
* `JSON.parse` has no exact form for an integer wider than 2^53: it rounds one
* silently, with no error at all. A server that sends a 64-bit column as an
* UNQUOTED JSON number therefore cannot be parsed by the runtime alone, and the
* only place left to fix it is the raw text, before it is parsed.
*
* A caller runs `quoteUnsafeIntegers` over an answer body before parsing it, and
* again over any JSON text a string value of that body carries (a query plan
* column, for example): the outer pass rightly leaves digits inside a string
* alone, so the inner parse is a second, independent chance to round the same
* value.
*
* Nothing here belongs to an engine: it is a property of JSON text and of
* `JSON.parse`.
*/
/** `Number.MAX_SAFE_INTEGER` as digits: the widest integer JSON.parse keeps exact. */
const SAFE_DIGITS = String(Number.MAX_SAFE_INTEGER);
function isDigit$1(char) {
	return char !== void 0 && char >= "0" && char <= "9";
}
/**
* True when a digit run cannot survive `JSON.parse`.
*
* Compared as DIGITS rather than as numbers, because converting it to a number to
* find out whether converting it to a number is safe is the bug. Equal-length
* digit strings compare numerically, and the safe range is symmetric
* (`MIN_SAFE_INTEGER` is `-MAX_SAFE_INTEGER`), so the sign never matters.
*/
function exceedsSafeRange(digits) {
	if (digits.length !== SAFE_DIGITS.length) return digits.length > SAFE_DIGITS.length;
	return digits > SAFE_DIGITS;
}
/** Index just past the string literal that starts at `start`, or the end of the text. */
function endOfString$1(text, start) {
	let index = start + 1;
	while (index < text.length) {
		const char = text[index];
		if (char === "\\") {
			index += 2;
			continue;
		}
		index += 1;
		if (char === "\"") break;
	}
	return index;
}
/** The JSON number starting at `start`, or null when nothing there starts one. */
function numberAt(text, start) {
	let index = text[start] === "-" ? start + 1 : start;
	const digitsStart = index;
	while (isDigit$1(text[index])) index += 1;
	if (index === digitsStart) return null;
	const digits = text.slice(digitsStart, index);
	let integral = true;
	if (text[index] === ".") {
		integral = false;
		index += 1;
		while (isDigit$1(text[index])) index += 1;
	}
	if (text[index] === "e" || text[index] === "E") {
		integral = false;
		index += 1;
		if (text[index] === "+" || text[index] === "-") index += 1;
		while (isDigit$1(text[index])) index += 1;
	}
	return {
		end: index,
		digits,
		integral
	};
}
/**
* Quote every integer literal `JSON.parse` would round, leaving everything else
* byte-for-byte alone.
*
* Live-verified on real ingested data: a BIGINT column holding 9007199254740993
* (2^53 + 1) comes back from a SQL engine's HTTP answer as the UNQUOTED JSON
* number 9007199254740993, and `JSON.parse` turns it into 9007199254740992 with
* no error whatsoever. The quoted value then reaches the caller as an exact
* string.
*
* A single pass, and STRING-AWARE, which is the whole difficulty: a digit run
* inside `"id: 9007199254740993"` is a value the user is reading and must not be
* touched. Only integers are rewritten - a float is a double on both sides, so
* quoting one would turn a number the grid can sort into a string it cannot.
*/
function quoteUnsafeIntegers(jsonText) {
	/** Non-null only once something needs rewriting, so the common body is returned as is. */
	let rewritten = null;
	let copiedTo = 0;
	let index = 0;
	while (index < jsonText.length) {
		if (jsonText[index] === "\"") {
			index = endOfString$1(jsonText, index);
			continue;
		}
		const number = numberAt(jsonText, index);
		if (number === null) {
			index += 1;
			continue;
		}
		if (number.integral && exceedsSafeRange(number.digits)) {
			rewritten ??= [];
			rewritten.push(jsonText.slice(copiedTo, index), "\"", jsonText.slice(index, number.end), "\"");
			copiedTo = number.end;
		}
		index = number.end;
	}
	if (rewritten === null) return jsonText;
	rewritten.push(jsonText.slice(copiedTo));
	return rewritten.join("");
}
/** Whether `test` is true of some number of the text, its strings skipped; each number is handed over with its literal. */
function someNumber(jsonText, test) {
	let index = 0;
	while (index < jsonText.length) {
		if (jsonText[index] === "\"") {
			index = endOfString$1(jsonText, index);
			continue;
		}
		const number = numberAt(jsonText, index);
		if (number === null) {
			index += 1;
			continue;
		}
		if (test(number, jsonText.slice(index, number.end))) return true;
		index = number.end;
	}
	return false;
}
/**
* True when some number literal in the text would come back different from a
* `JSON.stringify(JSON.parse(text))` round trip.
*
* `quoteUnsafeIntegers` answers this for integers only, which is enough where the
* value goes on to a grid cell. A caller that shows the JSON TEXT itself needs the
* wider question, because a fraction or an exponent is rounded just as silently:
* measured on a stored JSON document, a stored `12345678901234567890.12` came back as
* 12345678901234567000, `0.1234567890123456789` as 0.12345678901234568 and `1e400`
* as null. Each literal is compared with its own round trip, so a spelling the trip
* would merely change (`1.0`) counts too: the stored text is the only one that is
* certainly what was written. Digits inside a string value are skipped, the same
* string-aware walk as above.
*/
function carriesLossyNumber(jsonText) {
	return someNumber(jsonText, (_number, literal) => JSON.stringify(Number(literal)) !== literal);
}
/** A decimal's digits without its sign, point, exponent and outer zeros; the lookbehind passes a run of zeros once. */
function significantDigits(decimal) {
	return decimal.replace(/e.*|\D/gi, "").replace(/^0+|(?<!0)0+$/g, "");
}
/**
* Whether a double keeps every digit of `decimal`: JavaScript prints the double of it with the same digits, though
* not always in the same spelling (`19.90` as `19.9`, `1e2` as `100`).
*/
function doubleKeepsDigits(decimal) {
	if (decimal.length < 16 && !/e/i.test(decimal)) return true;
	const double = Number(decimal);
	return String(double) === decimal || significantDigits(double.toExponential()) === significantDigits(decimal);
}
/**
* A number the parse may change: one of 16 digits or more, the point among them, or one with an exponent. It is looked
* for where a number of a JSON text starts, and an id in a string (`"4e2f-..."`) does not, so most texts hold none.
*/
const MAY_CHANGE = /(?:^|[\s[:,])-?\d(?:[\d.]{15}|[\d.]*[eE])/;
/**
* True when `JSON.parse(quoteUnsafeIntegers(text))` holds some number of the text as anything but that number: an
* integer past the safe range, which is its digits in a string there, or a number whose digits a double does not keep.
*
* Where `carriesLossyNumber` asks whether the parse prints the text again, this asks whether it holds the same
* numbers, so a spelling alone (`19.90`, `1.0`, `1e2`) does not count. A caller that hands the parsed document on asks
* it to tell whether the text has to go with it.
*/
function parseChangesNumber(jsonText) {
	if (!MAY_CHANGE.test(jsonText)) return false;
	return someNumber(jsonText, ({ digits, integral }, literal) => integral ? exceedsSafeRange(digits) : !doubleKeepsDigits(literal));
}

// src/values/exact-json.ts
/**
* An answer's JSON as values with every digit of its numbers, and how many values it holds, known before one is made.
*
* `JSON.parse` rounds an integer past 2^53 without a word. The runtime hands each number's literal to a reviver, but one
* that is told of every value takes three times the memory and twenty times as long: measured on Node 24, a list of
* 990,000 numbers takes 97 MiB and 390 ms that way, and 29 MiB and 16 ms without one. So a text whose numbers all fit,
* as nearly every one's do, is parsed without.
*/
const QUOTE = 34;
const COMMA = 44;
const ZERO = 48;
const NINE = 57;
const COLON = 58;
const LIST_OPENS = 91;
const BACKSLASH = 92;
const LIST_CLOSES = 93;
const OBJECT_OPENS = 123;
const OBJECT_CLOSES = 125;
/** The members of the runtime's `JSON` that the TypeScript library does not declare yet. */
const RAW = JSON;
/** Whether `value` is a number of a parsed text that is kept as its literal (`parseExact`). */
const isRawNumber = (value) => RAW.isRawJSON(value);
const isDigit = (code) => code >= ZERO && code <= NINE;
const isSpace = (code) => code === 32 || code === 10 || code === 13 || code === 9;
/** Where the string that opens at `start` ends: its closing quote, or the end of the text. */
function endOfString(text, start) {
	for (let end = text.indexOf("\"", start + 1); end !== -1; end = text.indexOf("\"", end + 1)) {
		let escapes = 0;
		while (text.charCodeAt(end - 1 - escapes) === BACKSLASH) escapes += 1;
		if (escapes % 2 === 0) return end;
	}
	return text.length;
}
/**
* How many parts an object with a member named by a number counts as beside its own. The runtime keeps such members in a
* table, 350 bytes for the smallest where another small object takes 40.
*/
const TABLE_PARTS = 9;
/** The names JavaScript keeps in that table are the whole numbers up to this one, without a zero before them. */
const LAST_INDEX = 0xfffffffe;
const WHOLE = /^(?:0|[1-9]\d{0,9})$/;
/** The longest such a name can be written: each of ten digits as an escape. */
const LONGEST_INDEX = 60;
/** Whether the string between the quotes at `start` and `end` names a member, by a number. */
function namesIndex(text, start, end) {
	const first = text.charCodeAt(start + 1);
	if (!isDigit(first) && first !== BACKSLASH || end - start - 1 > LONGEST_INDEX) return false;
	let next = end + 1;
	while (isSpace(text.charCodeAt(next))) next += 1;
	if (text.charCodeAt(next) !== COLON) return false;
	const name = text.slice(start + 1, end).replace(/\\u003([0-9])/g, "$1");
	return WHOLE.test(name) && Number(name) <= LAST_INDEX;
}
/**
* What the JSON `text` holds, read no further than it takes to say that it is past `most`: what a parse of it takes goes
* by how many parts it has rather than by how long it is, and one nested too deep cannot be parsed.
*/
function jsonSize(text, most) {
	let parts = 0;
	let containers = 0;
	const mostContainers = most.containers ?? Number.POSITIVE_INFINITY;
	/** For each list and object that is open, whether it may still turn out to be an object that is kept in a table. */
	const open = [];
	for (let at = 0; at < text.length; at += 1) {
		const code = text.charCodeAt(at);
		if (code === QUOTE) {
			const end = endOfString(text, at);
			if (open[open.length - 1] === true && namesIndex(text, at, end)) {
				open[open.length - 1] = false;
				parts += TABLE_PARTS;
			}
			at = end;
		} else if (code === LIST_CLOSES || code === OBJECT_CLOSES) {
			open.pop();
			continue;
		} else if (code === COMMA) parts += 1;
		else if (code === LIST_OPENS || code === OBJECT_OPENS) {
			parts += 1;
			containers += 1;
			open.push(code === OBJECT_OPENS);
		} else continue;
		if (parts > most.parts) return {
			parts,
			containers,
			over: "parts"
		};
		if (containers > mostContainers) return {
			parts,
			containers,
			over: "containers"
		};
		if (open.length > most.depth) return {
			parts,
			containers,
			over: "depth"
		};
	}
	return {
		parts,
		containers,
		over: void 0
	};
}
const INTEGER = /^-?\d+$/;
/** Whether a JavaScript number holds `literal`; an integer past 2^53 is never one, though some would survive. */
function numberHolds(literal) {
	return INTEGER.test(literal) ? Number.isSafeInteger(Number(literal)) : doubleKeepsDigits(literal);
}
/**
* The parse of `text`, each integer past 2^53 and each other number a double would change as a `RawNumber`. It throws a
* SyntaxError where `JSON.parse` does, and a RangeError for a text with such a number that is nested some thousand levels
* deep, which `jsonSize` says before.
*/
function parseExact(text) {
	if (!parseChangesNumber(text)) return JSON.parse(text);
	return RAW.parse(text, (_name, value, { source }) => typeof value === "number" && source !== void 0 && !numberHolds(source) ? RAW.rawJSON(source) : value);
}
/** Whether `value` holds a number kept as its literal. */
const holdsRawNumber = (value) => typeof value === "object" && value !== null && (isRawNumber(value) || Object.values(value).some(holdsRawNumber));
/**
* A copy of `value` with each kept number as the text of its digits. An object's copy begins as the parse of its names
* alone, which has room for all of them at once (records.ts), and shares its texts with `value`.
*/
function copyWithTexts(value) {
	if (typeof value !== "object" || value === null) return value;
	if (isRawNumber(value)) return value.rawJSON;
	if (Array.isArray(value)) return value.map(copyWithTexts);
	const members = value;
	const names = JSON.stringify(members, function(_name, member) {
		return this === members ? null : member;
	});
	const copy = JSON.parse(names);
	for (const name in copy) copy[name] = copyWithTexts(members[name]);
	return copy;
}
/**
* `value` as a cell shows it, each number kept as its literal (`RawNumber`) as the text of that, or `value` itself where
* it holds none.
*/
function numbersAsTexts(value) {
	return holdsRawNumber(value) ? copyWithTexts(value) : value;
}

// src/values/graph.ts
/**
* Graph values as tagged JSON
*
* A graph engine's result carries nodes, relationships and paths, which have no JSON form of their own.
* A provider writes each one as a plain object tagged with `"~graph"`, in one of the three forms below, so a row is
* JSON-safe before it leaves the server and Studio's graph view can still tell a node from a map that happens to hold
* the same keys.
* The view draws every tagged value it finds in a result's cells, and a provider names a result column after the one
* form its values share with `graphColumnType`.
*
* This module holds only the forms and two pure helpers: recognising a tagged value, and naming a result column
* after the one graph form its values share.
* It is browser-safe: no driver import, no I/O.
*/
/** The key every graph form carries; its value names the form. */
const GRAPH_TAG = "~graph";
/** An object created by a literal or `JSON.parse`, not a class instance. */
function isPlainObject(value) {
	if (typeof value !== "object" || value === null || Array.isArray(value)) return false;
	const proto = Object.getPrototypeOf(value);
	return proto === Object.prototype || proto === null;
}
function isStringArray(value) {
	return Array.isArray(value) && value.every((item) => typeof item === "string");
}
/**
* True for a plain object tagged as one of the three forms with every required
* field of the right primitive type. A user's map with a `~graph` key of any
* other value, or with a missing field, is data and stays false.
*/
function isGraphValueJson(value) {
	if (!isPlainObject(value)) return false;
	switch (value[GRAPH_TAG]) {
		case "node": return typeof value.elementId === "string" && isStringArray(value.labels) && isPlainObject(value.properties);
		case "relationship": return typeof value.elementId === "string" && typeof value.type === "string" && typeof value.startNodeElementId === "string" && typeof value.endNodeElementId === "string" && isPlainObject(value.properties);
		case "path": return Array.isArray(value.nodes) && Array.isArray(value.relationships);
		default: return false;
	}
}
const FORM_NAMES = {
	node: "Node",
	relationship: "Relationship",
	path: "Path"
};
/**
* "Node", "Relationship", "Path" when every non-null value has that form;
* "Mixed" when graph values of several forms or graph and non-graph values mix;
* undefined when no value is a graph value, which includes an empty or all-null
* column.
*/
function graphColumnType(values) {
	let form;
	let sawOther = false;
	for (const value of values) {
		if (value === null || value === void 0) continue;
		if (!isGraphValueJson(value)) {
			sawOther = true;
			continue;
		}
		if (form !== void 0 && form !== value["~graph"]) return "Mixed";
		form = value[GRAPH_TAG];
	}
	if (form === void 0) return void 0;
	return sawOther ? "Mixed" : FORM_NAMES[form];
}

export { GRAPH_TAG, carriesLossyNumber, doubleKeepsDigits, formatBytes, graphColumnType, isGraphValueJson, isRawNumber, jsonSize, numbersAsTexts, parseChangesNumber, parseExact, quoteUnsafeIntegers };