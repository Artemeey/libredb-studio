// src/console/shell-words.ts
const INITIAL_SHELL_LINE_STATE = Object.freeze({
	section: "before",
	quote: "none",
	continued: false,
	inWord: false,
	wordsBefore: 0
});
function shellLineStatesEqual(a, b) {
	return a.section === b.section && a.quote === b.quote && a.continued === b.continued && a.inWord === b.inWord && a.wordsBefore === b.wordsBefore;
}
/** A word index is known, and a state counts words, up to here: no leading word of a command stands past it. */
const WORD_COUNT_CAP = 8;
const isBlank = (char) => char === " " || char === "	";
/** `;`, `&`, `|`, `<`, `>`, `(` or `)`: a character a shell reads as an operator. */
const isShellOperator = (char) => char !== void 0 && /^[;&|<>()]$/.test(char);
/** `"`, a backslash, `$` or a backquote: the characters a backslash escapes inside double quotes. */
const isDoubleQuoteEscape = (char) => char !== void 0 && /^["\\$`]$/.test(char);
/** A shell name followed by `=`, as POSIX writes one: a letter or _, then letters, digits and _. */
const NAME_ASSIGNMENT = /^[A-Za-z_][A-Za-z0-9_]*=/;
/** The first unpaired UTF-16 surrogate's offset, or -1. */
function loneSurrogateAt(text) {
	for (let index = 0; index < text.length; index++) {
		const code = text.charCodeAt(index);
		if (code >= 55296 && code <= 56319) {
			const next = text.charCodeAt(index + 1);
			if (next >= 56320 && next <= 57343) index += 1;
			else return index;
		} else if (code >= 56320 && code <= 57343) return index;
	}
	return -1;
}
function physicalLines(text) {
	return text.split(/\r\n|\r|\n/);
}
/** 1-based line and 0-based column of an offset. */
function positionOf(text, offset) {
	const before = physicalLines(text.slice(0, offset));
	return {
		line: before.length,
		column: before[before.length - 1].length
	};
}
const shellSentence = (what, why, fix) => (line, column) => `Studio runs no shell, so it refuses ${what} at line ${line}, column ${column}, ${why}: ${fix}.`;
const KEEP_TEXT = "write the text between single quotes to keep it as written";
const KEEP_WORD = "write the word between single quotes to keep it as written";
const DOLLAR = shellSentence("the $", "which a shell may expand", "put a backslash before the $, or write the text between single quotes, to keep it as written");
const BACKQUOTE = shellSentence("the backquote", "which a shell reads as a command to run", KEEP_TEXT);
const TILDE = shellSentence("the ~ that begins the word", "which a shell expands to a home directory", KEEP_WORD);
const EQUALS = shellSentence("the = that begins the word", "which zsh expands to a command's path", KEEP_WORD);
const ASSIGNMENT_TILDE = shellSentence("the ~ after the = or a : of the word", "which bash expands to a home directory", KEEP_WORD);
const BRACES = shellSentence("the braces in the word", "which a shell may expand into several words", KEEP_WORD);
const operatorSentence = (char) => (line, column) => `Studio runs one command and no shell, so it refuses the ${char} at line ${line}, column ${column}: ${KEEP_TEXT}.`;
const unclosedSentence = (kind, line, column) => `The ${kind} quote in the word at line ${line}, column ${column} is never closed: close it before the end of the text.`;
const trailingBackslashSentence = (line, column) => `The backslash at line ${line}, column ${column} ends the text and escapes nothing, which shells read differently (bash keeps it and zsh drops it): remove it, or write it between single quotes.`;
const surrogateSentence = (line, column) => `The text holds a lone UTF-16 surrogate at line ${line}, column ${column}, which is not a character: remove it.`;
const secondCommandSentence = (line) => `Line ${line} holds a second command: Studio runs one command per run. Select the line to run it, and the editor sends the selection.`;
/** Collects a line's tokens, merging a token into the one before it when they touch and match. */
var TokenSink = class {
	tokens = [];
	add(kind, start, end, wordIndex) {
		if (end <= start) return;
		const last = this.tokens[this.tokens.length - 1];
		const token = wordIndex === void 0 ? {
			kind,
			start,
			end
		} : {
			kind,
			start,
			end,
			wordIndex
		};
		if (last !== void 0 && last.kind === kind && last.end === start && last.wordIndex === wordIndex) this.tokens[this.tokens.length - 1] = {
			...token,
			start: last.start
		};
		else this.tokens.push(token);
	}
};
/** A `$` stays data only where no shell reads anything after it. */
const dollarIsData = (next, insideDoubleQuotes) => next === void 0 || isBlank(next) || insideDoubleQuotes && next === "\"";
const wordPart = (builder) => ({
	text: builder.text,
	quoting: builder.quoting,
	quoted: builder.quoted,
	resumed: builder.resumed,
	column: builder.column,
	...builder.end === void 0 ? {} : { end: builder.end }
});
/** Reads one physical line by the shell's quoting, from what the line before left open. */
function scanShellLine(line, carry, wordsBefore) {
	const sink = new TokenSink();
	const words = [];
	const refusals = [];
	const indexOf = (position) => position < WORD_COUNT_CAP ? position : void 0;
	let quote = carry.quote;
	let continued = false;
	let word = carry.inWord ? {
		text: "",
		quoting: "",
		quoted: false,
		resumed: true,
		column: 0,
		flag: false,
		index: indexOf(wordsBefore)
	} : void 0;
	if (word !== void 0 && (quote === "single" || quote === "double" && !carry.continued)) {
		word.text += "\n";
		word.quoting += "q";
	}
	const take = (current, text, mark, end) => {
		current.text += text;
		current.quoting += mark.repeat(text.length);
		if (mark === "q") current.quoted = true;
		current.end = end;
	};
	const finish = (current) => {
		words.push(wordPart(current));
		word = void 0;
	};
	const refuse = (sentence, code, column) => {
		refusals.push({
			code,
			column,
			sentence
		});
	};
	let pos = 0;
	while (pos < line.length) {
		const char = line[pos];
		if (word !== void 0 && quote === "single") {
			const close = line.indexOf("'", pos);
			const end = close < 0 ? line.length : close + 1;
			take(word, line.slice(pos, close < 0 ? line.length : close), "q", end);
			sink.add("string", pos, end, word.index);
			if (close >= 0) quote = "none";
			pos = end;
			continue;
		}
		if (word !== void 0 && quote === "double") {
			const next = line[pos + 1];
			if (char === "\"") {
				quote = "none";
				take(word, "", "q", pos + 1);
				sink.add("string", pos, pos + 1, word.index);
				pos += 1;
			} else if (char === "\\" && next === void 0) {
				continued = true;
				take(word, "", "q", pos + 1);
				sink.add("string", pos, pos + 1, word.index);
				pos += 1;
			} else if (char === "\\" && isDoubleQuoteEscape(next)) {
				take(word, next, "q", pos + 2);
				sink.add("string", pos, pos + 2, word.index);
				pos += 2;
			} else if (char === "$" && !dollarIsData(next, true) || char === "`") {
				refuse(char === "$" ? DOLLAR : BACKQUOTE, "shell-expansion", pos);
				take(word, char, "q", pos + 1);
				sink.add("invalid", pos, pos + 1, word.index);
				pos += 1;
			} else {
				take(word, char, "q", pos + 1);
				sink.add("string", pos, pos + 1, word.index);
				pos += 1;
			}
			continue;
		}
		if (isBlank(char)) {
			if (word !== void 0) finish(word);
			const start = pos;
			while (isBlank(line[pos])) pos += 1;
			sink.add("whitespace", start, pos);
			continue;
		}
		if (word === void 0 && char === "#") {
			sink.add("comment", pos, line.length);
			break;
		}
		if (isShellOperator(char)) {
			if (word !== void 0) finish(word);
			refuse(operatorSentence(char), "shell-operator", pos);
			sink.add("invalid", pos, pos + 1);
			pos += 1;
			continue;
		}
		if (char === "\\" && pos === line.length - 1) {
			continued = true;
			if (word === void 0) sink.add("whitespace", pos, pos + 1);
			else {
				take(word, "", "u", pos + 1);
				sink.add(word.flag ? "flag" : "word", pos, pos + 1, word.index);
			}
			pos += 1;
			continue;
		}
		const current = word ?? {
			text: "",
			quoting: "",
			quoted: false,
			resumed: false,
			column: pos,
			flag: char === "-",
			index: indexOf(wordsBefore + words.length)
		};
		word = current;
		const kind = current.flag ? "flag" : "word";
		if (char === "\\") {
			take(current, line[pos + 1], "q", pos + 2);
			sink.add(kind, pos, pos + 2, current.index);
			pos += 2;
		} else if (char === "'" || char === "\"") {
			quote = char === "'" ? "single" : "double";
			take(current, "", "q", pos + 1);
			sink.add("string", pos, pos + 1, current.index);
			pos += 1;
		} else if (char === "$" && !dollarIsData(line[pos + 1], false) || char === "`") {
			refuse(char === "$" ? DOLLAR : BACKQUOTE, "shell-expansion", pos);
			take(current, char, "u", pos + 1);
			sink.add("invalid", pos, pos + 1, current.index);
			pos += 1;
		} else {
			take(current, char, "u", pos + 1);
			sink.add(kind, pos, pos + 1, current.index);
			pos += 1;
		}
	}
	const open = word;
	if (quote !== "none" || continued) {
		const carried = {
			quote,
			continued,
			inWord: open !== void 0
		};
		if (open === void 0) return {
			tokens: sink.tokens,
			words,
			refusals,
			carry: carried
		};
		return {
			tokens: sink.tokens,
			words,
			refusals,
			carry: carried,
			open: wordPart(open)
		};
	}
	if (open !== void 0) finish(open);
	return {
		tokens: sink.tokens,
		words,
		refusals,
		carry: {
			quote: "none",
			continued: false,
			inWord: false
		}
	};
}
/** A line past the command line: blank, a comment, or content, which is a second command. */
function readAfterLine(line, state) {
	const sink = new TokenSink();
	let start = 0;
	while (isBlank(line[start])) start += 1;
	sink.add("whitespace", 0, start);
	if (start === line.length) return {
		tokens: sink.tokens,
		state,
		words: [],
		refusals: []
	};
	if (line[start] === "#") {
		sink.add("comment", start, line.length);
		return {
			tokens: sink.tokens,
			state,
			words: [],
			refusals: []
		};
	}
	sink.add("invalid", start, line.length);
	return {
		tokens: sink.tokens,
		state,
		words: [],
		refusals: [],
		content: start
	};
}
function readLine(line, state) {
	if (state.section === "after") return readAfterLine(line, state);
	const scan = scanShellLine(line, state, state.wordsBefore);
	const finished = Math.min(WORD_COUNT_CAP, state.wordsBefore + scan.words.length);
	let next;
	if (scan.carry.quote !== "none" || scan.carry.continued) next = {
		section: "command",
		...scan.carry,
		wordsBefore: finished
	};
	else if (finished === 0) next = INITIAL_SHELL_LINE_STATE;
	else next = {
		...INITIAL_SHELL_LINE_STATE,
		section: "after"
	};
	return {
		tokens: scan.tokens,
		state: next,
		words: scan.words,
		open: scan.open,
		refusals: scan.refusals
	};
}
/** One physical line, from the state the line before left; what the editor's tokens provider calls. */
function tokenizeShellLine(line, state) {
	const reading = readLine(line, state);
	return {
		tokens: reading.tokens,
		state: reading.state
	};
}
/** `part` added to the word a line before left open, or a word of its own when it starts on `line`. */
function joinPart(open, part, line) {
	if (!part.resumed) {
		const end = part.end;
		return {
			text: part.text,
			quoting: part.quoting,
			quoted: part.quoted,
			line,
			column: part.column,
			endLine: line,
			endColumn: end
		};
	}
	const word = open;
	return {
		...word,
		text: word.text + part.text,
		quoting: word.quoting + part.quoting,
		quoted: word.quoted || part.quoted,
		...part.end === void 0 ? {} : {
			endLine: line,
			endColumn: part.end
		}
	};
}
const isUnquoted = (quoting, from, to) => !quoting.slice(from, to).includes("q");
/**
* Braces a shell may expand: an unquoted pair holding, at its own level, an unquoted comma or a `..` quoted or not,
* because zsh expands a sequence whatever the quoting of its dots (measured: zsh 5.9 read {1.'.'3}, {1'..'3} and
* {1\..3} as 1, 2 and 3, where bash 5.2.21 kept them as written).
*/
function hasBraceExpansion(text, quoting) {
	const open = [];
	for (let index = 0; index < text.length; index++) {
		const char = text[index];
		const unquoted = quoting[index] === "u";
		if (char === "{" && unquoted) open.push(false);
		else if (char === "}" && unquoted) {
			if (open.pop() === true) return true;
		} else if (open.length > 0 && (char === "," && unquoted || char === "." && text[index + 1] === ".")) open[open.length - 1] = true;
	}
	return false;
}
/** A `~` bash expands in a word shaped like an assignment: right after its `=` or after a `:`. */
function hasAssignmentTilde(text, quoting) {
	const name = NAME_ASSIGNMENT.exec(text);
	if (name === null || !isUnquoted(quoting, 0, name[0].length)) return false;
	for (let index = name[0].length; index < text.length; index++) {
		if (text[index] !== "~" || quoting[index] !== "u") continue;
		if (index === name[0].length || text[index - 1] === ":" && quoting[index - 1] === "u") return true;
	}
	return false;
}
/** The refusals only a whole word shows, at its first character. */
function wordRefusals(word) {
	const sentences = [];
	if (word.text.startsWith("~") && word.quoting[0] === "u") sentences.push(TILDE);
	if (word.text.length > 1 && word.text.startsWith("=") && word.quoting[0] === "u") sentences.push(EQUALS);
	if (hasAssignmentTilde(word.text, word.quoting)) sentences.push(ASSIGNMENT_TILDE);
	if (hasBraceExpansion(word.text, word.quoting)) sentences.push(BRACES);
	return sentences.map((sentence) => ({
		code: "shell-expansion",
		line: word.line,
		column: word.column,
		message: sentence(word.line, word.column + 1)
	}));
}
const earliest = (refusals) => refusals.reduce((first, next) => next.line < first.line || next.line === first.line && next.column < first.column ? next : first);
/** What a text still holds open when it ends: a quote, or a backslash-newline with no next line. */
function openAtEnd(state, open, lastText, lastLine) {
	if (state.quote !== "none") {
		const { line, column } = open;
		return {
			code: "unclosed-quote",
			line,
			column,
			message: unclosedSentence(state.quote, line, column + 1)
		};
	}
	if (state.continued) {
		const column = lastText.length - 1;
		return {
			code: "trailing-backslash",
			line: lastLine,
			column,
			message: trailingBackslashSentence(lastLine, column + 1)
		};
	}
}
/**
* The text's one command line as words. A lone surrogate anywhere refuses the text first; otherwise the earliest
* refusal in the text is the one reported.
*/
function readShellCommand(text) {
	const surrogate = loneSurrogateAt(text);
	if (surrogate >= 0) {
		const { line, column } = positionOf(text, surrogate);
		return {
			ok: false,
			refusal: {
				code: "not-text",
				line,
				column,
				message: surrogateSentence(line, column + 1)
			}
		};
	}
	const lines = physicalLines(text);
	const words = [];
	const refusals = [];
	let open;
	let state = INITIAL_SHELL_LINE_STATE;
	lines.forEach((lineText, index) => {
		const line = index + 1;
		const reading = readLine(lineText, state);
		for (const refusal of reading.refusals) refusals.push({
			code: refusal.code,
			line,
			column: refusal.column,
			message: refusal.sentence(line, refusal.column + 1)
		});
		for (const part of reading.words) {
			const { quoting, ...word } = joinPart(open, part, line);
			refusals.push(...wordRefusals({
				...word,
				quoting
			}));
			words.push(word);
		}
		open = reading.open === void 0 ? void 0 : joinPart(open, reading.open, line);
		if (reading.content !== void 0) refusals.push({
			code: "second-command",
			line,
			column: reading.content,
			message: secondCommandSentence(line)
		});
		state = reading.state;
	});
	const unclosed = openAtEnd(state, open, lines[lines.length - 1], lines.length);
	if (unclosed !== void 0) refusals.push(unclosed);
	if (refusals.length > 0) return {
		ok: false,
		refusal: earliest(refusals)
	};
	return {
		ok: true,
		words
	};
}
/** An ASCII character a word holds bare: a letter, a digit or one of `_-./:@%+=,^`. */
const isBareAscii = (char) => char !== void 0 && /^[A-Za-z0-9_\-./:@%+=,^]$/.test(char);
/** A character past ASCII that shows as itself: a letter, a mark, a number, punctuation or a symbol. */
const PRINTED = /^[\p{L}\p{M}\p{N}\p{P}\p{S}]$/u;
/**
* A word that reads back as itself here and in a shell, so it needs no quotes. Conservative on purpose: glob
* characters, which the reader keeps as data, are quoted too, so a generated command also pastes into a shell as
* written, and so is every invisible or reordering character past ASCII. A word that begins with `=` is quoted,
* because zsh expands one that holds more than the `=`.
*/
function isBare(text) {
	if (text === "" || text.startsWith("=")) return false;
	for (const char of text) if (char.charCodeAt(0) < 128 ? !isBareAscii(char) : !PRINTED.test(char)) return false;
	return true;
}
/**
* A word that reads back as itself in this reader and in bash, dash and zsh: bare when it is safe text, else
* between single quotes with `'\''` for each single quote. A word that begins with `-` is left as it is; the caller
* writes it after `--`. Throws for a CR, a U+0000 or a lone surrogate, none of which has a spelling here.
*/
function quoteShellWord(text) {
	if (text.includes("\r")) throw new Error("A carriage return has no spelling on a command line, where the editor ends a line at it");
	if (text.includes("\0")) throw new Error("A NUL character has no spelling on a command line: a shell ends a word at it");
	if (loneSurrogateAt(text) >= 0) throw new Error("A lone UTF-16 surrogate is not text, so no quoting reads it back");
	if (isBare(text)) return text;
	return `'${text.split("'").join("'\\''")}'`;
}

export { INITIAL_SHELL_LINE_STATE, quoteShellWord, readShellCommand, shellLineStatesEqual, tokenizeShellLine };