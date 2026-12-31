import { exceedsUtf8Bytes, utf8ByteLength } from "./bounds-27b3588d.js";
import { absentReading } from "./manifest/absent-readings.js";
import { checkIntRange, isTaggedFloat, isTaggedInt, taggedNumber } from "./tagged-json-894bb22f.js";
import "./shell-words-fb2f6d75.js";

// src/console/dialect.ts
/**
* A request refused before its execution call, with the phase whose rule refused it. A plain `Error`: a provider
* catches it inside its own code and raises it at its error edge as the kind it chooses.
*/
var RequestRefusal = class RequestRefusal extends Error {
	phase;
	key;
	constructor(message, phase, 
	/** The body key the refusal names, when it names one. */
	key = null) {
		super(message);
		this.phase = phase;
		this.key = key;
		this.name = "RequestRefusal";
		Object.setPrototypeOf(this, RequestRefusal.prototype);
	}
};

// src/console/lexer.ts
const INITIAL_CONSOLE_STATE = Object.freeze({
	section: "before-request",
	inString: false,
	depth: 0
});
const NUMBER_LITERAL = /^-?(?:0|[1-9][0-9]*)(?:\.[0-9]+)?(?:[eE][+-]?[0-9]+)?$/;
const KEYWORDS = Object.freeze([
	"true",
	"false",
	"null"
]);
const isWhitespace$1 = (character) => character === " " || character === "	" || character === "\r";
const isDelimiter = (character) => "{}[]:,\"".includes(character) || isWhitespace$1(character);
function skipWhitespace$1(line, from) {
	let at = from;
	while (at < line.length && isWhitespace$1(line[at])) at++;
	return at;
}
/** The end of a request-line word: the next whitespace or the end of the line. */
function requestWordEnd(line, from) {
	let at = from;
	while (at < line.length && !isWhitespace$1(line[at])) at++;
	return at;
}
/** The end of a body word: the next whitespace, the next structural character or quote, or the end of the line. */
function bodyWordEnd(line, from) {
	let at = from + 1;
	while (at < line.length && !isDelimiter(line[at])) at++;
	return at;
}
/** The column after the quote that closes a string whose text starts at `from`, or -1 when the line ends first. */
function stringEnd(line, from) {
	for (let at = from; at < line.length; at++) if (line[at] === "\\") at++;
	else if (line[at] === "\"") return at + 1;
	return -1;
}
/**
* The tokens of one line, read in the state the line before left, and the state this line leaves.
*
* `lineNumber` is the token's `line`; `charge`, when given, sees every token before it joins the line's list, which
* is where the parser charges its bounds, so an oversize text is refused before its tokens are kept. A charge that
* returns false stops the line after that token: the rest of the line is not read, and the state returned is the
* state at the stop.
*/
function tokenizeLine(spec, line, state, lineNumber = 1, charge) {
	const tokens = [];
	const read = { stopped: false };
	const push = (kind, start, end) => {
		if (end <= start) return;
		const token = {
			kind,
			line: lineNumber,
			start,
			end
		};
		if (charge?.(token, line) === false) read.stopped = true;
		tokens.push(token);
	};
	let { section, inString, depth } = state;
	let at = 0;
	if (inString) {
		const close = stringEnd(line, 0);
		if (close === -1) {
			push("invalid", 0, line.length);
			return {
				tokens,
				state: {
					section,
					inString,
					depth
				}
			};
		}
		push("invalid", 0, close);
		at = close;
		inString = false;
	}
	if (section === "before-request") {
		const lead = skipWhitespace$1(line, at);
		push("whitespace", at, lead);
		at = lead;
		if (at === line.length) return {
			tokens,
			state: {
				section,
				inString,
				depth
			}
		};
		if (spec.commentMarkers.some((marker) => line.startsWith(marker, at))) {
			push("comment", at, line.length);
			return {
				tokens,
				state: {
					section,
					inString,
					depth
				}
			};
		}
		const methodEnd = requestWordEnd(line, at);
		push(spec.methods.includes(line.slice(at, methodEnd)) ? "method" : "invalid", at, methodEnd);
		const targetStart = skipWhitespace$1(line, methodEnd);
		push("whitespace", methodEnd, targetStart);
		const targetEnd = requestWordEnd(line, targetStart);
		pushTarget(line, targetStart, targetEnd, push);
		at = targetEnd;
		section = "body";
		depth = 0;
	}
	while (at < line.length && !read.stopped) {
		const character = line[at];
		if (isWhitespace$1(character)) {
			const end = skipWhitespace$1(line, at);
			push("whitespace", at, end);
			at = end;
		} else if (character === "/" && line[at + 1] === "/") {
			push(spec.bodyComments ? "comment" : "invalid", at, line.length);
			at = line.length;
		} else if (character === "#" || section === "after-body") {
			push("invalid", at, line.length);
			at = line.length;
		} else if (character === "\"") {
			const close = stringEnd(line, at + 1);
			if (close === -1) {
				push("invalid", at, line.length);
				inString = true;
				at = line.length;
			} else {
				push(line[skipWhitespace$1(line, close)] === ":" ? "key" : "string", at, close);
				at = close;
			}
		} else if (character === "{" || character === "[") {
			push("punctuation", at, at + 1);
			depth = Math.min(depth + 1, spec.maxDepth + 1);
			at++;
		} else if (character === "}" || character === "]") {
			push("punctuation", at, at + 1);
			if (depth > 0) {
				depth--;
				if (depth === 0) section = "after-body";
			}
			at++;
		} else if (character === ":" || character === ",") {
			push("punctuation", at, at + 1);
			at++;
		} else {
			const end = bodyWordEnd(line, at);
			const word = line.slice(at, end);
			push(NUMBER_LITERAL.test(word) ? "number" : KEYWORDS.includes(word) ? "keyword" : "invalid", at, end);
			at = end;
		}
	}
	return {
		tokens,
		state: {
			section,
			inString,
			depth
		}
	};
}
/** The request line's target: path text, `{name}` segments, a query string, and anything from a `#` on, invalid. */
function pushTarget(line, start, end, push) {
	const hash = line.indexOf("#", start);
	const fragment = hash !== -1 && hash < end ? hash : end;
	const question = line.indexOf("?", start);
	const pathEnd = question !== -1 && question < fragment ? question : fragment;
	let at = start;
	while (at < pathEnd) {
		const open = line.indexOf("{", at);
		if (open === -1 || open >= pathEnd) {
			push("path", at, pathEnd);
			break;
		}
		const close = line.indexOf("}", open);
		const paramEnd = close === -1 || close >= pathEnd ? pathEnd : close + 1;
		push("path", at, open);
		push("path-param", open, paramEnd);
		at = paramEnd;
	}
	push("query", pathEnd, fragment);
	push("invalid", fragment, end);
}
/** Whether two line states are the same, which tells the editor that the lines below need no new reading. */
function consoleLineStatesEqual(a, b) {
	return a.section === b.section && a.inString === b.inString && a.depth === b.depth;
}

