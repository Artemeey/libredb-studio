import { canonicalJsonText } from "./canonical-json-bb889a10.js";
import { ParenthesisedRuns, findCodeWord, indexCodeWords, readLeadingKeyword, readSqlSpan, readSqlWord } from "./statement-splitter-b03d2729.js";
import "./sql-writing-f3954964.js";

// src/sql/column-types.ts
/**
* Collects the declared types of one result, dropping the columns that declared none.
*
* Returns a spreadable object rather than a map, because the convention is to omit
* `columnTypes` ENTIRELY when it would be empty, so a consumer can decide from the
* field's presence alone. A provider maps its driver's answer to pairs of a column name
* and its declared type, and spreads what this returns into its result.
*
* `Object.fromEntries` rather than assignment into a literal: a column name is
* arbitrary SQL output, and `columnTypes["__proto__"] = t` on an object literal
* REPLACES the prototype instead of adding a property (measured in bun 1.3.14), which
* would leave the key absent for every consumer that asks with `Object.hasOwn`.
*/
function declaredColumnTypes(pairs) {
	const declared = /* @__PURE__ */ new Map();
	for (const [name, type] of pairs) if (type !== void 0) declared.set(name, type);
	return declared.size > 0 ? { columnTypes: Object.fromEntries(declared) } : {};
}

