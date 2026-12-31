import { absentReading } from "./manifest/absent-readings.js";

// src/tokenizer/pattern.ts
/**
* The pattern subset of a declared tokenizer's rule: its parser, its empty-match check and its bounds.
*
* A pattern is written in JavaScript's pattern syntax, read without the unicode flag over UTF-16 code units, cut to
* the constructs a matcher that never backtracks runs exactly as RegExp does (matcher.ts):
* - a literal is a printable ASCII character, U+0020 to U+007E, other than one of `^ $ \ . * + ? ( ) [ ] { } |`;
* - `.`; the escapes `\d \D \w \W \s \S \t`; an escaped ASCII punctuation character; `\xHH` up to `\x7F`;
* - a class `[...]` or `[^...]` of literals, ranges and the same escapes, never empty and never a range whose end is
*   a class escape or whose start is after its end;
* - a group `( )` or `(?: )`, both read as grouping only, nested at most 8 deep, and alternation `|`;
* - the greedy quantifiers `?`, `*`, `+`, `{m}`, `{m,}` and `{m,n}`, each count at most 64, over a sub-pattern that
*   cannot match the empty string;
* - the assertions `\b` and `\B`; `^` only as the first character, which marks the rule as tried only at the start of a
*   line, as Monarch reads a leading `^`; and `$` only as the last, the end of the line.
* Everything else is refused, each construct by its reason: lookahead and lookbehind, backreferences and named groups,
* lazy quantifiers, group modifiers, the escapes `\p \u \c \0 \n \r \f \v` and every other letter or digit escape, a
* character outside printable ASCII, an unescaped `]`, `{` or `}` outside its construct, a pattern that can match the
* empty string (Monarch's "no progress"), and a pattern whose program exceeds `TOKENIZER_PROGRAM_LIMIT` instructions.
* The source is 1 to `TOKENIZER_PATTERN_MAX_LENGTH` characters, read once from left to right.
*/
/** The longest pattern source, in UTF-16 code units. */
const TOKENIZER_PATTERN_MAX_LENGTH = 160;
/** The most instructions one pattern's program may hold, its final match included. */
const TOKENIZER_PROGRAM_LIMIT = 1024;
/** The deepest group nesting a pattern may write. */
const GROUP_DEPTH_LIMIT = 8;
/** The largest count of a counted repetition. */
const COUNT_LIMIT = 64;
/** A refusal thrown inside the parser and caught at its entry, so each check is one statement. */
var PatternRefusal = class {
	reason;
	constructor(reason) {
		this.reason = reason;
	}
};
function refuse(reason) {
	throw new PatternRefusal(reason);
}
/** Whether `code` is ASCII punctuation, the characters an identity escape may name. */
function isPunctuation(code) {
	return code >= 33 && code <= 47 || code >= 58 && code <= 64 || code >= 91 && code <= 96 || code >= 123 && code <= 126;
}
function isDigit(code) {
	return code >= 48 && code <= 57;
}
function asciiSet(member, nonAscii) {
	return {
		ascii: Array.from({ length: 128 }, (_, code) => member(code)),
		nonAscii,
		negated: false
	};
}
function singleSet(code) {
	return asciiSet((candidate) => candidate === code, "none");
}
/** The ASCII white space `\s` reads: tab, line feed, vertical tab, form feed, carriage return and space. */
function isAsciiSpace(code) {
	return code >= 9 && code <= 13 || code === 32;
}
function isWordCode$1(code) {
	return isDigit(code) || code >= 65 && code <= 90 || code >= 97 && code <= 122 || code === 95;
}
/** The set a class escape letter names, or null for a letter that names none. */
function classEscapeSet(letter) {
	switch (letter) {
		case "d": return asciiSet(isDigit, "none");
		case "D": return asciiSet((code) => !isDigit(code), "all");
		case "w": return asciiSet(isWordCode$1, "none");
		case "W": return asciiSet((code) => !isWordCode$1(code), "all");
		case "s": return asciiSet(isAsciiSpace, "space");
		case "S": return asciiSet((code) => !isAsciiSpace(code), "not-space");
		default: return null;
	}
}
/** The union of two parts outside ASCII; a class holds no `.`, so not-line-terminator never meets another. */
function unionPart(left, right) {
	if (left === right || right === "none") return left;
	if (left === "none") return right;
	return "all";
}
/** The parser's cursor over one source. */
var Reader = class {
	source;
	at = 0;
	depth = 0;
	constructor(source) {
		this.source = source;
	}
	peek(offset = 0) {
		return this.source[this.at + offset];
	}
	done() {
		return this.at >= this.source.length;
	}
};
/** `\xHH` after its `x`, the cursor on the first digit: the code, at most 0x7F. */
function readHex(reader) {
	const digits = reader.source.slice(reader.at, reader.at + 2);
	if (!/^[0-9A-Fa-f]{2}$/.test(digits)) refuse("escape");
	const code = Number.parseInt(digits, 16);
	if (code > 127) refuse("escape");
	reader.at += 2;
	return code;
}
/** An escape after its backslash, outside a class: a set, an assertion, or a literal. */
function readEscape(reader) {
	const letter = reader.peek();
	if (letter === void 0) refuse("escape");
	reader.at++;
	const set = classEscapeSet(letter);
	if (set !== null) return {
		kind: "set",
		set
	};
	if (letter === "b") return {
		kind: "assert",
		assertion: "word-boundary"
	};
	if (letter === "B") return {
		kind: "assert",
		assertion: "not-word-boundary"
	};
	if (letter === "t") return {
		kind: "set",
		set: singleSet(9)
	};
	if (letter === "x") return {
		kind: "set",
		set: singleSet(readHex(reader))
	};
	if (letter >= "1" && letter <= "9") refuse("backreference");
	if (letter === "k") refuse("backreference");
	if (isPunctuation(letter.charCodeAt(0))) return {
		kind: "set",
		set: singleSet(letter.charCodeAt(0))
	};
	return refuse("escape");
}
/** One class atom: a code, or a class escape's set. */
function readClassAtom(reader) {
	const character = reader.peek();
	reader.at++;
	if (character !== "\\") return character.charCodeAt(0);
	const letter = reader.peek();
	if (letter === void 0) refuse("unbalanced");
	reader.at++;
	const set = classEscapeSet(letter);
	if (set !== null) return set;
	if (letter === "t") return 9;
	if (letter === "x") return readHex(reader);
	if (isPunctuation(letter.charCodeAt(0))) return letter.charCodeAt(0);
	return refuse("escape");
}
/** A class after its `[`: its members, folded into one set, negated where it opens with `^`. */
function readClass(reader) {
	const negated = reader.peek() === "^";
	if (negated) reader.at++;
	if (reader.peek() === "]") refuse("empty-class");
	const ascii = Array.from({ length: 128 }, () => false);
	let nonAscii = "none";
	const add = (item) => {
		if (typeof item === "number") ascii[item] = true;
		else {
			item.ascii.forEach((member, code) => {
				if (member) ascii[code] = true;
			});
			nonAscii = unionPart(nonAscii, item.nonAscii);
		}
	};
	for (;;) {
		if (reader.done()) refuse("unbalanced");
		if (reader.peek() === "]") {
			reader.at++;
			break;
		}
		const first = readClassAtom(reader);
		if (reader.peek() === "-" && reader.peek(1) !== void 0 && reader.peek(1) !== "]") {
			reader.at++;
			const last = readClassAtom(reader);
			if (typeof first !== "number" || typeof last !== "number" || first > last) refuse("class-range");
			for (let code = first; code <= last; code++) ascii[code] = true;
		} else add(first);
	}
	return {
		ascii,
		nonAscii,
		negated
	};
}
/** Whether `node` can match the empty string; an assertion matches it wherever it holds. */
function matchesEmpty(node) {
	switch (node.kind) {
		case "set": return false;
		case "assert": return true;
		case "sequence": return node.items.every(matchesEmpty);
		case "alternation": return node.options.some(matchesEmpty);
		case "repeat": return node.min === 0 || matchesEmpty(node.body);
	}
}
/** A quantifier after an atom, or null where none follows. */
function readQuantifier(reader) {
	const character = reader.peek();
	let bounds = null;
	if (character === "?") bounds = {
		min: 0,
		max: 1
	};
	else if (character === "*") bounds = {
		min: 0,
		max: null
	};
	else if (character === "+") bounds = {
		min: 1,
		max: null
	};
	if (bounds !== null) reader.at++;
	else if (character === "{") {
		const counted = /^\{(\d{1,3})(,(\d{1,3})?)?\}/.exec(reader.source.slice(reader.at));
		if (counted === null) refuse("brace");
		const min = Number(counted[1]);
		const max = counted[2] === void 0 ? min : counted[3] === void 0 ? null : Number(counted[3]);
		if (min > COUNT_LIMIT || max !== null && (max > COUNT_LIMIT || max < min)) refuse("count");
		reader.at += counted[0].length;
		bounds = {
			min,
			max
		};
	} else return null;
	if (reader.peek() === "?") refuse("lazy-quantifier");
	return bounds;
}
/** A group after its `(`: its kind read and refused where it is not `(` or `(?:`. */
function readGroupOpening(reader) {
	if (reader.peek() !== "?") return;
	const kind = reader.peek(1);
	if (kind === ":") {
		reader.at += 2;
		return;
	}
	if (kind === "=" || kind === "!") refuse("lookaround");
	if (kind === "<") refuse(reader.peek(2) === "=" || reader.peek(2) === "!" ? "lookaround" : "named-group");
	refuse("group-modifier");
}
/** One atom with its quantifier, or null at the end of a sequence. */
function readTerm(reader) {
	const character = reader.peek();
	if (character === void 0 || character === "|" || character === ")") return null;
	let atom;
	reader.at++;
	switch (character) {
		case "(":
			readGroupOpening(reader);
			reader.depth++;
			if (reader.depth > GROUP_DEPTH_LIMIT) refuse("depth");
			atom = readAlternation(reader);
			if (reader.peek() !== ")") refuse("unbalanced");
			reader.at++;
			reader.depth--;
			break;
		case "[":
			atom = {
				kind: "set",
				set: readClass(reader)
			};
			break;
		case ".":
			atom = {
				kind: "set",
				set: asciiSet((code) => code !== 10 && code !== 13, "not-line-terminator")
			};
			break;
		case "\\":
			atom = readEscape(reader);
			break;
		case "$":
			if (reader.at !== reader.source.length) refuse("anchor");
			return {
				kind: "assert",
				assertion: "line-end"
			};
		case "^": return refuse("anchor");
		case "]": return refuse("bracket");
		case "{":
		case "}": return refuse("brace");
		case "*":
		case "+":
		case "?": return refuse("quantifier");
		default: atom = {
			kind: "set",
			set: singleSet(character.charCodeAt(0))
		};
	}
	const bounds = readQuantifier(reader);
	if (bounds === null) return atom;
	if (atom.kind === "assert") refuse("quantifier");
	if (matchesEmpty(atom)) refuse("repeated-empty");
	return {
		kind: "repeat",
		body: atom,
		...bounds
	};
}
function readSequence(reader) {
	const items = [];
	for (let term = readTerm(reader); term !== null; term = readTerm(reader)) items.push(term);
	return items.length === 1 ? items[0] : {
		kind: "sequence",
		items
	};
}
function readAlternation(reader) {
	const options = [readSequence(reader)];
	while (reader.peek() === "|") {
		reader.at++;
		options.push(readSequence(reader));
	}
	return options.length === 1 ? options[0] : {
		kind: "alternation",
		options
	};
}
/**
* The instructions `node` compiles to (matcher.ts): one per set and assertion, a split and a jump between options, the
* body `min` times and then, for an open count, a split, the body and a jump, or for each optional copy a split and
* the body. Capped once past the limit, so a nested count is never multiplied out.
*/
function programSize(node) {
	const cap = (size) => Math.min(size, 1025);
	switch (node.kind) {
		case "set":
		case "assert": return 1;
		case "sequence": return cap(node.items.reduce((total, item) => total + programSize(item), 0));
		case "alternation": return cap(node.options.reduce((total, option) => total + programSize(option), 2 * (node.options.length - 1)));
		case "repeat": {
			const body = programSize(node.body);
			const optional = node.max === null ? body + 2 : (node.max - node.min) * (body + 1);
			return cap(node.min * body + optional);
		}
	}
}
/** The pattern `source` parsed, or the reason it is outside the subset. */
function parseTokenizerPattern(source) {
	if (source.length === 0 || source.length > TOKENIZER_PATTERN_MAX_LENGTH) return {
		ok: false,
		reason: "length"
	};
	for (let index = 0; index < source.length; index++) {
		const code = source.charCodeAt(index);
		if (code < 32 || code > 126) return {
			ok: false,
			reason: "character"
		};
	}
	const atLineStart = source.startsWith("^");
	const reader = new Reader(source);
	if (atLineStart) reader.at = 1;
	try {
		const node = readAlternation(reader);
		if (!reader.done()) refuse("unbalanced");
		if (matchesEmpty(node)) refuse("empty-match");
		if (programSize(node) + 1 > TOKENIZER_PROGRAM_LIMIT) refuse("too-large");
		return {
			ok: true,
			pattern: {
				atLineStart,
				node
			}
		};
	} catch (error) {
		if (error instanceof PatternRefusal) return {
			ok: false,
			reason: error.reason
		};
		throw error;
	}
}

