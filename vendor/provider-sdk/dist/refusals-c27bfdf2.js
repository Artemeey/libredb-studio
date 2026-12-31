import { canonicalJsonText } from "./canonical-json-bb889a10.js";
import { exceedsUtf8Bytes } from "./bounds-27b3588d.js";
import { absentReading } from "./manifest/absent-readings.js";

// src/completion/compose.ts
/**
* A completion table composed once (`composeCompletionData`): each member the manifest may leave out read at its absent
* reading (`absentReading`), every member it states kept as stated, so the refusals, the compiler and the command
* line's reader here, and Studio's readers of a table, read no authored member a table may leave out.
*/
/** `line` composed: its lead's prompt words and each global flag's offer. */
function composeCommandLine(line) {
	const { lead, globalFlags, ...rest } = line;
	return {
		...rest,
		...lead === void 0 ? {} : { lead: {
			...lead,
			prompts: lead.prompts ?? absentReading("engines[].editor.language.completionData.commandLine.lead.prompts")
		} },
		globalFlags: globalFlags.map((flag) => ({
			...flag,
			offered: flag.offered ?? absentReading("engines[].editor.language.completionData.commandLine.globalFlags[].offered")
		}))
	};
}
/** `data`, a completion table as a manifest states it, composed once. */
function composeCompletionData(data) {
	const { wordLists, nameLists, positions, arguments: stringArguments, commandLine, ...rest } = data;
	return {
		...rest,
		wordLists: wordLists ?? absentReading("engines[].editor.language.completionData.wordLists"),
		nameLists: nameLists ?? absentReading("engines[].editor.language.completionData.nameLists"),
		arguments: stringArguments ?? absentReading("engines[].editor.language.completionData.arguments"),
		...positions === void 0 ? {} : { positions: positions.map((position) => ({
			...position,
			typed: {
				...position.typed,
				tokens: position.typed.tokens ?? absentReading("engines[].editor.language.completionData.positions[].typed.tokens"),
				texts: position.typed.texts ?? absentReading("engines[].editor.language.completionData.positions[].typed.texts"),
				open: position.typed.open ?? absentReading("engines[].editor.language.completionData.positions[].typed.open")
			}
		})) },
		...commandLine === void 0 ? {} : { commandLine: composeCommandLine(commandLine) }
	};
}