// src/sql/confirm-forms.ts
/** The code word after `from`, past whitespace and comments, or `null` when the next code is not a word. */
function nextCodeWord(text, from, grammar) {
	let i = from;
	for (;;) {
		const span = readSqlSpan(text, i, grammar);
		if (span === null || span.kind !== "whitespace" && span.kind !== "line-comment" && span.kind !== "block-comment") break;
		i = span.end;
	}
	const found = readSqlWord(text, i);
	return found === null ? null : {
		word: found.text,
		end: found.end
	};
}
function formNode() {
	return {
		ends: false,
		whens: [],
		next: /* @__PURE__ */ new Map()
	};
}
/** The node `words` lead to from `root`, made where missing. */
function nodeOf(root, words) {
	let node = root;
	for (const word of words) {
		const key = word.toUpperCase();
		let child = node.next.get(key);
		if (child === void 0) {
			child = formNode();
			node.next.set(key, child);
		}
		node = child;
	}
	return node;
}
function isSequence(form) {
	return Array.isArray(form);
}
/** `grammar`'s forms compiled into one record, built anew at each call: every list in it is its own. */
function compileConfirmForms(grammar) {
	const operating = formNode();
	for (const form of grammar.confirmForms ?? []) nodeOf(operating, form).ends = true;
	for (const form of grammar.confirmFormsWhen ?? []) nodeOf(operating, form.form).whens.push(form.when.toUpperCase());
	const exempt = formNode();
	for (const form of grammar.confirmExemptForms ?? []) nodeOf(exempt, form).ends = true;
	const codeSequences = formNode();
	const quotedCalls = /* @__PURE__ */ new Set();
	const codeForms = [];
	const words = /* @__PURE__ */ new Set([...operating.next.keys()]);
	const prefixes = /* @__PURE__ */ new Set();
	let quotedIdentifiers = false;
	for (const form of grammar.confirmFormsWhen ?? []) words.add(form.when.toUpperCase());
	for (const form of grammar.confirmCodeForms ?? []) if (isSequence(form)) {
		nodeOf(codeSequences, form).ends = true;
		words.add(form[0].toUpperCase());
	} else if ("prefix" in form) {
		codeForms.push({ prefix: form.prefix.toUpperCase() });
		prefixes.add(form.prefix.toUpperCase());
		quotedIdentifiers = true;
	} else if ("wordThenLiteral" in form) {
		codeForms.push({ wordThenLiteral: form.wordThenLiteral.toUpperCase() });
		words.add(form.wordThenLiteral.toUpperCase());
	} else if ("wordThenBody" in form) {
		codeForms.push({ wordThenBody: form.wordThenBody.toUpperCase() });
		words.add(form.wordThenBody.toUpperCase());
	} else if ("quotedCall" in form) {
		quotedCalls.add(form.quotedCall.toLowerCase());
		quotedIdentifiers = true;
	} else if ("computedCall" in form) {
		codeForms.push({ computedCall: form.computedCall.toUpperCase() });
		words.add(form.computedCall.toUpperCase());
	} else codeForms.push(form);
	return {
		operating,
		exempt,
		codeSequences,
		quotedCalls,
		codeForms,
		query: {
			words,
			prefixes: [...prefixes],
			quotedIdentifiers
		}
	};
}
/**
* Whether a form of `tree` operates at the code word `first` that ends at `end`: its other words follow, and a
* `confirmFormsWhen` form's `when` word is in the code after `end`. That word is looked for with `findCodeWord`, from
* `end` itself, which can be a position the walk of `indexCodeWords` does not stand on: the end of a keyword read past
* a `#` comment the dialect does not have.
*/
function formOperates(tree, first, text, end, grammar) {
	let node = tree.next.get(first);
	let at = end;
	while (node !== void 0) {
		if (node.ends) return true;
		if (node.whens.some((when) => findCodeWord(text, when, end, grammar) !== null)) return true;
		const next = nextCodeWord(text, at, grammar);
		if (next === null) return false;
		node = node.next.get(next.word);
		at = next.end;
	}
	return false;
}
/**
* Whether a form of `tree` appears anywhere in the code of `text`, read from `code`, which has to know every first word
* of `tree` and every `when` word: the form's other words follow a code occurrence of its first word, and a
* `confirmFormsWhen` form's `when` word is in the code after that occurrence.
*
* Only a `confirmFormsWhen` form's first occurrence is asked about its `when` word: every later occurrence ends further
* along the same walk, so a `when` word missing after the first is missing after them too.
*/
function formInCode(tree, text, grammar, code) {
	const decided = /* @__PURE__ */ new Set();
	for (const [first, start] of tree.next) for (const found of code.occurrences(first)) {
		let node = start;
		let at = found.end;
		while (node !== void 0) {
			if (node.ends) return true;
			if (node.whens.length > 0 && !decided.has(node)) {
				decided.add(node);
				if (node.whens.some((when) => code.find(when, found.end) !== null)) return true;
			}
			const next = nextCodeWord(text, at, grammar);
			if (next === null) break;
			node = node.next.get(next.word);
			at = next.end;
		}
	}
	return false;
}
/** The index of the `(` that the next code after `from` is, past whitespace and comments, or -1 when it is none. */
function callOpenAt(text, from, grammar) {
	let i = from;
	for (let span = readSqlSpan(text, i, grammar); span !== null; span = readSqlSpan(text, i, grammar)) {
		if (span.kind !== "whitespace" && span.kind !== "line-comment" && span.kind !== "block-comment") return -1;
		i = span.end;
	}
	return text[i] === "(" ? i : -1;
}
/** Whether the next code after `from`, past whitespace and comments, is `(`. */
function callFollows(text, from, grammar) {
	return callOpenAt(text, from, grammar) !== -1;
}
/**
* Whether a code word of `text` starts with `target`, an upper-cased prefix, compared case-insensitively, or a quoted
* name called as a function does, compared exactly: a quoted upper-case name resolves as the bare one, and a quoted
* name is case-sensitive, so `"SYSTEM$WAIT"(10)` is the bare call and `"system$wait"(10)` is another function.
*/
function prefixInCode(text, target, grammar, code) {
	return code.startsWith(target) || code.quotedIdentifiers().some((name) => text.slice(name.start + 1, name.end - 1).startsWith(target) && callFollows(text, name.end, grammar));
}
/**
* Whether the next code after `from`, past whitespace and comments, opens a string literal: a `string` span (a raw
* string included) or a run opened by `"`, which one shipped dialect reads as a string unless two of its ANSI settings
* are both on. A dollar-quoted run, a backtick name, a `(` or a word does not count.
*/
function literalFollows(text, from, grammar) {
	let i = from;
	for (let span = readSqlSpan(text, i, grammar); span !== null; span = readSqlSpan(text, i, grammar)) {
		if (span.kind === "string") return true;
		if (span.kind === "quoted-identifier") return text[i] === "\"";
		if (span.kind !== "whitespace" && span.kind !== "line-comment" && span.kind !== "block-comment") return false;
		i = span.end;
	}
	return false;
}
/**
* Whether the next code after `from`, past whitespace and comments, opens a routine body: a string literal or a
* dollar-quoted run, the two forms a `DO` block's code is written in. A word, a quoted name or a `(` does not.
*/
function bodyFollows(text, from, grammar) {
	let i = from;
	for (let span = readSqlSpan(text, i, grammar); span !== null; span = readSqlSpan(text, i, grammar)) {
		if (span.kind === "string" || span.kind === "dollar-string") return true;
		if (span.kind !== "whitespace" && span.kind !== "line-comment" && span.kind !== "block-comment") return false;
		i = span.end;
	}
	return false;
}
/**
* Whether a code occurrence of `word`, upper-cased, is followed by what `follows` looks for (`literalFollows`,
* `bodyFollows`).
*/
function wordThenInCode(text, word, follows, grammar, code) {
	return code.occurrences(word).some((found) => follows(text, found.end, grammar));
}
/**
* Whether a closed quoted name whose text is one of `names`, lower-cased, compared without case, is called: a `(`
* follows it past whitespace and comments. An engine that resolves a function name without case, quoted or not, reads
* `` `Reflect`(1) `` as a call of `reflect`.
*/
function quotedCallInCode(text, names, grammar, code) {
	return code.quotedIdentifiers().some((quoted) => names.has(text.slice(quoted.start + 1, quoted.end - 1).toLowerCase()) && callFollows(text, quoted.end, grammar));
}
/**
* Whether a code occurrence of `word`, upper-cased, is followed, past whitespace and comments, by a parenthesised run
* and then a `(`: a call whose function name the run computes, as `IDENTIFIER('f')(1)` is, which the gate
* cannot read. Literals, quoted names and comments inside the run are read whole, so a `)` written in one closes
* nothing. Where each run closes is remembered, so a run nested in another one's is crossed once.
*/
function computedCallInCode(text, word, grammar, code) {
	let runs;
	return code.occurrences(word).some((found) => {
		const open = callOpenAt(text, found.end, grammar);
		if (open === -1) return false;
		runs ??= new ParenthesisedRuns(text, grammar, "characters");
		const end = runs.closeOf(open);
		return end !== -1 && callFollows(text, end, grammar);
	});
}
/**
* Whether a dollar-quoted run (`$$...$$`, `$tag$...$tag$`) opens at a code position of `text`, the span reader asked at
* each character as `hasUnterminatedSpan` asks it: where a dialect's names hold no `$`, a `$$` right after a name's
* letters opens a run there too. A run that never closes counts as well.
*/
function dollarQuotedInCode(text, grammar) {
	let i = 0;
	while (i < text.length) {
		const span = readSqlSpan(text, i, grammar);
		if (span === null) i++;
		else if (span.kind === "dollar-string") return true;
		else i = span.end;
	}
	return false;
}
/** Whether `form`, cased as `ConfirmForms` holds it, appears in the code of `text`. */
function codeFormInText(text, form, grammar, code) {
	if ("prefix" in form) return prefixInCode(text, form.prefix, grammar, code);
	if ("wordThenLiteral" in form) return wordThenInCode(text, form.wordThenLiteral, literalFollows, grammar, code);
	if ("wordThenBody" in form) return wordThenInCode(text, form.wordThenBody, bodyFollows, grammar, code);
	if ("computedCall" in form) return computedCallInCode(text, form.computedCall, grammar, code);
	return dollarQuotedInCode(text, grammar);
}
/**
* Whether any of `grammar`'s `confirmCodeForms` appears in the code of `text`; a grammar without them has none. `forms`
* is `grammar`'s compiled forms and `code` the text's code words as `indexCodeWords` read them for a query that holds
* `forms.query`, which a caller that already holds them passes rather than have them built again.
*/
function hasConfirmCodeForm(text, grammar, forms = compileConfirmForms(grammar), code = indexCodeWords(text, forms.query, grammar)) {
	if (formInCode(forms.codeSequences, text, grammar, code)) return true;
	if (forms.quotedCalls.size > 0 && quotedCallInCode(text, forms.quotedCalls, grammar, code)) return true;
	return forms.codeForms.some((form) => codeFormInText(text, form, grammar, code));
}