// src/tokenizer/matcher.ts
/** The answer of an attempt that matched nothing. */
const NO_MATCH = -1;
/** The answer of an attempt stopped because the scratch's step count passed its limit. */
const EXHAUSTED = -2;
const CHARACTER = 0;
const SPLIT = 1;
const JUMP = 2;
const WORD_BOUNDARY = 3;
const NOT_WORD_BOUNDARY = 4;
const LINE_END = 5;
const MATCH = 6;
function createMatchScratch(longestProgram, limit) {
	return {
		marks: new Float64Array(longestProgram),
		current: new Int32Array(longestProgram),
		next: new Int32Array(longestProgram),
		stack: new Int32Array(2 * longestProgram + 1),
		generation: 0,
		steps: 0,
		limit
	};
}
function isAsciiLetter(code) {
	return code >= 65 && code <= 90 || code >= 97 && code <= 122;
}
/** The part outside ASCII of a negated class. A class holds no `.`, so its part is never not-line-terminator. */
function negatedPart(part) {
	switch (part) {
		case "none": return "all";
		case "all": return "none";
		case "space": return "not-space";
		case "not-space": return "space";
		case "not-line-terminator": throw new Error("A class holds no `.`, so no class has the part not-line-terminator to negate.");
	}
}
function compileSet(set, ignoreCase) {
	const ascii = /* @__PURE__ */ new Uint8Array(128);
	for (let code = 0; code < 128; code++) {
		const member = set.ascii[code] === true || ignoreCase && isAsciiLetter(code) && set.ascii[code ^ 32] === true;
		ascii[code] = member !== set.negated ? 1 : 0;
	}
	return {
		ascii,
		nonAscii: set.negated ? negatedPart(set.nonAscii) : set.nonAscii
	};
}
/** Whether `code`, at or above U+0080, is white space as `\s` reads it. */
function isNonAsciiSpace(code) {
	return code === 160 || code === 5760 || code >= 8192 && code <= 8202 || code === 8232 || code === 8233 || code === 8239 || code === 8287 || code === 12288 || code === 65279;
}
function setHas(set, code) {
	if (code < 128) return set.ascii[code] === 1;
	switch (set.nonAscii) {
		case "none": return false;
		case "all": return true;
		case "space": return isNonAsciiSpace(code);
		case "not-space": return !isNonAsciiSpace(code);
		case "not-line-terminator": return code !== 8232 && code !== 8233;
	}
}
/** `pattern` compiled for `ignoreCase`. */
function compilePattern(pattern, ignoreCase) {
	const operations = [];
	const first = [];
	const second = [];
	const sets = [];
	const push = (operation, target = 0, other = 0) => {
		operations.push(operation);
		first.push(target);
		second.push(other);
		return operations.length - 1;
	};
	const emit = (node) => {
		switch (node.kind) {
			case "set":
				sets.push(compileSet(node.set, ignoreCase));
				push(CHARACTER, sets.length - 1);
				return;
			case "assert":
				push(node.assertion === "word-boundary" ? WORD_BOUNDARY : node.assertion === "not-word-boundary" ? NOT_WORD_BOUNDARY : LINE_END);
				return;
			case "sequence":
				for (const item of node.items) emit(item);
				return;
			case "alternation": {
				const jumps = [];
				node.options.forEach((option, index) => {
					if (index === node.options.length - 1) {
						emit(option);
						return;
					}
					const split = push(SPLIT, operations.length + 1);
					emit(option);
					jumps.push(push(JUMP));
					second[split] = operations.length;
				});
				for (const jump of jumps) first[jump] = operations.length;
				return;
			}
			case "repeat": {
				for (let copy = 0; copy < node.min; copy++) emit(node.body);
				if (node.max === null) {
					const loop = push(SPLIT, operations.length + 1);
					emit(node.body);
					push(JUMP, loop);
					second[loop] = operations.length;
					return;
				}
				const splits = [];
				for (let copy = node.min; copy < node.max; copy++) {
					splits.push(push(SPLIT, operations.length + 1));
					emit(node.body);
				}
				for (const split of splits) second[split] = operations.length;
				return;
			}
		}
	};
	emit(pattern.node);
	push(MATCH);
	if (operations.length !== programSize(pattern.node) + 1) throw new Error("The pattern's program does not have the size programSize states for it.");
	return {
		length: operations.length,
		atLineStart: pattern.atLineStart,
		operations: Uint8Array.from(operations),
		first: Int32Array.from(first),
		second: Int32Array.from(second),
		sets
	};
}
function isWordCode(code) {
	return code >= 48 && code <= 57 || code >= 65 && code <= 90 || code >= 97 && code <= 122 || code === 95;
}
/**
* The threads `from` reaches at `at` without reading a character, appended to `list` after its `count` threads in
* priority order, each program counter once per generation; answers the new count. An assertion is read here: `\b`
* sees no character before `start`, as an attempt on the rest of a line sees none.
*/
function addThreads(program, scratch, list, count, from, text, start, at, generation) {
	const { operations, first, second } = program;
	const { marks, stack } = scratch;
	let top = 0;
	let added = count;
	stack[top++] = from;
	while (top > 0) {
		const pc = stack[--top];
		if (marks[pc] === generation) continue;
		marks[pc] = generation;
		scratch.steps++;
		switch (operations[pc]) {
			case JUMP:
				stack[top++] = first[pc];
				break;
			case SPLIT:
				stack[top++] = second[pc];
				stack[top++] = first[pc];
				break;
			case WORD_BOUNDARY:
			case NOT_WORD_BOUNDARY:
				if ((at > start && isWordCode(text.charCodeAt(at - 1))) !== (at < text.length && isWordCode(text.charCodeAt(at))) === (operations[pc] === WORD_BOUNDARY)) stack[top++] = pc + 1;
				break;
			case LINE_END:
				if (at === text.length) stack[top++] = pc + 1;
				break;
			default: list[added++] = pc;
		}
	}
	return added;
}
/**
* The length of the prefix of `text` from `start` that `program` takes, as RegExp's `^(?:pattern)` takes it from the
* same rest of the text, or `NO_MATCH`; or `EXHAUSTED` once the scratch's steps pass its limit, checked before the
* opening closure and before each character is read. Between two checks an attempt counts at most twice the program's
* length: the opening closure visits each instruction once, and one character moves each live thread once and visits
* each instruction once more.
*/
function matchPrefix(program, text, start, scratch) {
	const { operations, first, sets } = program;
	if (scratch.steps > scratch.limit) return -2;
	let current = scratch.current;
	let next = scratch.next;
	let count = addThreads(program, scratch, current, 0, 0, text, start, start, ++scratch.generation);
	let matched = -1;
	for (let at = start; count > 0; at++) {
		if (scratch.steps > scratch.limit) return -2;
		const code = at < text.length ? text.charCodeAt(at) : -1;
		const generation = ++scratch.generation;
		let nextCount = 0;
		for (let index = 0; index < count; index++) {
			scratch.steps++;
			const pc = current[index];
			if (operations[pc] === MATCH) {
				matched = at - start;
				break;
			}
			if (code !== -1 && setHas(sets[first[pc]], code)) nextCount = addThreads(program, scratch, next, nextCount, pc + 1, text, start, at + 1, generation);
		}
		if (code === -1) break;
		[current, next] = [next, current];
		count = nextCount;
	}
	return matched;
}