// src/console/parser.ts
/**
* A console text the grammar refuses, with the rule's code, its sentence and the 1-based line and column it names; the
* message is the sentence followed by the place.
*
* The rule's code is `reason`, not `code`, so a caller that raises the refusal as an error class of its own, which may
* carry a `code` of its own, keeps both. `sentence` is the refusal's words without the place, which such a caller
* hands its own class with `line` and `column`. A reader that branches on the grammar's rule reads `reason`.
*/
var ConsoleRefusal = class ConsoleRefusal extends RequestRefusal {
	reason;
	sentence;
	line;
	column;
	constructor(reason, sentence, line, column, key = null) {
		super(`${sentence} (line ${line}, column ${column})`, 0, key);
		this.reason = reason;
		this.sentence = sentence;
		this.line = line;
		this.column = column;
		this.name = "ConsoleRefusal";
		Object.setPrototypeOf(this, ConsoleRefusal.prototype);
	}
};
/** Every HTTP method, so a second request line is named as one whatever the dialect's own method set. */
const HTTP_METHODS = Object.freeze([
	"GET",
	"HEAD",
	"POST",
	"PUT",
	"PATCH",
	"DELETE",
	"OPTIONS"
]);
const HEADER_LINE = /^\s*[A-Za-z][A-Za-z0-9-]*:\s/;
/** A UUID in the two forms a server reads in a path and a body alike: hyphenated, or its 32 hex digits alone. */
const UUID = /^(?:[0-9a-fA-F]{32}|[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12})$/;
const UINT64_MAX = "18446744073709551615";
const POSITIVE_INT = /^[1-9][0-9]*$/;
const SHOWN$1 = 40;
/** A line of nothing but whitespace, which the lexer need not read: it holds no token that is kept. */
const BLANK_LINE = /^[ \t\r]*$/;
const NO_TOKENS = Object.freeze([]);
/** A character that draws nothing or draws as a plain space: a control, a no-break or wide space, a mark, a BOM. */
const drawsNothing = (code) => code < 32 || code >= 127 && code <= 160 || code === 173 || code === 5760 || code >= 8192 && code <= 8207 || code >= 8232 && code <= 8239 || code >= 8287 && code <= 8292 || code === 12288 || code === 65279;
/**
* A piece of the text as a refusal quotes it: cut at a bound, and each character that draws nothing written as its
* code point, `<U+00A0>`, so a text pasted with a BOM or no-break spaces is told what was found.
*/
function shown(text) {
	const cut = text.length > SHOWN$1 ? `${text.slice(0, SHOWN$1)}...` : text;
	let out = "";
	for (let at = 0; at < cut.length; at++) {
		const code = cut.charCodeAt(at);
		out += drawsNothing(code) ? `<U+${code.toString(16).toUpperCase().padStart(4, "0")}>` : cut[at];
	}
	return out;
}
const SCALAR_KINDS = Object.freeze([
	"string",
	"number",
	"keyword"
]);
/**
* The four body bounds, charged token by token while the lexer reads, before a line's tokens are kept: depth, and
* three counts. A structural node is an object, an array that is neither all numbers nor all strings, and any
* value outside such an array; a number inside an array of numbers is a numeric leaf, and a string inside an array
* of strings a scalar leaf. An array is counted as a list until its first element of another kind, when its
* elements and the array itself move to the node count, and an array that closes empty is a node.
*
* It also follows the body's grammar far enough to say where a token cannot stand, and `charge` answers false
* there, so the read stops at that token: a text of separators, keys or stray words is not tokenised to its end
* before the reader refuses it at the same token.
*/
var BodyBounds = class {
	spec;
	frames = [];
	nodes = 0;
	numbers = 0;
	scalars = 0;
	/** The request line's 1-based number and the column its body may start at, known from its first token. */
	requestLine = 0;
	bodyColumn = 0;
	closed = false;
	constructor(spec) {
		this.spec = spec;
	}
	/** Charges one token against the bounds; false when the body's grammar cannot take the token where it stands. */
	charge(token, line) {
		if (token.kind === "whitespace" || token.kind === "comment") return true;
		if (this.requestLine === 0) {
			this.requestLine = token.line;
			this.bodyColumn = wordEnd(line, skipWhitespace(line, wordEnd(line, token.start)));
		}
		if (token.line === this.requestLine && token.start < this.bodyColumn) return true;
		const character = token.kind === "punctuation" ? line[token.start] : "";
		if (!this.fits(token, character)) return false;
		if (character === "{" || character === "[") {
			this.element(token);
			if (character === "{") this.node(token);
			this.frames.push({
				array: character === "[",
				numbers: 0,
				strings: 0,
				mixed: character === "{",
				expected: "first"
			});
			if (this.frames.length > this.spec.maxDepth) throw new ConsoleRefusal("too-deep", `The body nests objects and arrays deeper than the console's bound of ${this.spec.maxDepth}.`, token.line, token.start + 1);
		} else if (character === "}" || character === "]") {
			const frame = this.frames.pop();
			if (frame.array && !frame.mixed && frame.numbers === 0 && frame.strings === 0) this.node(token);
			this.closed = this.frames.length === 0;
		} else if (token.kind === "number") this.leaf("number", token);
		else if (token.kind === "string" && this.frames[this.frames.length - 1].expected !== "colon") this.leaf("string", token);
		else if (token.kind === "keyword") this.leaf("other", token);
		return true;
	}
	/** Whether the grammar takes the token where it stands, moving the open container on to what it expects next. */
	fits(token, character) {
		const frame = this.frames[this.frames.length - 1];
		if (frame === void 0) return !this.closed && character === "{";
		const value = SCALAR_KINDS.includes(token.kind) || character === "{" || character === "[";
		const { expected } = frame;
		if (frame.array) {
			if (expected === "separator") {
				if (character === ",") frame.expected = "value";
				return character === "," || character === "]";
			}
			if (value) frame.expected = "separator";
			return value || expected === "first" && character === "]";
		}
		if (expected === "separator") {
			if (character === ",") frame.expected = "key";
			return character === "," || character === "}";
		}
		if (expected === "colon") {
			frame.expected = "value";
			return character === ":";
		}
		if (expected === "value") {
			frame.expected = "separator";
			return value;
		}
		if (token.kind === "key" || token.kind === "string") {
			frame.expected = "colon";
			return true;
		}
		return expected === "first" && character === "}";
	}
	leaf(kind, token) {
		const parent = this.frames[this.frames.length - 1];
		if (parent !== void 0 && parent.array && !parent.mixed) {
			if (kind === "number" && parent.strings === 0) {
				parent.numbers++;
				if (++this.numbers > this.spec.maxNumericLeaves) throw new ConsoleRefusal("too-many-numbers", `The body holds more than ${this.spec.maxNumericLeaves} numbers in its lists of numbers, the console's bound.`, token.line, token.start + 1);
				return;
			}
			if (kind === "string" && parent.numbers === 0) {
				parent.strings++;
				if (++this.scalars > this.spec.maxScalarLeaves) throw new ConsoleRefusal("too-many-scalars", `The body holds more than ${this.spec.maxScalarLeaves} strings in its lists of strings, the console's bound.`, token.line, token.start + 1);
				return;
			}
			this.mix(parent, token);
		}
		this.node(token);
	}
	/** A container opening: a list that holds it is no list. */
	element(token) {
		const parent = this.frames[this.frames.length - 1];
		if (parent !== void 0 && parent.array && !parent.mixed) this.mix(parent, token);
	}
	mix(frame, token) {
		this.numbers -= frame.numbers;
		this.scalars -= frame.strings;
		this.nodes += frame.numbers + frame.strings;
		frame.numbers = 0;
		frame.strings = 0;
		frame.mixed = true;
		this.node(token);
	}
	node(token) {
		if (++this.nodes > this.spec.maxNodes) throw new ConsoleRefusal("too-many-nodes", `The body holds more than ${this.spec.maxNodes} objects, arrays and values, the console's bound.`, token.line, token.start + 1);
	}
};
const isWhitespace = (character) => character === " " || character === "	" || character === "\r";
function wordEnd(line, from) {
	let at = from;
	while (at < line.length && !isWhitespace(line[at])) at++;
	return at;
}
function skipWhitespace(line, from) {
	let at = from;
	while (at < line.length && isWhitespace(line[at])) at++;
	return at;
}
/**
* The text read within the dialect's bounds: the text bound in UTF-8 bytes before anything else, then every line
* through the lexer with the body bounds charged as it reads, then the request line found. Refuses an empty text,
* an oversize one, a body past a bound, and a text that holds no request line. `comments` keeps the comment tokens,
* which only a reader that writes the text back needs.
*/
function consoleTokens(spec, text, comments = false) {
	if (text.trim() === "") throw new ConsoleRefusal("empty", "The console text is empty: write a request line, a method and a route, and its JSON body.", 1, 1);
	if (exceedsUtf8Bytes(text, spec.maxTextBytes)) throw new ConsoleRefusal("too-large", `The text is ${utf8ByteLength(text)} bytes, above the console's bound of ${spec.maxTextBytes} bytes.`, 1, 1);
	const lines = text.split("\n");
	const bounds = new BodyBounds(spec);
	const tokens = [];
	let state = INITIAL_CONSOLE_STATE;
	let requestLine = -1;
	let reading = true;
	const charge = (token, line) => {
		reading = bounds.charge(token, line);
		return reading;
	};
	const dropped = (token) => token.kind === "whitespace" || !comments && token.kind === "comment";
	for (let index = 0; index < lines.length; index++) {
		if (!state.inString && BLANK_LINE.test(lines[index])) {
			tokens.push(NO_TOKENS);
			continue;
		}
		const read = tokenizeLine(spec, lines[index], state, index + 1, charge);
		if (requestLine === -1 && read.state.section !== "before-request") requestLine = index;
		const kept = read.tokens.some(dropped) ? read.tokens.filter((token) => !dropped(token)) : read.tokens;
		tokens.push(kept.length === 0 ? NO_TOKENS : kept);
		state = read.state;
		if (!reading) break;
	}
	if (requestLine === -1) throw new ConsoleRefusal("no-request", "The text holds only comments: write a request line after them.", lines.length, 1);
	const line = lines[requestLine];
	const methodColumn = skipWhitespace(line, 0);
	const methodEnd = wordEnd(line, methodColumn);
	const targetColumn = skipWhitespace(line, methodEnd);
	const bodyColumn = wordEnd(line, targetColumn);
	return {
		lines,
		tokens,
		request: {
			line: requestLine,
			method: line.slice(methodColumn, methodEnd),
			methodColumn,
			target: line.slice(targetColumn, bodyColumn),
			targetColumn,
			bodyColumn
		}
	};
}
/** Reads the body's tokens in order, skipping comments, from the end of the request line's target. */
var BodyCursor = class {
	spec;
	text;
	lineIndex;
	tokenIndex = 0;
	constructor(spec, text) {
		this.spec = spec;
		this.text = text;
		this.lineIndex = text.request.line;
		const first = text.tokens[this.lineIndex];
		while (this.tokenIndex < first.length && first[this.tokenIndex].start < text.request.bodyColumn) this.tokenIndex++;
	}
	next() {
		for (;;) {
			const line = this.text.tokens[this.lineIndex];
			if (line === void 0) return void 0;
			const token = line[this.tokenIndex];
			if (token === void 0) {
				this.lineIndex++;
				this.tokenIndex = 0;
				continue;
			}
			this.tokenIndex++;
			if (token.kind !== "comment") return token;
		}
	}
	textOf(token) {
		return this.text.lines[token.line - 1].slice(token.start, token.end);
	}
	/** The refusal for a token the grammar did not expect at this place. */
	unexpected(token, expected) {
		if (token === void 0) {
			const last = this.text.lines.length;
			return new ConsoleRefusal("malformed-json", "The body ends before its closing bracket.", last, this.text.lines[last - 1].length + 1);
		}
		const text = this.textOf(token);
		const at = (code, sentence) => new ConsoleRefusal(code, sentence, token.line, token.start + 1);
		if (text.startsWith("#")) return at("comment-position", "A # comment is accepted only before the request line.");
		if (text.startsWith("//")) return at("body-comment", "A // comment is not accepted after this console's request line.");
		if (token.kind === "invalid" && text.startsWith("\"")) return at("unterminated-string", "A string is not closed before the end of its line.");
		if (/^(?:\.{2,}|…)/.test(text)) return at("ellipsis", "Replace ... with the values it stands for: the console runs the text as written.");
		return at("malformed-json", `Expected ${expected}, found ${shown(text)}.`);
	}
	/** The refusal for a token where only the body, or nothing, may stand: a second request, a header or a stray. */
	stray(token, where) {
		const lineText = this.text.lines[token.line - 1];
		const firstOnLine = skipWhitespace(lineText, 0) === token.start;
		const firstWord = lineText.slice(token.start, wordEnd(lineText, token.start));
		if (firstOnLine && (HTTP_METHODS.includes(firstWord) || this.spec.methods.includes(firstWord))) return new ConsoleRefusal("second-request", "The text holds a second request line: run one request at a time.", token.line, token.start + 1);
		if (where === "before" && firstOnLine && token.line - 1 !== this.text.request.line && HEADER_LINE.test(lineText)) return new ConsoleRefusal("header-line", "A header line is not accepted: the connection supplies every header.", token.line, token.start + 1);
		return this.unexpected(token, where === "before" ? "the body, one JSON object starting with {" : "nothing after the body");
	}
};
const isPunctuation = (cursor, token, character) => token !== void 0 && token.kind === "punctuation" && cursor.textOf(token) === character;
function readString(cursor, token) {
	try {
		return JSON.parse(cursor.textOf(token));
	} catch {
		throw new ConsoleRefusal("malformed-json", `The string ${shown(cursor.textOf(token))} holds an escape or a character JSON does not allow.`, token.line, token.start + 1);
	}
}
function readValue(cursor, token) {
	if (token === void 0) throw cursor.unexpected(token, "a value");
	const text = cursor.textOf(token);
	if (token.kind === "punctuation" && text === "{") return readObject(cursor);
	if (token.kind === "punctuation" && text === "[") return readArray(cursor);
	if (token.kind === "string") return readString(cursor, token);
	if (token.kind === "number") return taggedNumber(text);
	if (token.kind === "keyword") return text === "null" ? null : text === "true";
	throw cursor.unexpected(token, "a value");
}
function readArray(cursor) {
	const values = [];
	let token = cursor.next();
	if (isPunctuation(cursor, token, "]")) return Object.freeze(values);
	for (;;) {
		values.push(readValue(cursor, token));
		const after = cursor.next();
		if (isPunctuation(cursor, after, "]")) return Object.freeze(values);
		if (!isPunctuation(cursor, after, ",")) throw cursor.unexpected(after, ", or ]");
		token = cursor.next();
		if (isPunctuation(cursor, token, "]")) throw trailingComma(after);
	}
}
function readObject(cursor) {
	const object = Object.create(null);
	let token = cursor.next();
	if (isPunctuation(cursor, token, "}")) return Object.freeze(object);
	for (;;) {
		if (token === void 0 || token.kind !== "key" && token.kind !== "string") throw cursor.unexpected(token, "a key in double quotes");
		const key = readString(cursor, token);
		if (key === "__proto__") throw new ConsoleRefusal("prototype-key", "The key __proto__ is not accepted.", token.line, token.start + 1, key);
		if (Object.hasOwn(object, key)) throw new ConsoleRefusal("duplicate-key", `The key ${JSON.stringify(key)} is given twice in one object.`, token.line, token.start + 1, key);
		const colon = cursor.next();
		if (!isPunctuation(cursor, colon, ":")) throw cursor.unexpected(colon, ":");
		object[key] = readValue(cursor, cursor.next());
		const after = cursor.next();
		if (isPunctuation(cursor, after, "}")) return Object.freeze(object);
		if (!isPunctuation(cursor, after, ",")) throw cursor.unexpected(after, ", or }");
		token = cursor.next();
		if (isPunctuation(cursor, token, "}")) throw trailingComma(after);
	}
}
function trailingComma(comma) {
	return new ConsoleRefusal("trailing-comma", "Remove the comma before the closing bracket: JSON allows no trailing comma.", comma.line, comma.start + 1);
}
/**
* The body of a text the lexer read: one JSON object after the request line's target, or null when there is none.
* Refuses a header line, a second request, a comment where the dialect takes none, and every JSON error by name.
*/
function readConsoleBody(spec, text) {
	const cursor = new BodyCursor(spec, text);
	const first = cursor.next();
	if (first === void 0) return null;
	if (!isPunctuation(cursor, first, "{")) throw cursor.stray(first, "before");
	const body = readObject(cursor);
	const rest = cursor.next();
	if (rest !== void 0) throw cursor.stray(rest, "after");
	return body;
}
function humanised(name) {
	const words = name.replace(/_/g, " ").trim();
	return `${/^[aeiou]/i.test(words) ? "an" : "a"} ${words}`;
}
function decoded(segment) {
	try {
		return decodeURIComponent(segment);
	} catch {
		return;
	}
}
/** The route a relative path names under a method, the one with the most literal segments where several match. */
function matchRoute(routes, method, relative) {
	const segments = relative.split("/");
	let best;
	for (const route of routes) {
		if (route.method !== method) continue;
		const template = route.template.split("/");
		if (template.length !== segments.length) continue;
		const values = {};
		let literals = 0;
		let matches = true;
		for (let index = 0; index < template.length && matches; index++) {
			const param = /^\{([A-Za-z0-9_]+)\}$/.exec(template[index]);
			if (param !== null) values[param[1]] = segments[index];
			else if (template[index] === segments[index]) literals++;
			else matches = false;
		}
		if (matches && (best === void 0 || literals > best.literals)) best = {
			route,
			values,
			literals
		};
	}
	return best === void 0 ? void 0 : {
		route: best.route,
		values: best.values
	};
}
function queryValueText(spec) {
	const words = (spec.words ?? absentReading("engines[].editor.language.consoleData.routes[].query[].words")).join(", ");
	if (spec.kind === "positive-int") return "a positive integer";
	if (spec.kind === "positive-int-or-words") return `a positive integer or one of ${words}`;
	if (spec.kind === "text") return "text";
	return `a comma-separated list of ${words}`;
}
function queryValueAccepted(spec, value) {
	const positive = POSITIVE_INT.test(value) && Number.isSafeInteger(Number(value));
	const words = spec.words ?? absentReading("engines[].editor.language.consoleData.routes[].query[].words");
	if (spec.kind === "positive-int") return positive;
	if (spec.kind === "positive-int-or-words") return positive || words.includes(value);
	if (spec.kind === "text") return value !== "";
	return value !== "" && value.split(",").every((word) => words.includes(word));
}
/**
* One console text read as one request against the route table, or a `ConsoleRefusal` naming the first rule it
* breaks. Nothing here sends anything; a provider composes this with its own phase 0 rules.
*/
function parseConsole(spec, routes, text) {
	const read = consoleTokens(spec, text);
	const { request } = read;
	const lineNumber = request.line + 1;
	const at = (code, sentence, column) => new ConsoleRefusal(code, sentence, lineNumber, column + 1);
	if (!spec.methods.includes(request.method)) throw at("unknown-method", `${shown(request.method)} is not a method this console takes: it takes ${spec.methods.join(" and ")}.`, request.methodColumn);
	const target = request.target;
	const targetAt = request.targetColumn;
	if (target === "") throw at("unknown-route", `${request.method} needs a route after it.`, targetAt);
	if (target.includes("://") || target.startsWith("//")) throw at("absolute-url", "A request names a route only, never a scheme or a host: the connection supplies both.", targetAt);
	const hash = target.indexOf("#");
	if (hash !== -1) throw at("fragment", "A route takes no # fragment.", targetAt + hash);
	const question = target.indexOf("?");
	const path = question === -1 ? target : target.slice(0, question);
	const queryText = question === -1 ? void 0 : target.slice(question + 1);
	let relative;
	if (path.startsWith(spec.pathPrefix)) relative = path.slice(spec.pathPrefix.length);
	else if (spec.shortForm && !path.startsWith("/")) relative = path;
	if (relative === void 0) throw at("unknown-route", `${request.method} ${shown(path)} is not a route this console runs.`, targetAt);
	const template = /\{([^}]*)\}?/.exec(relative);
	if (template !== null) {
		const name = template[1];
		throw at("path-template", `Replace {${name}} with ${humanised(name || "value")}.`, targetAt);
	}
	if (relative.includes("}")) throw at("path-template", "The route holds a } with no { before it: write the value alone.", targetAt);
	const matched = matchRoute(routes, request.method, relative);
	if (matched === void 0) throw at("unknown-route", `${request.method} ${shown(path)} is not a route this console runs.`, targetAt);
	const { route } = matched;
	const params = {};
	for (const [name, raw] of Object.entries(matched.values)) {
		const value = decoded(raw);
		if (value === void 0) throw at("path-param", `The path segment ${shown(raw)} is not valid percent-encoding.`, targetAt);
		if (value === "") throw at("path-param", `The path parameter ${name} is empty.`, targetAt);
		if (route.params[name] === "point-id" && !UUID.test(value) && !(/^(?:0|[1-9][0-9]*)$/.test(value) && BigInt(value) <= BigInt(UINT64_MAX))) throw at("path-param", `The point id ${shown(value)} is neither an unsigned 64-bit integer nor a UUID.`, targetAt);
		params[name] = value;
	}
	const query = {};
	if (queryText !== void 0) {
		const queryAt = targetAt + question + 1;
		if (Object.keys(route.query).length === 0) throw at("query-key", `${route.method} ${route.template} takes no query string.`, queryAt);
		for (const pair of queryText.split("&")) {
			const equals = pair.indexOf("=");
			const key = decoded(equals === -1 ? pair : pair.slice(0, equals));
			const value = equals === -1 ? void 0 : decoded(pair.slice(equals + 1));
			if (key === "") throw at("query-key", "The query string holds an empty key: write key=value pairs joined by &.", queryAt);
			if (key === void 0 || !Object.hasOwn(route.query, key)) throw at("query-key", `${route.method} ${route.template} takes no query key ${shown(key ?? pair)}.`, queryAt);
			if (Object.hasOwn(query, key)) throw at("query-key", `The query key ${key} is given twice.`, queryAt);
			const keySpec = route.query[key];
			if (value === void 0 || !queryValueAccepted(keySpec, value)) throw at("query-value", `The query key ${key} takes ${queryValueText(keySpec)}, not ${shown(value ?? "nothing")}.`, queryAt);
			query[key] = value;
		}
	}
	const body = readConsoleBody(spec, read);
	if (body !== null && route.body === "none") throw at("body-not-allowed", `${route.method} ${route.template} takes no body.`, request.bodyColumn);
	if (body === null && route.body === "required") throw at("body-required", `${route.method} ${route.template} needs a JSON body.`, request.bodyColumn);
	return {
		route,
		params: Object.freeze(params),
		query: Object.freeze(query),
		body: body ?? Object.freeze(Object.create(null))
	};
}
/**
* One console text read as `parseConsole` reads it, its refusal answered as a value instead of thrown: the refusal
* is the same `ConsoleRefusal` `parseConsole` throws, so a provider can still raise it. Anything else thrown, which is
* no refusal of the grammar's, passes as itself.
*/
function readConsoleRequest(spec, routes, text) {
	try {
		return {
			ok: true,
			request: parseConsole(spec, routes, text)
		};
	} catch (error) {
		if (error instanceof ConsoleRefusal) return {
			ok: false,
			refusal: error
		};
		throw error;
	}
}