// src/sql/grammar-facts.ts
/**
* The reading each grammar fact a declaration must state has where `SqlGrammar` may leave it out: a declaration
* states the fact at this reading, and the compiler leaves it out, as the readers default it. The three facts whose
* absence is a reading no value of their type gives are null here. The script's `terminatedStatements` is left out
* where it is empty, beside these. The four confirmation form lists, the executing keywords and the completion
* words, which a declaration leaves out where it adds none, compile left out as stated at these readings; the module imports nothing outside its
* directory, so it keeps its own readings, and a test holds each equal to the manifest's table of absent readings.
*/
/** The completion words of a grammar that adds none: both lists empty. */
const NO_COMPLETION_WORDS = Object.freeze({
	keywords: Object.freeze([]),
	functions: Object.freeze([])
});
const ABSENT_READINGS = Object.freeze({
	tripleQuotedStrings: false,
	backtickBackslashEscapes: false,
	dollarTags: true,
	doubleQuoteBackslashEscapes: null,
	singleQuoteBackslashEscapes: null,
	rawStrings: false,
	hintsAreCode: false,
	lineCommentBackslashContinues: false,
	lineCommentEndsAtCarriageReturn: false,
	nonNumericRowBounds: Object.freeze([]),
	confirmForms: Object.freeze([]),
	confirmCodeForms: Object.freeze([]),
	confirmFormsWhen: Object.freeze([]),
	confirmExemptForms: Object.freeze([]),
	executingKeywords: Object.freeze([]),
	formatterLanguage: "postgresql",
	completionWords: NO_COMPLETION_WORDS,
	confirmConfigKeys: null,
	explainExecutesWithAnalyze: false
});
/**
* Whether `value`, the fact `fact` as a declaration states it, is the reading its absence has. Both are data the JSON
* of a declaration holds, so their canonical text is compared (./canonical-json.ts): a record whatever its member
* order, since Studio's browser catalog is that text parsed back with every record's members sorted, and a list in its
* order.
*/
function atAbsentReading(fact, value) {
	return Object.hasOwn(ABSENT_READINGS, fact) && canonicalJsonText(value, "grammar fact") === canonicalJsonText(ABSENT_READINGS[fact], "grammar fact");
}
/**
* `value`, a fact as a declaration states it, as a value the grammar may hold: a list or a record copied into a fresh
* frozen one, through every list and record it holds, and anything else as it is. So a composed grammar shares nothing
* writable with the facts it was read from, and a function Studio hands the grammar to can write into no list the
* confirmation gate reads. A fact is JSON data a manifest states, so it holds no cycle; a `RegExp` is no fact (the
* trailing limit clauses are compiled by `clausesOf`), and is left as it is, since a frozen one cannot move its
* `lastIndex`.
*/
function frozenFact(value) {
	if (Array.isArray(value)) return Object.freeze(value.map((item) => frozenFact(item)));
	if (typeof value === "object" && value !== null && !(value instanceof RegExp)) return Object.freeze(Object.fromEntries(Object.entries(value).map(([key, item]) => [key, frozenFact(item)])));
	return value;
}
/** A declared script as the grammar reads it: its `terminatedStatements` left out where it is empty, frozen. */
function scriptOf(script) {
	const { blocks, separatorLine, unit, terminatedStatements } = script;
	return frozenFact({
		blocks,
		separatorLine,
		unit,
		...terminatedStatements.length === 0 ? {} : { terminatedStatements }
	});
}
/** The declared trailing limit clauses, each compiled from its source and flags, in a frozen list. */
function clausesOf(clauses) {
	return Object.freeze(clauses.map(({ source, flags }) => new RegExp(source, flags)));
}
/**
* Completion words a declaration states, with the list it leaves out at its absent reading, so a reader of the
* compiled words reads both lists.
*/
function completionWordsOf(words) {
	return frozenFact({
		keywords: words.keywords ?? NO_COMPLETION_WORDS.keywords,
		functions: words.functions ?? NO_COMPLETION_WORDS.functions
	});
}
/**
* The grammar `facts` declare, in their member order: each fact at the reading its absence has left out, the script
* and the clauses read by `scriptOf` and `clausesOf`, completion words with both lists (`completionWordsOf`), and every
* other fact as declared; a fact the declaration leaves out is left out. The grammar is frozen through every list and
* record it holds, each a fresh copy (`frozenFact`), so it shares nothing writable with `facts`. The facts are `GrammarFacts`, one
* member per member of `SqlGrammar`, so the record built here is a `SqlGrammar`.
*
* @throws {SyntaxError} From the `RegExp` constructor, for a trailing limit clause whose source and flags do not
* compile; the manifest validator refuses such a clause before a package's facts reach here.
*/
function grammarFromFacts(facts) {
	const grammar = {};
	for (const [fact, value] of Object.entries(facts)) if (fact === "script") grammar.script = scriptOf(facts.script);
	else if (fact === "trailingLimitClauses") grammar.trailingLimitClauses = clausesOf(facts.trailingLimitClauses);
	else if (fact === "completionWords" && facts.completionWords !== void 0) {
		const words = completionWordsOf(facts.completionWords);
		if (!atAbsentReading(fact, words)) grammar.completionWords = words;
	} else if (!atAbsentReading(fact, value)) grammar[fact] = frozenFact(value);
	return Object.freeze(grammar);
}