// src/completion/refusals.ts
/**
* The rules of an editor completion table (the manifest's `editor.language.completionData`) the manifest schema cannot
* state, each refused by name at a JSON Pointer into the table. The manifest validator refuses a manifest by the same
* rules through `completionRefusals`, so the two cannot disagree; it adds the two rules only a whole engine declaration
* can read, a table with no tokenizer beside it and an object kind the engine's object model does not declare.
*/
/** The most UTF-8 bytes a completion table's canonical JSON text may hold. */
const COMPLETION_MAX_BYTES = 32768;
/** A completion table the entry refuses to compile, with every refusal. */
var CompletionDataError = class extends Error {
	refusals;
	constructor(refusals) {
		super(`The declared completion table is refused: ${refusals.map((refusal) => `${refusal.rule} at ${refusal.pointer === "" ? "the table" : refusal.pointer}`).join(", ")}.`);
		this.name = "CompletionDataError";
		this.refusals = refusals;
	}
};
/**
* Every refusal of `authored`, read beside the tokenizer its language states, its pointers relative to the table:
* - `completion-too-large`: the table's canonical JSON text is over `COMPLETION_MAX_BYTES` UTF-8 bytes; no other rule
*   is read then;
* - `completion-reader-count`: both or neither of `positions` and `commandLine`;
* - `completion-arguments-reader`: `arguments` with no `positions` beside it;
* - `completion-list-duplicate`: a word list or a name list named as an earlier list of either sort;
* - `completion-list-undeclared`: a words offer or `starts` naming no word list, or a names offer, a columns offer's
*   `of`, a positional or a flag's `names` naming no name list;
* - `completion-state-undeclared` and `completion-state-shape`: a position's state or a typed text's open state the
*   tokenizer does not declare, and a nested state among a position's states or a main state among its open states;
* - `completion-join-shape`: a name list writing all segments with no `join`, refused at the list, or one writing one
*   segment or the object's own name (`name`) with a `join`, refused at the join;
* - `completion-escape-twice`: a delimited quote escaping one character twice, refused at the later escape, or
*   escaping a character that is neither its close character, a character another of its escapes writes with, nor a
*   line feed, refused at its `of`;
* - `completion-command-duplicate`: a command whose path repeats or begins an earlier command's, or begins with an
*   earlier one's, refused at the later path, and a flag named twice in one command or among the global flags;
* - `completion-flag-value-shape`: `values` or `names` on a flag that takes no value, refused at the member, and both
*   on one flag, refused at the flag.
* The bounds on counts and lengths are the manifest schema's, which a caller validates the table against first. The
* size is read from `authored`, the table as the manifest states it, and every other rule from the table composed
* (`composeCompletionData`).
*/
function completionRefusals(authored, tokenizer) {
	if (exceedsUtf8Bytes(canonicalJsonText(authored, "completion table"), 32768)) return [{
		rule: "completion-too-large",
		pointer: ""
	}];
	const data = composeCompletionData(authored);
	const refusals = [];
	const refuse = (rule, pointer) => {
		refusals.push({
			rule,
			pointer
		});
	};
	if (data.positions === void 0 === (data.commandLine === void 0)) refuse("completion-reader-count", "");
	if (data.arguments.length > 0 && data.positions === void 0) refuse("completion-arguments-reader", "/arguments");
	const words = /* @__PURE__ */ new Set();
	const names = /* @__PURE__ */ new Set();
	data.wordLists.forEach((list, index) => {
		if (words.has(list.name)) refuse("completion-list-duplicate", `/wordLists/${index}/name`);
		words.add(list.name);
	});
	data.nameLists.forEach((list, index) => {
		if (words.has(list.name) || names.has(list.name)) refuse("completion-list-duplicate", `/nameLists/${index}/name`);
		names.add(list.name);
		const all = list.segments === "all";
		if (all && list.join === void 0) refuse("completion-join-shape", `/nameLists/${index}`);
		if (!all && list.join !== void 0) refuse("completion-join-shape", `/nameLists/${index}/join`);
		quoteRefusals(list.quote, `/nameLists/${index}/quote`, refuse);
	});
	const wordList = (name, pointer) => {
		if (!words.has(name)) refuse("completion-list-undeclared", pointer);
	};
	const nameList = (name, pointer) => {
		if (name !== void 0 && !names.has(name)) refuse("completion-list-undeclared", pointer);
	};
	const stateNames = new Set(tokenizer.states.map((state) => state.name));
	const pushed = new Set(tokenizer.states.flatMap((state) => state.rules.flatMap((rule) => rule.push ?? [])));
	data.positions?.forEach((position, index) => {
		const at = `/positions/${index}`;
		position.states.forEach((state, stateIndex) => {
			const pointer = `${at}/states/${stateIndex}`;
			if (!stateNames.has(state)) refuse("completion-state-undeclared", pointer);
			else if (pushed.has(state)) refuse("completion-state-shape", pointer);
		});
		position.typed.open.forEach((state, stateIndex) => {
			const pointer = `${at}/typed/open/${stateIndex}`;
			if (!stateNames.has(state)) refuse("completion-state-undeclared", pointer);
			else if (!pushed.has(state)) refuse("completion-state-shape", pointer);
		});
		position.offers.forEach((offer, offerIndex) => {
			const pointer = `${at}/offers/${offerIndex}`;
			if ("words" in offer) wordList(offer.words, `${pointer}/words`);
			else if ("names" in offer) nameList(offer.names, `${pointer}/names`);
			else {
				nameList(offer.columns.of, `${pointer}/columns/of`);
				quoteRefusals(offer.columns.quote, `${pointer}/columns/quote`, refuse);
			}
		});
	});
	data.arguments.forEach((argument, index) => {
		argument.offers.forEach((offer, offerIndex) => {
			const pointer = `/arguments/${index}/offers/${offerIndex}`;
			if ("words" in offer) wordList(offer.words, `${pointer}/words`);
			else nameList(offer.names, `${pointer}/names`);
		});
	});
	const line = data.commandLine;
	if (line !== void 0) {
		wordList(line.starts, "/commandLine/starts");
		const flagRefusals = (flags, at) => {
			const named = /* @__PURE__ */ new Set();
			flags.forEach((flag, index) => {
				const pointer = `${at}/${index}`;
				if (named.has(flag.name)) refuse("completion-command-duplicate", `${pointer}/name`);
				named.add(flag.name);
				if (flag.values !== void 0 && flag.names !== void 0) refuse("completion-flag-value-shape", pointer);
				else if (!flag.takesValue) {
					if (flag.values !== void 0) refuse("completion-flag-value-shape", `${pointer}/values`);
					if (flag.names !== void 0) refuse("completion-flag-value-shape", `${pointer}/names`);
				}
				nameList(flag.names, `${pointer}/names`);
			});
		};
		line.commands.forEach((command, index) => {
			const at = `/commandLine/commands/${index}`;
			const begins = (longer, shorter) => shorter.every((word, position) => longer[position] === word);
			if (line.commands.slice(0, index).some(({ path }) => begins(command.path, path) || begins(path, command.path))) refuse("completion-command-duplicate", `${at}/path`);
			flagRefusals(command.flags, `${at}/flags`);
			nameList(command.positional, `${at}/positional`);
		});
		flagRefusals(line.globalFlags, "/commandLine/globalFlags");
	}
	return refusals;
}
/** The refusals of a delimited quote's escapes, at `at`, the quote's pointer; shell-word quoting has none. */
function quoteRefusals(quote, at, refuse) {
	if (quote === "shell-word") return;
	const escaped = /* @__PURE__ */ new Set();
	quote.escapes.forEach((escape, index) => {
		const pointer = `${at}/escapes/${index}`;
		const writtenByAnother = quote.escapes.some((other, otherIndex) => otherIndex !== index && other.as.includes(escape.of));
		if (escaped.has(escape.of)) refuse("completion-escape-twice", pointer);
		else if (escape.of !== quote.close && escape.of !== "\n" && !writtenByAnother) refuse("completion-escape-twice", `${pointer}/of`);
		escaped.add(escape.of);
	});
}

export { COMPLETION_MAX_BYTES, CompletionDataError, completionRefusals, composeCompletionData };