// src/console/route-pattern.ts
/** Whether a pattern matches a path's segments. */
function routePatternMatches(pattern, segments) {
	const parts = pattern.split("/");
	const open = parts[parts.length - 1] === "**";
	const fixed = open ? parts.slice(0, -1) : parts;
	if (open ? segments.length <= fixed.length : segments.length !== fixed.length) return false;
	return fixed.every((part, index) => part === "*" || part === segments[index]);
}
/**
* The sentence for a request line the console does not run: what the route is, where a row names it, and what the
* console runs. `relative` is the path after the prefix, without its query string.
*/
function refusedRouteSentenceFor(table, method, relative) {
	const segments = relative.split("/");
	const found = table.rows.find((row) => (row.methods === void 0 || row.methods.includes(method)) && row.patterns.some((pattern) => routePatternMatches(pattern, segments)));
	const line = `${method} ${table.pathPrefix}${relative}`;
	if (found !== void 0) return `${line} is ${found.what}, which this console does not run. ${table.runs}`;
	if (!table.methods.includes(method)) return `${line} is not a request this console runs: it sends ${table.methods.join(" and ")} only. ${table.runs}`;
	return `${line} is not a route this console runs. ${table.runs}`;
}

// src/console/tagged-readers.ts
/**
* The readers of a console request's tagged JSON body: each takes the value at one place in the request and answers
* it as the type that place takes, or refuses with a sentence that names the place and the kind it found.
*
* The sentences are the same for every console that reads a tagged body. How a refusal is raised is the language's:
* `taggedReaders` takes the language's own refusal function, which receives the sentence and the place, so the
* refusal carries the language's error class and phase.
*/
const SHOWN = 80;
/** A text as a refusal quotes it, cut after 80 characters. */
function shownText(text) {
	return JSON.stringify(text.length > SHOWN ? `${text.slice(0, SHOWN)}...` : text);
}
/** The JSON kind of a value, as a refusal names it, never the value itself. */
function kindOf(value) {
	if (value === void 0) return "nothing";
	if (value === null) return "null";
	if (Array.isArray(value)) return "a list";
	if (isTaggedInt(value) || isTaggedFloat(value)) return "a number";
	if (typeof value === "object") return "an object";
	return typeof value === "boolean" ? "a boolean" : `a ${typeof value}`;
}
const isTaggedObject = (value) => typeof value === "object" && value !== null && !Array.isArray(value) && !isTaggedInt(value) && !isTaggedFloat(value);
/** Whether the object holds the key with a value: a key written as null is a key left out. */
const hasValue = (object, key) => Object.hasOwn(object, key) && object[key] !== null;
/** The readers over one language's refusal function, which never returns. */
function taggedReaders(refuse) {
	return {
		objectAt(value, where) {
			if (!isTaggedObject(value)) return refuse(`${where} must be an object, found ${kindOf(value)}.`, where);
			return value;
		},
		listAt(value, where) {
			if (!Array.isArray(value)) return refuse(`${where} must be a list, found ${kindOf(value)}.`, where);
			return value;
		},
		stringAt(value, where) {
			if (typeof value !== "string") return refuse(`${where} must be a string, found ${kindOf(value)}.`, where);
			return value;
		},
		booleanAt(value, where) {
			if (typeof value !== "boolean") return refuse(`${where} must be true or false, found ${kindOf(value)}.`, where);
			return value;
		},
		/** A whole number written as an integer literal, from `min` to `max`. */
		integerAt(value, where, min, max) {
			if (value === void 0 || !isTaggedInt(value)) return refuse(`${where} must be an integer, found ${kindOf(value)}.`, where);
			if (!checkIntRange(value, "safe") || Number(value.digits) < min || Number(value.digits) > max) return refuse(`${where} is ${value.digits}; it takes an integer from ${min} to ${max}.`, where);
			return Number(value.digits);
		},
		numberAt(value, where) {
			if (value !== void 0 && isTaggedFloat(value)) return Number(value.text);
			if (value !== void 0 && isTaggedInt(value)) return Number(value.digits);
			return refuse(`${where} must be a number, found ${kindOf(value)}.`, where);
		},
		wordAt(value, where, words) {
			if (typeof value !== "string" || !words.includes(value)) return refuse(`${where} takes one of ${words.join(", ")}, not ${typeof value === "string" ? shownText(value) : kindOf(value)}.`, where);
			return value;
		}
	};
}

export { ConsoleRefusal, INITIAL_CONSOLE_STATE, RequestRefusal, consoleLineStatesEqual, consoleTokens, hasValue, isTaggedObject, kindOf, parseConsole, readConsoleBody, readConsoleRequest, refusedRouteSentenceFor, routePatternMatches, shownText, taggedReaders, tokenizeLine };