// src/sql/select-prefix.ts
/**
* Statements that write. Used only to keep a dialect whose plan statement EXECUTES what it plans from executing one:
* see `hasDataModifyingStatement`.
*
* These four and no others, because the list only has to cover what can ride inside a `WITH`. Both halves of that were
* measured rather than assumed, as the reader that needs the screen records:
*
* - `MERGE` belongs here. It is a real carrier, not a defensive guess: a plan of a `WITH` whose body is a `MERGE ...
*   RETURNING` really inserted the row.
* - `TRUNCATE` does NOT belong here, and its absence is deliberate. It cannot be a carrier at all, since
*   `WITH t AS (TRUNCATE probe) SELECT 1` is a *syntax* error, and a statement that leads with it is already refused by
*   `classifySelectPrefix`, which only ever answers for `SELECT` or `WITH`. Same for `CREATE`, `DROP` and `ALTER`.
*
* Flat, with no nested quantifier, so it carries none of the backtracking risk the trivia pattern of
* `./leading-keyword.ts` used to carry: the three measured failures that reader still records, and the reason it is a
* scanner now.
*/
const DATA_MODIFYING = /\b(?:INSERT|UPDATE|DELETE|MERGE)\b/i;
/**
* The keyword this statement leads with, or `null` if it leads with neither.
*
* `null` is the "not explainable" answer a plan reader turns into a declined plan. A comment on its own is `null`: a
* comment is not a statement. So is any other leading keyword: `readLeadingKeyword` reports what it finds, and only
* these two are explainable.
*
* `grammar` is optional because for most readers the reading cannot cost more than a refused plan, and omitting it
* keeps the dialect-less reading. A reader whose plan statement EXECUTES what it plans must pass it: that path skips
* the confirmation gate (a plan request is not a dangerous-query check), and where block comments NEST, a flat reading
* of `/* a /* b *\/ SELECT 1 *\/ DELETE FROM users` classifies it as a `SELECT` and the plan really deletes the rows. A
* reader may pass it for the honest classification alone, where its plan only describes (#300).
*/
function classifySelectPrefix(sql, grammar) {
	const leading = readLeadingKeyword(sql, grammar)?.keyword;
	if (leading === "SELECT") return "select";
	if (leading === "WITH") return "with";
	return null;
}
/**
* Does this statement contain a writing keyword anywhere?
*
* For a dialect whose plan statement *executes* what it plans. A data-modifying CTE is a write wearing a `WITH`, so
* planning one there performs it:
*
*     EXPLAIN (ANALYZE, ...)
*       WITH t AS (INSERT INTO probe(id) VALUES (42) RETURNING id) SELECT * FROM t
*
*     -> the row is really inserted. 0 rows before, 1 row after "only explaining".
*
* So a `WITH` is only explainable there when nothing in it writes. This errs toward refusing:
* `WITH t AS (SELECT 'insert') SELECT ...` is declined even though it is harmless, which costs a refused plan, while the
* other direction would perform a write the user only asked to see. It cannot miss a real one where the dialect, as the
* reader that calls it records, refuses a data-modifying CTE anywhere but the top level: there is then nowhere for such
* a statement to hide behind a leading `SELECT`.
*
* That last point is why the guard is scoped to the `with` case in the caller rather than applied to every statement: a
* statement leading with `SELECT` cannot carry one, so screening those too would only refuse a plan to queries that
* merely mention a keyword: `SELECT 'insert'` is planned and must stay so. The write a `SELECT` does carry itself, its
* own `INTO`, is `readSelectInto`'s to find (`./operative-keyword.ts`), and the caller asks it for both.
*/
function hasDataModifyingStatement(sql) {
	return DATA_MODIFYING.test(sql);
}

export { classifySelectPrefix, compileConfirmForms, declaredColumnTypes, formInCode, formOperates, grammarFromFacts, hasConfirmCodeForm, hasDataModifyingStatement };