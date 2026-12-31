import { INITIAL_TOKENIZER_STATE, compileTokenizer, tokenizeEditorLine, traceEditorLine } from "./tokenize-7aca8510.js";
import { CompletionDataError, completionRefusals, composeCompletionData } from "./refusals-c27bfdf2.js";
import { quoteShellWord, readShellCommand } from "./shell-words-fb2f6d75.js";
import { absentReading } from "./manifest/absent-readings.js";

// src/completion/compile.ts
/**
* A completion table compiled: its lists by name, its positions with the tokenizer's state indices, or its command
* line with its commands and flags, made only by `compileCompletions` from a table `completionRefusals` refuses nothing
* of, beside a tokenizer the tokenizer entry compiles.
*/
/**
* `authored`, a completion table as a manifest states it, composed once (`composeCompletionData`) and compiled beside
* `tokenizerData`, the tokenizer its language states.
*
* @throws {TokenizerDataError} Where the tokenizer entry refuses the tokenizer.
* @throws {CompletionDataError} Where `completionRefusals` refuses anything of `authored`, naming every refusal.
*/
function compileCompletions(authored, tokenizerData) {
	const tokenizer = compileTokenizer(tokenizerData);
	const refusals = completionRefusals(authored, tokenizerData);
	if (refusals.length > 0) throw new CompletionDataError(refusals);
	const data = composeCompletionData(authored);
	const wordLists = new Map(data.wordLists.map((list) => [list.name, list]));
	const nameLists = new Map(data.nameLists.map((list) => [list.name, list]));
	const triggerCharacters = [...data.triggerCharacters];
	if (data.commandLine !== void 0) return {
		triggerCharacters,
		reader: {
			kind: "command-line",
			commandLine: data.commandLine,
			wordLists,
			nameLists
		}
	};
	const stateIndex = new Map(tokenizerData.states.map((state, index) => [state.name, index]));
	const indices = (names) => new Set(names.map((name) => stateIndex.get(name)));
	const words = (name) => ({
		kind: "words",
		list: wordLists.get(name)
	});
	const names = (name) => ({
		kind: "names",
		list: nameLists.get(name)
	});
	return {
		triggerCharacters,
		reader: {
			kind: "positions",
			tokenizer,
			positions: (data.positions ?? []).map((position) => ({
				states: indices(position.states),
				tokens: new Set(position.typed.tokens),
				texts: new Set(position.typed.texts),
				run: position.typed.run,
				open: indices(position.typed.open),
				offers: position.offers.map((offer) => {
					if ("words" in offer) return words(offer.words);
					if ("names" in offer) return names(offer.names);
					return {
						kind: "columns",
						columns: offer.columns,
						list: nameLists.get(offer.columns.of)
					};
				})
			})),
			arguments: data.arguments.map((argument) => ({
				calls: new Set(argument.calls),
				argument: argument.argument,
				offers: argument.offers.map((offer) => "words" in offer ? words(offer.words) : names(offer.names))
			}))
		}
	};
}

// src/completion/arguments.ts
const WORD = /[A-Za-z_][A-Za-z0-9_]*/y;
/** Reads `before`, the text before the cursor. */
function readArgument(before) {
	const open = [];
	let word = "";
	let index = 0;
	while (index < before.length) {
		const char = before.charAt(index);
		if (before.startsWith("//", index) || before.startsWith("/*", index)) {
			const line = before.startsWith("//", index);
			const end = before.indexOf(line ? "\n" : "*/", index + 2);
			if (end < 0) return { kind: "comment" };
			index = line ? end : end + 2;
			continue;
		}
		if (char === "\"" || char === "'" || char === "`") {
			const start = index + 1;
			index = start;
			while (index < before.length && before.charAt(index) !== char) index += before.charAt(index) === "\\" ? 2 : 1;
			if (index >= before.length) {
				const { call, argument } = open.at(-1) ?? {
					call: "",
					argument: 0
				};
				return {
					kind: "string",
					quote: char,
					start,
					call,
					argument
				};
			}
			word = "";
			index += 1;
			continue;
		}
		WORD.lastIndex = index;
		const read = WORD.exec(before)?.[0];
		if (read !== void 0) {
			word = read;
			index += read.length;
			continue;
		}
		if (char === "(" || char === "[" || char === "{") open.push({
			call: char === "(" ? word : "",
			argument: 0
		});
		else if (char === ")" || char === "]" || char === "}") open.pop();
		else if (char === ",") {
			const innermost = open.at(-1);
			if (innermost !== void 0) innermost.argument += 1;
		}
		if (!/\s/.test(char)) word = "";
		index += 1;
	}
	return { kind: "code" };
}
/**
* `text` as the inside of a string in `quote`, so it reads back as the same text: a backslash, the quote, a line feed
* and a carriage return escaped, and between backticks a dollar sign too, which would open a substitution there.
*/
function insideQuote(text, quote) {
	return text.replace(/[\\"'`$\n\r]/g, (char) => {
		if (char === "\n") return "\\n";
		if (char === "\r") return "\\r";
		return char === "\\" || char === quote || char === "$" && quote === "`" ? `\\${char}` : char;
	});
}