// src/tokenizer/tokenize.ts
/**
* A declared tokenizer (the manifest's `editor.language.tokenizerData`): its refusals, its compiler and its line
* tokenizer.
*
* A line is read as Monaco's Monarch loop reads it. At each position the current state's rules are tried in order
* against the rest of the line, so `\b` at the position sees no character before it and a rule whose pattern opens
* with `^` is tried only at position 0; the first rule that matches wins, and its match is at least one character
* long, since the subset refuses a pattern that can match the empty string. Where no rule matches, one UTF-16 code unit
* is drawn `plain`. Then the rule's push, pop or switch applies, and at the end of the line the state's `lineEnd`.
* A rule with words draws its match with the token of the first of its lists that holds the matched text, compared
* lower-cased under ignoreCase as Monarch compares it, and with its own token where none does.
*
* States are a stack of at most two, by construction: a main state, and above it a nested state some main state's rule
* pushed. A main state's rule may push a nested state or switch to a main state, a nested state's rule may pop, and
* only a main state names a `lineEnd`, itself a main state; `tokenizerRefusals` refuses every other shape, so the line
* tokenizer has no path for an overflow, an underflow or an undeclared state.
*
* The step budget: a line of n characters may cost `TOKENIZER_STEPS_PER_CHARACTER * (n + 1)` matcher steps over all
* its attempts (matcher.ts counts one step per thread visited or moved). The matcher checks the count at the start of
* each attempt and before each character it reads, and counts at most twice its program's length between two checks,
* so a line's steps stay within its budget plus twice the longest program of the tokenizer. Past
* the budget the rest of the line is one `plain` token, the state is the one reached, the line end applied, and the answer says
* `exhausted: true`. That is a stated bound of a drawing function, as Monaco's own `maxTokenizationLineLength` is: an
* honest grammar stays far below it (tests/tokenizer/backtracking-child.test.ts records the margin), and a package's
* own tests can assert that its corpus never exhausts a line.
*/
/** The steps a line may cost per character, its budget being this times one more than its length. */
const TOKENIZER_STEPS_PER_CHARACTER = 512;
/** A declared tokenizer the entry refuses to compile, with every refusal. */
var TokenizerDataError = class extends Error {
	refusals;
	constructor(refusals) {
		super(`The declared tokenizer is refused: ${refusals.map((refusal) => `${refusal.rule} at ${refusal.pointer}`).join(", ")}.`);
		this.name = "TokenizerDataError";
		this.refusals = refusals;
	}
};
/** The state a text starts in: the first state, with nothing above it. */
const INITIAL_TOKENIZER_STATE = Object.freeze({
	main: 0,
	nested: null
});
function tokenizerStatesEqual(left, right) {
	return left.main === right.main && left.nested === right.nested;
}
const PATTERN_RULE = Object.freeze({
	"empty-match": "tokenizer-pattern-matches-empty",
	"too-large": "tokenizer-pattern-too-large",
	length: "tokenizer-pattern-outside-subset",
	character: "tokenizer-pattern-outside-subset",
	anchor: "tokenizer-pattern-outside-subset",
	lookaround: "tokenizer-pattern-outside-subset",
	backreference: "tokenizer-pattern-outside-subset",
	"named-group": "tokenizer-pattern-outside-subset",
	"group-modifier": "tokenizer-pattern-outside-subset",
	"lazy-quantifier": "tokenizer-pattern-outside-subset",
	escape: "tokenizer-pattern-outside-subset",
	bracket: "tokenizer-pattern-outside-subset",
	brace: "tokenizer-pattern-outside-subset",
	"empty-class": "tokenizer-pattern-outside-subset",
	"class-range": "tokenizer-pattern-outside-subset",
	quantifier: "tokenizer-pattern-outside-subset",
	count: "tokenizer-pattern-outside-subset",
	depth: "tokenizer-pattern-outside-subset",
	unbalanced: "tokenizer-pattern-outside-subset",
	"repeated-empty": "tokenizer-pattern-outside-subset"
});
/**
* `data` composed once: each member it leaves out read at its absent reading (`absentReading`), every member it states
* kept as stated. Every reader of a declared tokenizer, the refusals and the compiler here and Studio's registration of
* the language, reads this form, so no reader reads an authored member it may leave out.
*/
function composeTokenizerData(data) {
	return {
		ignoreCase: data.ignoreCase,
		wordLists: data.wordLists ?? absentReading("engines[].editor.language.tokenizerData.wordLists"),
		states: data.states.map((state) => ({
			...state,
			rules: state.rules.map((rule) => ({
				...rule,
				words: rule.words ?? absentReading("engines[].editor.language.tokenizerData.states[].rules[].words")
			}))
		})),
		lineComment: data.lineComment ?? absentReading("engines[].editor.language.tokenizerData.lineComment"),
		autoClosingPairs: data.autoClosingPairs ?? absentReading("engines[].editor.language.tokenizerData.autoClosingPairs")
	};
}
/** The transitions a rule states, by member name, in the order push, pop, switchTo. */
function statedTransitions(rule) {
	return [
		"push",
		"pop",
		"switchTo"
	].filter((member) => rule[member] !== void 0);
}
/**
* Every refusal of `data`, its pointers relative to the tokenizer: each pattern outside the subset; a state or a word
* list named twice; a push, a switch, a line end or a word case naming no declared state or list; a rule stating more
* than one of push, pop and switchTo; a shape the stack of two refuses (a first state some rule pushes, a pop from a
* main state, a push or a switch from a nested state, a switch to a nested state, a line end on a nested state or
* naming one); and a word in two places, compared lower-cased under ignoreCase. The bounds on counts and lengths are
* the manifest schema's, which a caller validates the tokenizer against first.
*/
function tokenizerRefusals(data) {
	return composedRefusals(composeTokenizerData(data));
}
/** `tokenizerRefusals` of a tokenizer already composed. */
function composedRefusals(data) {
	const refusals = [];
	const refuse = (rule, pointer) => {
		refusals.push({
			rule,
			pointer
		});
	};
	const lists = /* @__PURE__ */ new Set();
	const words = /* @__PURE__ */ new Set();
	data.wordLists.forEach((list, index) => {
		if (lists.has(list.name)) refuse("tokenizer-word-list-duplicate", `/wordLists/${index}/name`);
		lists.add(list.name);
		list.words.forEach((word, wordIndex) => {
			const key = data.ignoreCase ? word.toLowerCase() : word;
			if (words.has(key)) refuse("tokenizer-word-twice", `/wordLists/${index}/words/${wordIndex}`);
			words.add(key);
		});
	});
	const states = /* @__PURE__ */ new Set();
	const pushed = /* @__PURE__ */ new Set();
	data.states.forEach((state, index) => {
		if (states.has(state.name)) refuse("tokenizer-state-duplicate", `/states/${index}/name`);
		states.add(state.name);
		for (const rule of state.rules) if (rule.push !== void 0) pushed.add(rule.push);
	});
	if (pushed.has(data.states[0].name)) refuse("tokenizer-state-shape", "/states/0/name");
	data.states.forEach((state, index) => {
		const at = `/states/${index}`;
		const nested = pushed.has(state.name);
		if (state.lineEnd !== void 0) {
			if (!states.has(state.lineEnd)) refuse("tokenizer-state-undeclared", `${at}/lineEnd`);
			else if (nested || pushed.has(state.lineEnd)) refuse("tokenizer-state-shape", `${at}/lineEnd`);
		}
		state.rules.forEach((rule, ruleIndex) => {
			const pointer = `${at}/rules/${ruleIndex}`;
			const parsed = parseTokenizerPattern(rule.pattern);
			if (!parsed.ok) refusals.push({
				rule: PATTERN_RULE[parsed.reason],
				pointer: `${pointer}/pattern`,
				reason: parsed.reason
			});
			rule.words.forEach((wordCase, caseIndex) => {
				if (!lists.has(wordCase.list)) refuse("tokenizer-word-list-undeclared", `${pointer}/words/${caseIndex}/list`);
			});
			const transitions = statedTransitions(rule);
			if (transitions.length > 1) {
				refuse("tokenizer-transition-twice", pointer);
				return;
			}
			const [transition] = transitions;
			if (transition === void 0) return;
			const target = transition === "pop" ? void 0 : rule[transition];
			if (target !== void 0 && !states.has(target)) {
				refuse("tokenizer-state-undeclared", `${pointer}/${transition}`);
				return;
			}
			if (transition === "pop" ? !nested : nested || transition === "switchTo" && pushed.has(target)) refuse("tokenizer-state-shape", `${pointer}/${transition}`);
		});
	});
	return refusals;
}
/**
* `authored`, a tokenizer as a manifest states it, composed once (`composeTokenizerData`) and compiled for
* `tokenizeEditorLine`.
*
* @throws {TokenizerDataError} Where `tokenizerRefusals` refuses anything of `authored`, naming every refusal.
*/
function compileTokenizer(authored) {
	const data = composeTokenizerData(authored);
	const refusals = composedRefusals(data);
	if (refusals.length > 0) throw new TokenizerDataError(refusals);
	const stateIndex = new Map(data.states.map((state, index) => [state.name, index]));
	const pushed = new Set(data.states.flatMap((state) => state.rules.flatMap((rule) => rule.push ?? [])));
	const lists = new Map(data.wordLists.map((list) => [list.name, new Set(list.words.map((word) => data.ignoreCase ? word.toLowerCase() : word))]));
	let longestProgram = 0;
	const states = data.states.map((state) => {
		const rules = state.rules.map((rule) => {
			const parsed = parseTokenizerPattern(rule.pattern);
			if (!parsed.ok) throw new Error("A pattern tokenizerRefusals admitted does not parse.");
			const program = compilePattern(parsed.pattern, data.ignoreCase);
			longestProgram = Math.max(longestProgram, program.length);
			const transition = rule.push !== void 0 ? {
				kind: "push",
				state: stateIndex.get(rule.push)
			} : rule.pop === true ? { kind: "pop" } : rule.switchTo !== void 0 ? {
				kind: "switch",
				state: stateIndex.get(rule.switchTo)
			} : { kind: "none" };
			return {
				program,
				token: rule.token,
				words: rule.words.map((wordCase) => ({
					list: lists.get(wordCase.list),
					token: wordCase.token
				})),
				transition
			};
		});
		return {
			nested: pushed.has(state.name),
			rules,
			lineEnd: state.lineEnd === void 0 ? null : stateIndex.get(state.lineEnd)
		};
	});
	return {
		ignoreCase: data.ignoreCase,
		states,
		longestProgram
	};
}
/** Whether `state` is one of `tokenizer`'s: a main state, and a nested state or none above it. */
function isStateOf(tokenizer, state) {
	const main = tokenizer.states[state.main];
	if (!Number.isInteger(state.main) || main === void 0 || main.nested) return false;
	if (state.nested === null) return true;
	return Number.isInteger(state.nested) && tokenizer.states[state.nested]?.nested === true;
}
/**
* The one loop both readers of a line run, so a line's tokens and its trace cannot differ: Monarch's loop within the
* line's step budget, as the entry's docblock states, each match handed to `visit`. A code unit no rule matches is a
* plain match of its own, and past the budget the rest of the line is one plain match.
*/
function readLine(tokenizer, line, state, visit) {
	if (!isStateOf(tokenizer, state)) throw new TypeError("The line state is not one of this tokenizer's states.");
	const scratch = createMatchScratch(tokenizer.longestProgram, 512 * (line.length + 1));
	let main = state.main;
	let nested = state.nested;
	let exhausted = false;
	let position = 0;
	reading: while (position < line.length) {
		const current = tokenizer.states[nested ?? main];
		for (const rule of current.rules) {
			if (rule.program.atLineStart && position !== 0) continue;
			const length = matchPrefix(rule.program, line, position, scratch);
			if (length === -2) {
				exhausted = true;
				visit(position, line.length, "plain", main, nested, main, nested);
				break reading;
			}
			if (length === -1) continue;
			let token = rule.token;
			if (rule.words.length > 0) {
				const text = line.slice(position, position + length);
				const key = tokenizer.ignoreCase ? text.toLowerCase() : text;
				token = rule.words.find((wordCase) => wordCase.list.has(key))?.token ?? rule.token;
			}
			const beforeMain = main;
			const beforeNested = nested;
			const { transition } = rule;
			if (transition.kind === "push") nested = transition.state;
			else if (transition.kind === "pop") nested = null;
			else if (transition.kind === "switch") main = transition.state;
			visit(position, position + length, token, beforeMain, beforeNested, main, nested);
			position += length;
			continue reading;
		}
		visit(position, position + 1, "plain", main, nested, main, nested);
		position++;
	}
	if (nested === null) main = tokenizer.states[main].lineEnd ?? main;
	return {
		state: Object.freeze({
			main,
			nested
		}),
		steps: scratch.steps,
		exhausted
	};
}
/**
* One line of text read from `state`: its tokens and the state the next line starts in, within the line's step
* budget, as the entry's docblock states.
*
* @throws {TypeError} Where `state` is not one of the tokenizer's states.
*/
function tokenizeEditorLine(tokenizer, line, state) {
	const tokens = [];
	return {
		tokens,
		...readLine(tokenizer, line, state, (start, _end, token) => {
			if (tokens.at(-1)?.token !== token) tokens.push({
				start,
				token
			});
		})
	};
}
/**
* One line of text read from `state` match by match, as `tokenizeEditorLine` reads it: merging adjacent matches drawn
* alike gives its tokens. The completion entry reads where the cursor stands from it: the state after the last match
* is the state at the line's end before the line end applies.
*
* @throws {TypeError} Where `state` is not one of the tokenizer's states.
*/
function traceEditorLine(tokenizer, line, state) {
	const matches = [];
	return {
		matches,
		...readLine(tokenizer, line, state, (start, end, token, beforeMain, beforeNested, afterMain, afterNested) => {
			matches.push({
				start,
				end,
				token,
				before: Object.freeze({
					main: beforeMain,
					nested: beforeNested
				}),
				after: Object.freeze({
					main: afterMain,
					nested: afterNested
				})
			});
		})
	};
}

export { INITIAL_TOKENIZER_STATE, TOKENIZER_STEPS_PER_CHARACTER, TokenizerDataError, compileTokenizer, composeTokenizerData, tokenizeEditorLine, tokenizerRefusals, tokenizerStatesEqual, traceEditorLine };