// src/completion/names.ts
/**
* The items a completion offers, written from a table's lists and the editor's schema objects: words, names and
* columns, each name quoted as its list states and offered once.
*/
/** Whether `text` holds a lone UTF-16 surrogate. */
function hasLoneSurrogate(text) {
	for (let index = 0; index < text.length; index++) {
		const code = text.charCodeAt(index);
		if (code >= 55296 && code <= 56319) {
			const next = text.charCodeAt(index + 1);
			if (next >= 56320 && next <= 57343) index += 1;
			else return true;
		} else if (code >= 56320 && code <= 57343) return true;
	}
	return false;
}
/**
* A segment between the quote's delimiters, each character an escape names written as the escape's text; undefined
* where the segment holds the close character with no escape of it, which would end the quoting there, or another C0
* control character or DEL, or a lone surrogate, which have no spelling.
*/
function delimited(segment, quote) {
	if (hasLoneSurrogate(segment)) return void 0;
	let written = quote.open;
	for (const char of segment) {
		const escape = quote.escapes.find((candidate) => candidate.of === char);
		if (escape !== void 0) written += escape.as;
		else {
			const code = char.charCodeAt(0);
			if (char === quote.close || code < 32 || code === 127) return void 0;
			written += char;
		}
	}
	return written + quote.close;
}
/**
* The name `segments` write under `quote`, between `prefix` and `suffix` and joined by `join`. Under shell-word the
* whole plain text is one word, which `quoteShellWord` writes and which has no spelling where it holds a carriage
* return, a NUL or a lone surrogate.
*/
function written(segments, quote, join = "", prefix = "", suffix = "") {
	const plain = `${prefix}${segments.join(join)}${suffix}`;
	if (quote === "shell-word") {
		if (plain.includes("\r") || plain.includes("\0") || hasLoneSurrogate(plain)) return void 0;
		return {
			plain,
			insertText: quoteShellWord(plain)
		};
	}
	const parts = [];
	for (const segment of segments) {
		const part = delimited(segment, quote);
		if (part === void 0) return void 0;
		parts.push(part);
	}
	return {
		plain,
		insertText: `${prefix}${parts.join(join)}${suffix}`
	};
}
/** The item of a name written, labelled as `label` states, with its filter text under a delimited quote. */
function nameItem(name, quote, label, kind, detail, typed) {
	return {
		label: label === "inserted" ? name.insertText : name.plain,
		insertText: name.insertText,
		kind,
		...detail === void 0 ? {} : { detail },
		...quote === "shell-word" ? {} : { filterText: typed.startsWith(quote.open) ? name.insertText : name.plain }
	};
}
/** The objects a name list reads, in the schema's order. */
const objectsOf = (list, objects) => objects.filter((object) => object.kind !== void 0 && list.objectKinds.includes(object.kind));
/** An object's segments: its path, or its name where it has none. */
const segmentsOf = (object) => object.path !== void 0 && object.path.length > 0 ? object.path : [object.name];
/** The segments of `path` a list writing path segments chooses: all of them, the first or the last. */
function chosenSegments(choice, path) {
	return choice === "all" ? path : [choice === "first" ? path[0] : path.at(-1)];
}
/**
* The name `list` writes for `object`, written by its quote; undefined where it has no spelling. Under segments `name`
* that is the object's own name as its one segment, never its path, so an engine whose path segments are not the names
* a statement types (a segment qualified by the object's kind) offers the name; otherwise the segments the list
* chooses of its path, or of its name where it has none.
*/
function objectName(list, object) {
	return written(list.segments === "name" ? [object.name] : chosenSegments(list.segments, segmentsOf(object)), list.quote, list.join, list.prefix, list.suffix);
}
/**
* The text a completion inserts for an object of the path `segments` under `list`, written as `nameItems` writes it:
* the segments the list chooses (all of them joined by its join, the first or the last), each written by its quote,
* between its prefix and its suffix. Undefined where the list has no spelling of them, which `nameItems` answers by
* offering no item for the object: a delimited quote's segment holding the close character with no escape of it,
* another C0 control character or DEL, or a lone surrogate; a shell word holding a carriage return, a NUL or a lone
* surrogate. `segments` is a path of at least one segment.
*
* @throws {Error} Where `list` writes the object's own name (segments `name`): such a list spells no path, and the
* manifest validator refuses it as an address name list (`address-list-segments`).
*/
function spelledName(list, segments) {
	if (list.segments === "name") throw new Error(`The name list "${list.name}" writes an object's own name, not a path, so it spells no path.`);
	return written(chosenSegments(list.segments, segments), list.quote, list.join, list.prefix, list.suffix)?.insertText;
}
/** A word list's words, each label and insert the word itself. */
function wordItems(list) {
	return list.words.map((word) => ({
		label: word,
		insertText: word,
		kind: list.kind,
		...list.detail === void 0 ? {} : { detail: list.detail }
	}));
}
/** A name list's names, one item for each written name, in the schema's order; `typed` is the text being replaced. */
function nameItems(list, objects, typed) {
	const seen = /* @__PURE__ */ new Set();
	const items = [];
	for (const object of objectsOf(list, objects)) {
		const name = objectName(list, object);
		if (name === void 0 || seen.has(name.insertText)) continue;
		seen.add(name.insertText);
		items.push(nameItem(name, list.quote, list.label, list.kind, list.detail, typed));
	}
	return items;
}
/**
* A name list's names inside a string argument opened with `quote`: one item for each name, in the schema's order, its
* plain text the label and that text escaped for the quote the insert text. The list's own quote is not written, since
* the string is already open.
*/
function argumentNameItems(list, objects, quote) {
	const plain = objectsOf(list, objects).map((object) => {
		const segments = list.segments === "name" ? [object.name] : chosenSegments(list.segments, segmentsOf(object));
		return `${list.prefix ?? ""}${segments.join(list.join ?? "")}${list.suffix ?? ""}`;
	});
	return [...new Set(plain)].map((name) => ({
		label: name,
		insertText: insideQuote(name, quote),
		kind: list.kind,
		...list.detail === void 0 ? {} : { detail: list.detail }
	}));
}
/**
* The columns of the objects `list` reads, each column name once, in the schema's order, those of an omitted type
* left out; `typed` is the text being replaced.
*/
function columnItems(columns, list, objects, typed) {
	const omitTypes = columns.omitTypes ?? absentReading("engines[].editor.language.completionData.positions[].offers[].columns.omitTypes");
	const typeDetails = columns.typeDetails ?? absentReading("engines[].editor.language.completionData.positions[].offers[].columns.typeDetails");
	const seen = /* @__PURE__ */ new Set();
	const items = [];
	for (const object of objectsOf(list, objects)) for (const column of object.columns ?? []) {
		if (omitTypes.includes(column.type) || seen.has(column.name)) continue;
		seen.add(column.name);
		const name = written([column.name], columns.quote);
		if (name === void 0) continue;
		const detail = typeDetails.find((entry) => entry.type === column.type)?.detail ?? columns.detail;
		items.push(nameItem(name, columns.quote, columns.label, columns.kind, detail, typed));
	}
	return items;
}

// src/completion/command-line.ts
/**
* What a command line offers at the cursor, read through the SDK's shell word reader, as the completion entry's
* docblock states: the word being typed, the command the plain words before it name, and the items in the stated
* order.
*/
const LINE_BREAK = /\r\n|\r|\n/;
/**
* An option word: it begins with `-`, is longer than `-` alone, and the source characters that spell its name, up to
* and including its first `=`, stand in `head` unquoted and unescaped, so `'--x'` and `\--x` are values.
*/
function isOption(word, head) {
	if (word.text.length < 2 || !word.text.startsWith("-")) return false;
	const line = head.split(LINE_BREAK)[word.line - 1] ?? "";
	const equals = word.text.indexOf("=");
	const length = equals < 0 ? word.text.length : equals + 1;
	return line.slice(word.column, word.column + length) === word.text.slice(0, length);
}
/** The offset in `text` of a word's 1-based line and 0-based column. */
function offsetOf(text, word) {
	let offset = 0;
	for (let line = 1; line < word.line; line++) {
		const rest = text.slice(offset);
		const found = LINE_BREAK.exec(rest);
		offset = found === null ? text.length : offset + found.index + found[0].length;
	}
	return offset + word.column;
}
const plainItems = (labels, kind) => labels.map((label) => ({
	label,
	insertText: label,
	kind
}));
/**
* The items `line`, a command line composed (`composeCompletionData`), offers at the end of `before`, the text before
* the cursor; null where it offers nothing. `wordLists` and `nameLists` are the table's lists by name.
*/
function commandLineItems(line, wordLists, nameLists, before, objects) {
	const typed = /[^ \t\r\n]*$/.exec(before)?.[0] ?? "";
	let start = before.length - typed.length;
	if (/['"\\]/.test(typed)) return null;
	const head = before.slice(0, start);
	const reading = readShellCommand(head);
	if (!reading.ok) return null;
	let words = reading.words;
	const leading = words[0];
	if (leading !== void 0 && !leading.quoted && line.lead?.prompts.includes(leading.text)) words = words.slice(1);
	const leadWord = words[0] !== void 0 && !words[0].quoted && words[0].text === line.lead?.word ? words[0] : null;
	if (leadWord !== null) words = words.slice(1);
	const globalOf = (name) => line.globalFlags.find((flag) => flag.name === name);
	const plain = [];
	for (let index = 0; index < words.length; index++) {
		const word = words[index];
		if (!isOption(word, head)) plain.push(word.text);
		else if (globalOf(word.text)?.takesValue === true) index += 1;
	}
	const command = line.commands.find(({ path }) => path.every((word, index) => plain[index] === word));
	const previous = words.at(-1);
	const flagOf = (name) => globalOf(name) ?? command?.flags.find((flag) => flag.name === name);
	const named = previous !== void 0 && isOption(previous, head) && !previous.text.includes("=") ? flagOf(previous.text) : void 0;
	const valueFlag = named?.takesValue === true ? named : void 0;
	let items;
	const positionalPrefix = line.commands.flatMap((entry) => entry.positional === void 0 ? [] : [nameLists.get(entry.positional)]).find((list) => list?.prefix !== void 0 && typed.startsWith(list.prefix));
	if (positionalPrefix !== void 0) {
		const prefix = positionalPrefix.prefix;
		const suffix = positionalPrefix.suffix;
		const own = command?.positional === void 0 ? void 0 : nameLists.get(command.positional);
		const suffixTyped = suffix !== void 0 && typed.slice(prefix.length).includes(suffix);
		items = valueFlag === void 0 && own?.prefix === prefix && !suffixTyped ? nameItems(own, objects, typed) : [];
	} else if (valueFlag !== void 0) {
		if (valueFlag.values !== void 0) items = plainItems(valueFlag.values, "value");
		else if (valueFlag.names !== void 0) items = nameItems(nameLists.get(valueFlag.names), objects, typed);
		else items = [];
	} else if (plain.length === 0) {
		if (typed.startsWith("-")) items = [];
		else {
			if (leadWord !== null) start = offsetOf(head, leadWord);
			items = wordItems(wordLists.get(line.starts));
		}
	} else if (command === void 0) {
		const next = line.commands.filter((entry) => entry.path.length > plain.length && plain.every((word, index) => entry.path[index] === word)).map((entry) => entry.path[plain.length]);
		items = typed.startsWith("-") ? [] : plainItems([...new Set(next)], "keyword");
	} else if (typed.startsWith("-")) {
		const given = new Set(words.filter((word) => isOption(word, head)).map((word) => word.text.split("=")[0]));
		const offered = [...command.flags.map((flag) => flag.name), ...line.globalFlags.filter((flag) => flag.offered).map((flag) => flag.name)];
		items = plainItems(offered.filter((name) => !given.has(name)), "property");
	} else if (command.positional !== void 0) items = nameItems(nameLists.get(command.positional), objects, typed);
	else items = [];
	if (items.length === 0 || LINE_BREAK.test(before.slice(start))) return null;
	return {
		start,
		items
	};
}

// src/completion/positions.ts
/**
* Where the cursor stands in a statement language, read through the language's own tokenizer, as the completion
* entry's docblock states: the text before the cursor traced line by line, the text being typed found by walking back
* over the last line's matches, and the first position whose states hold the state that text starts in.
*/
/** Whether a match is part of the text a position reads as typed. */
const isTyped = (position, match, line) => position.tokens.has(match.token) || position.texts.has(line.slice(match.start, match.end));
/**
* The first position that matches at the end of `before`, the text before the cursor, with the offset its typed text
* starts at; null where none matches, or where the matching one's typed text would hold a line break.
*/
function readPosition(tokenizer, positions, before) {
	const lines = before.split(/\r\n|\r|\n/);
	const last = lines.pop();
	let state = INITIAL_TOKENIZER_STATE;
	for (const line of lines) state = tokenizeEditorLine(tokenizer, line, state).state;
	const lineStart = before.length - last.length;
	const { matches } = traceEditorLine(tokenizer, last, state);
	const cursor = matches.at(-1)?.after ?? state;
	for (const position of positions) {
		let from = matches.length;
		if (cursor.nested !== null) {
			if (!position.open.has(cursor.nested)) continue;
			const pushed = matches.findLastIndex((match) => match.before.nested === null && match.after.nested !== null);
			if (pushed < 0) return null;
			from = pushed;
			if (position.run) while (from > 0 && isTyped(position, matches[from - 1], last)) from -= 1;
		} else if (position.run) while (from > 0 && isTyped(position, matches[from - 1], last)) from -= 1;
		else if (from > 0 && isTyped(position, matches[from - 1], last)) from -= 1;
		const first = matches[from];
		const startState = first === void 0 ? cursor : first.before;
		if (startState.nested === null && position.states.has(startState.main)) return {
			position,
			start: lineStart + (first === void 0 ? last.length : first.start)
		};
	}
	return null;
}

// src/completion/items.ts
/**
* The items a compiled completion table offers at a cursor: the one reader the browser and a package's own tests run.
*/
/** The longest text before the cursor, in UTF-16 code units, a completion reads; past it nothing is offered. */
const COMPLETION_MAX_TEXT = 262144;
/**
* The items `compiled` offers at `offset` of `text`, with the editor's schema `objects`, as the completion entry's
* docblock states. Only the text before the cursor is read.
*
* @throws {RangeError} Where `offset` is not an integer from 0 to the text's length.
*/
function completionItemsAt(compiled, text, offset, objects) {
	if (!Number.isInteger(offset) || offset < 0 || offset > text.length) throw new RangeError("The cursor offset is not an offset of the text.");
	const nothing = {
		start: offset,
		items: []
	};
	if (offset > 262144) return nothing;
	const before = text.slice(0, offset);
	const { reader } = compiled;
	if (reader.kind === "command-line") return commandLineItems(reader.commandLine, reader.wordLists, reader.nameLists, before, objects) ?? nothing;
	if (reader.arguments.length > 0) {
		const within = argumentItems(reader.arguments, before, objects);
		if (within !== void 0) return within ?? nothing;
	}
	const reading = readPosition(reader.tokenizer, reader.positions, before);
	if (reading === null) return nothing;
	const typed = before.slice(reading.start);
	const items = reading.position.offers.flatMap((offer) => {
		switch (offer.kind) {
			case "words": return wordItems(offer.list);
			case "names": return nameItems(offer.list, objects, typed);
			case "columns": return columnItems(offer.columns, offer.list, objects, typed);
		}
	});
	return {
		start: reading.start,
		items
	};
}
/**
* What `stringArguments` offer at the end of `before`: undefined where the cursor is in no string and no comment, so
* the table's positions are read; null where it is in one that offers nothing, a string no argument matches or whose
* text so far holds a line break among them.
*/
function argumentItems(stringArguments, before, objects) {
	const reading = readArgument(before);
	if (reading.kind === "code") return void 0;
	if (reading.kind === "comment" || /[\r\n]/.test(before.slice(reading.start))) return null;
	const matched = stringArguments.find((candidate) => candidate.argument === reading.argument && candidate.calls.has(reading.call));
	if (matched === void 0) return null;
	const items = matched.offers.flatMap((offer) => offer.kind === "words" ? wordItems(offer.list).map((item) => ({
		...item,
		insertText: insideQuote(item.insertText, reading.quote)
	})) : argumentNameItems(offer.list, objects, reading.quote));
	return {
		start: reading.start,
		items
	};
}

export { COMPLETION_MAX_TEXT, compileCompletions, completionItemsAt, spelledName };