// src/sql/grammar.ts
/**
* What a call that names no dialect gets.
*
* Deliberately today's reading rather than a stricter "report undeterminable
* wherever the dialects disagree". The strict default is the more honest one in
* the abstract, but every fixture written for #275, #280, #287, #291 and #294
* calls these readers without a dialect, and rewriting the meaning of that whole
* suite in the same change that introduces the channel would leave nothing
* pinning the old behaviour. Pinned by its own tests instead, so it is a decision
* rather than an accident.
*
* Frozen to its leaves, so no module that imports it changes it for another: many grammar rows hold this record,
* its `script` or its `trailingLimitClauses` by identity, and an assignment to one of them throws a TypeError.
*/
const DEFAULT_SQL_GRAMMAR = Object.freeze({
	hash: "comment-unless-operator",
	bracket: "quoted-identifier",
	blockComment: "flat",
	alternateQuoting: false,
	doubleSlashComment: false,
	backslashAlwaysEscapes: false,
	script: Object.freeze({
		blocks: "none",
		separatorLine: null,
		unit: "statement"
	}),
	trailingLimitClauses: Object.freeze([])
});
/**
* Whether a `#` run this grammar read as a comment might be code in the dialect
* actually meant.
*
* `src/lib/sql/statement-end.ts` asks, because it decides whether the statement may be CUT
* there, and cutting on the wrong reading emits `SELECT * FROM LIMIT 500 #tmp`.
* Only the compatibility default is ambiguous: the other two readings ARE the
* dialect's answer, so there is nothing left to be wrong about.
*/
function hashRunIsAmbiguous(grammar) {
	return grammar.hash === "comment-unless-operator";
}

// src/sql/spans.ts
/**
* Where the non-code runs of a SQL statement are: trivia and literals.
*
* Studio's SQL readers in its src/lib/sql/ read every statement through this module, which lived there until it
* moved into the SDK whole, so a provider package reads a statement with the same code; a reader this prose names by
* file name alone is one of those, or one that moved from there into this directory beside this module.
*
* Every one of those readers that has to answer a question about a statement's
* STRUCTURE - where its CTE list ends, where its text ends, where it splits -
* first has to know which characters are code. A paren written inside a comment,
* a semicolon inside a string and a keyword inside a quoted identifier all look
* like code to a reader that only sees characters, and each one has already cost
* this project a bug (#275, #280, #287).
*
* This is deliberately a character scanner rather than a regex. The regex shape
* for the same job backtracks catastrophically over parenthesised bodies and
* comment runs: `leading-keyword.ts` records three measured failures in its
* predecessors (quadratic 958ms, quadratic 852ms, and exponential 634ms on a
* FORTY-NINE character input, the last found by CodeQL), and
* `src/lib/db/utils/query-limiter.ts` hand-writes its semicolon strip for the same
* reason. A scanner that advances one span at a time cannot backtrack at all.
*
* `statement-splitter.ts` used to inline the same scan - wound together with the
* line counting it needs, and knowing none of the dialect facts below - and the
* argument for leaving it alone was that the divergences only ever cost a fragment
* its row bound. That argument was wrong about the direction: `/api/db/multi-query`
* RUNS each fragment the splitter returns, so a boundary this module does not see is
* a statement the operator never wrote. It reads through here now, with the caller's
* grammar (S1), which is why the list of readers deliberately left alone is down to
* one:
*
* - `preprocessSql` in `alias-extractor.ts` blanks literals with a regex that honours
*   BACKSLASH escapes, which this module reports as undeterminable instead unless
*   the grammar declares `backslashAlwaysEscapes` (see `readQuoted`). Its comment strip knows `--` and the block form
*   and no dialect at all, so it does not know `//` either. Its job is autocomplete,
*   where a wrong alias costs a suggestion; here a wrong literal boundary costs a
*   bound on a write - or, at the splitter, a fragment that gets executed.
*
* This module is what every reader builds on now, new or not, so the count does not
* grow - and a dialect fact added here reaches all of them at once. `//` is the
* worked example: it was missing, so on three shipped engines the
* splitter cut `SELECT … // note; DROP …` into a read and a bare DROP out of text
* every one of those servers reads as ONE statement (measured 2026-08-25). One field
* on the grammar record fixed the splitter, the confirmation gate, the row limiter
* and the statement-end reader together.
*
* Where the dialects genuinely disagree about a character, the reading comes from
* the caller's grammar record (`grammar.ts`) rather than from this file taking one
* engine's side. A call that names no dialect keeps the reading this module had
* before the record existed.
*/
/**
* The grammar facts the span reader reads, in `SqlGrammar`'s member order: the six every grammar states and the nine
* it may leave out, whose absence is a reading of its own. `readSqlSpan` is typed over exactly these
* (`SqlSpanGrammar`), so a fact it read outside the list would fail the typecheck.
*
* They are also the record a reader in another process is handed as data, since every one is a boolean or a string
* and a whole grammar is not JSON (its trailing limit clauses are regular expressions): the VS Code Results webview
* reads a result's order under them (`hasResultOrder` in src/lib/sql/result-order.ts) from the open answer of the connection
* whose rows it shows.
*/
const SPAN_GRAMMAR_FACTS = Object.freeze([
	"hash",
	"bracket",
	"blockComment",
	"alternateQuoting",
	"doubleSlashComment",
	"backslashAlwaysEscapes",
	"tripleQuotedStrings",
	"backtickBackslashEscapes",
	"dollarTags",
	"doubleQuoteBackslashEscapes",
	"singleQuoteBackslashEscapes",
	"rawStrings",
	"hintsAreCode",
	"lineCommentBackslashContinues",
	"lineCommentEndsAtCarriageReturn"
]);
/**
* The span facts `grammar` states, in `SPAN_GRAMMAR_FACTS`' order, each as stated, frozen: a fact `grammar` leaves out
* stays out, since its absence is the reading the span reader gives it. The record survives JSON unchanged.
*/
function spanGrammarOf(grammar) {
	const span = {};
	for (const fact of SPAN_GRAMMAR_FACTS) if (Object.hasOwn(grammar, fact)) span[fact] = grammar[fact];
	return Object.freeze(span);
}
/** Whitespace as SQL counts it - the same set `String.prototype.trim` removes. */
function isWhitespace(ch) {
	return ch === " " || ch === "	" || ch === "\n" || ch === "\r" || ch === "\f" || ch === "\v";
}
/** The characters that turn a `#` into a jsonb or geometric operator rather than a comment. */
function isHashOperatorTail(ch) {
	return ch === ">" || ch === "-" || ch === "#";
}
/**
* Whether a line comment opens at `index`.
*
* `--` opens one in every dialect here and needs no grammar. The other two forms
* are the grammar record's answers, and they are asked in different shapes because
* the questions differ:
*
* - `#` is a DISAGREEMENT about one character. Some dialects open a comment on any
*   `#`, others open none, and a caller
*   that named no dialect keeps the hybrid reading this module used to apply to
*   everyone (see `DEFAULT_SQL_GRAMMAR`).
* - `//` is a form only the dialects that declare `doubleSlashComment` HAVE. Others
*   refuse the characters where they stand, and one reads them as an operator name
*   (measured, and that engine's package states the refusal), so
*   reading the run there would hide the rest of a line the server does not.
*
* A single `/` is never a run under any grammar: it is division everywhere, and the
* `/*` opener is read after this by the block-comment branch, which is what keeps
* the two slash forms from taking each other's text.
*/
function opensLineComment(sql, index, grammar) {
	const ch = sql[index];
	if (ch === "-") return sql[index + 1] === "-";
	if (ch === "/") return grammar.doubleSlashComment && sql[index + 1] === "/";
	if (ch !== "#") return false;
	if (grammar.hash === "code") return false;
	if (grammar.hash === "comment") return true;
	return !isHashOperatorTail(sql[index + 1]);
}
/**
* The identifier alphabet, shared with `operative-keyword.ts` so the two readers
* in one walk cannot disagree about what a name is.
*
* Deliberately not `\w`: an ASCII-only alphabet fails on ordinary localized names
* (`WITH müşteri AS (SELECT 1) SELECT * FROM müşteri` is a plain read-only CTE),
* and every name a reader cannot read costs its statement a bound. `$` is legal
* inside identifiers in some dialects, or after the first character, but it
* is left OUT of these classes because it also closes a dollar-quote tag; the
* caller that wants it adds it.
*/
const IDENTIFIER_START = /[\p{L}\p{Nl}_]/u;
const IDENTIFIER_PART = /[\p{L}\p{N}\p{Mn}\p{Pc}]/u;
/** Whether the delimiter at `at` is preceded by an odd number of backslashes. */
function hasOddBackslashRunBefore(sql, from, at) {
	let backslashes = 0;
	let i = at - 1;
	while (i > from && sql[i] === "\\") {
		backslashes++;
		i--;
	}
	return backslashes % 2 === 1;
}
/**
* A quoted run (`'…'`, `"…"`, `` `…` ``) where the delimiter is escaped by
* doubling it.
*
* For `'` and `"`, a preceding backslash MIGHT also escape the delimiter.
* Whether it does is a dialect setting rather than a property of the
* text - one dialect escapes with backslashes by default, another does not unless the
* literal is written `E'…'` - and the two readings put the end of the string in
* different places, which then moves the end of every construct around it. So a
* delimiter behind an odd backslash run is reported as UNDETERMINABLE instead of
* guessed: `WITH t AS (SELECT '\') SELECT ') DELETE FROM users` reads as a SELECT
* under one dialect and a DELETE under the other, and guessing the first would
* append a bound to a DELETE. The callers that REWRITE a statement decline to,
* so the cost there is at most an unbounded read.
*
* Since #297 it costs one thing more, and this rule is where the cost is largest:
* the confirmation gate asks about text it cannot resolve rather than staying
* silent, and `\'` is a dialect's own escape for an apostrophe, so an everyday read
* (`… WHERE name = 'O\'Brien'`) prompts on every execute. Naming the dialect does
* not narrow it where a session setting can turn the escape off: `grammar.ts`
* carries the fact as `backslashAlwaysEscapes`, and such a dialect declares it false,
* because the setting changes its reading per session.
*
* `backslash` says which of three readings applies: `"never"` (a backslash is an
* ordinary character), `"ambiguous"` (the undeterminable rule above) and
* `"escapes"`, for a dialect that declares the fact, where a backslash and the
* character after it are one escaped pair. That last reading leaves no second one
* to disagree with, so `'it\'s'` ends where the server ends it, and a lone
* backslash at the end of the text leaves the run unterminated. So does a
* backslash immediately before a line feed: one shipped engine's string token is
* `'([^'\\]|\\.|'')*'`, whose `.` excludes a line feed, so the server
* rejects that text, and the guard refuses it first. A backslash before a
* carriage return is still a pair, since `.` matches one.
*/
/**
* A `[…]` quoted identifier, whose closing bracket is escaped by doubling.
*
* Separate from `readQuoted` because that reader's delimiter opens and closes the
* span, and reusing it would read `[` as the closer too. No dialect gives a
* backslash meaning inside these, so one before the closing bracket is part of the
* name.
*/
function readBracketed(sql, index) {
	let i = index + 1;
	while (i < sql.length) {
		if (sql[i] === "]") {
			if (sql[i + 1] === "]") {
				i += 2;
				continue;
			}
			return {
				kind: "quoted-identifier",
				end: i + 1,
				terminated: true
			};
		}
		i++;
	}
	return {
		kind: "quoted-identifier",
		end: sql.length,
		terminated: false
	};
}
/**
* A `[…]` array literal or subscript, which NESTS and escapes nothing.
*
* The other reading of these characters (`readBracketed`) is a name, and the two
* disagree about the same text in both directions, which is why the grammar record
* picks between them rather than one scan trying to serve both: a `]` written
* inside a string ends a NAME (that is the whole point of `[a--b]`) and does not
* end a subscript, and a doubled `]` escapes inside a name and closes a nested
* array. Reaching into `readSqlSpan` for what a run CONTAINS is safe here for the
* same reason it would be wrong there - a subscript's contents are code, a name's
* are characters of the name.
*
* Depth is counted rather than matched, and both brackets are consumed before the
* span reader is asked, so the recursion is exactly one level deep and the scan
* still advances one span or one character at a time - it cannot backtrack.
*/
function readSubscripted(sql, index, grammar) {
	let depth = 0;
	let i = index;
	while (i < sql.length) {
		const ch = sql[i];
		if (ch === "[") {
			depth++;
			i++;
			continue;
		}
		if (ch === "]") {
			depth--;
			i++;
			if (depth === 0) return {
				kind: "subscript",
				end: i,
				terminated: true
			};
			continue;
		}
		const inner = readSqlSpan(sql, i, grammar);
		if (inner !== null) {
			if (!inner.terminated) return {
				kind: "subscript",
				end: sql.length,
				terminated: false
			};
			i = inner.end;
			continue;
		}
		i++;
	}
	return {
		kind: "subscript",
		end: sql.length,
		terminated: false
	};
}
/**
* A block comment under a grammar that NESTS: `/* a /* b *\/ c *\/` is one run.
*
* Depth is counted rather than matched, and both characters of every delimiter are
* consumed before the next look, so `/*\/` is one opener and no closer (the shared
* slash belongs to the opener) and the scan cannot see a delimiter twice. It is a
* single forward pass over the comment, so it stays linear on an adversarial nest -
* the property `leading-keyword.ts` records three measured regex failures for.
*
* Nothing inside a comment is a literal, here or in the engines this reads for: a
* `/*` written inside quotes in comment text is still an opener and a `*\/` inside
* them still closes. Looking for literals in there is the plausible wrong fix - it
* would make `/* it's /* deep *\/ still *\/` unterminated - so a fixture pins it.
*
* A run whose depth never returns to zero is reported undeterminable rather than
* closed at the last delimiter it saw. That is the fail-safe direction this module
* keeps everywhere: it costs the statement its bound (an over-large read) and, since
* #297, a confirmation prompt - where the guess would hide a write behind text the
* reader claimed to have read.
*
* Where `hintsAreCode` holds, a `/*+` inside the run opens no level: the engine refuses a nested comment that starts
* with `/*+`, so those characters are comment text and the first `*\/` after them closes the level it is in.
*/
function readNestedBlockComment(sql, index, hintsAreCode = false) {
	let depth = 0;
	let i = index;
	while (i + 1 < sql.length) {
		if (sql[i] === "/" && sql[i + 1] === "*") {
			if (hintsAreCode && sql[i + 2] === "+") {
				i += 3;
				continue;
			}
			depth++;
			i += 2;
			continue;
		}
		if (sql[i] === "*" && sql[i + 1] === "/") {
			depth--;
			i += 2;
			if (depth === 0) return {
				kind: "block-comment",
				end: i,
				terminated: true
			};
			continue;
		}
		i++;
	}
	return {
		kind: "block-comment",
		end: sql.length,
		terminated: false
	};
}
/**
* The closer the alternate quoting form pairs with an opener, or the opener itself.
*
* From the driver's own SQL tokenizer, which the engine's package cites: the four
* bracket forms close with their partner, and every other delimiter closes with itself.
*/
const ALTERNATE_QUOTE_CLOSERS = {
	"[": "]",
	"{": "}",
	"(": ")",
	"<": ">"
};
/**
* The length of an alternate-quote tag at `index`, or 0 when none opens there.
*
* `q'` and `Q'` open one, and the same form spelled `nq'` / `NQ'` (any case
* mixture) is the national-character-set literal, `nq'#…#'` in the engine's
* own reference. Both are read,
* because the body rules are identical and reading only one of them would leave
* the other's body walked as code, which is the defect this branch exists to fix.
*/
function measureAlternateQuoteTag(sql, index) {
	let i = index;
	if (sql[i] === "n" || sql[i] === "N") i++;
	if (sql[i] !== "q" && sql[i] !== "Q") return 0;
	if (sql[i + 1] !== "'") return 0;
	return i + 2 - index;
}
/**
* An alternate-quoted literal: `q'{it's}'`, `Q'<body>'`, `nq'!body!'`.
*
* The delimiter after the tag opens the body and the matching one FOLLOWED BY a
* quote closes it, which is what lets the body carry apostrophes - and the
* delimiter character itself (`q'{a}b}'` is one literal) - with nothing escaped.
* So there is no doubling rule and no backslash question here: the search is for
* the two characters that end it.
*
* Any character may be the delimiter, which needs no check of its own: the engine
* refuses a whitespace delimiter where this reads a literal - and an opaque span
* moves the reading around it, so such a body can also swallow a `)` or a write
* keyword - but only in text the engine rejects outright, so nothing that reaches a
* server depends on it. Half of a surrogate pair can never match its own closer, so
* that body reads as unterminated: the answer that costs a bound rather than
* misplacing one.
*/
function readAlternateQuoted(sql, index, tagLength) {
	const body = index + tagLength + 1;
	const opener = sql[index + tagLength];
	if (opener === void 0) return {
		kind: "string",
		end: sql.length,
		terminated: false
	};
	const close = sql.indexOf(`${ALTERNATE_QUOTE_CLOSERS[opener] ?? opener}'`, body);
	if (close === -1) return {
		kind: "string",
		end: sql.length,
		terminated: false
	};
	return {
		kind: "string",
		end: close + 2,
		terminated: true
	};
}
/**
* Whether the character before `index` continues a word, i.e. `index` is inside
* one.
*
* Only the alternate-quote tag and the raw-string prefix need this: they are the
* spans that open on an identifier character. The engine's lexer reads a name greedily,
* so `freq'x'` there is a name followed by an ordinary string, and without the
* check the two kinds of SQL reader would disagree about such text as
* well - the ones that read whole words step over the name and never ask here,
* while the ones that walk character by character would ask at its last letter.
* Two readings of one construct is what these readers exist to stop.
*
* For the alternate-quote tag, the driver's tokenizer has no equivalent check
* (it parses a q-string at any `'` preceded by `q`/`Q`), so this is deliberately
* stricter than the driver and closer to the server. What it excludes there is
* text no dialect here accepts, and it excludes it in the safe direction: an
* ordinary string reading, as today. For the raw-string prefix, the engine's lexer
* takes the longest token, so an `r` inside a name belongs to the name and the
* quote after it opens an ordinary escaping literal.
*
* `wholeCodePoint` reads the code point before `index` instead of one UTF-16
* unit, so a letter outside the Basic Multilingual Plane counts as the letter it
* is; the raw-string prefix passes it, and the alternate-quote tag keeps the
* one-unit read.
*/
function continuesWord(sql, index, wholeCodePoint = false) {
	const before = wholeCodePoint ? codePointBefore(sql, index) : sql[index - 1];
	return before !== void 0 && (IDENTIFIER_PART.test(before) || before === "$");
}
/**
* The code point that ends at `index`: a surrogate pair whole, any other code unit alone, `undefined` at the start.
* Read off the two code units rather than by splitting the text before `index` into code points, which allocated an
* array at every `r` of a text under `rawStrings` and was most of the cost of reading one.
*/
function codePointBefore(sql, index) {
	const last = sql.charCodeAt(index - 1);
	if (index >= 2 && last >= 56320 && last <= 57343) {
		const first = sql.charCodeAt(index - 2);
		if (first >= 55296 && first <= 56319) return sql.slice(index - 2, index);
	}
	return sql[index - 1];
}
/**
* A triple-quoted literal (`'''…'''`, `"""…"""`), which runs to the next unescaped triple of the same quote. A backslash
* escapes the character after it, a line feed inside is ordinary text, and a lone or doubled quote does not close it.
*/
function readTripleQuoted(sql, index, quote, kind) {
	const closer = quote.repeat(3);
	let i = index + 3;
	while (i < sql.length) {
		if (sql[i] === "\\") {
			i += 2;
			continue;
		}
		if (sql.startsWith(closer, i)) return {
			kind,
			end: i + 3,
			terminated: true
		};
		i++;
	}
	return {
		kind,
		end: sql.length,
		terminated: false
	};
}
function readQuoted(sql, index, quote, kind, backslash) {
	let i = index + 1;
	while (i < sql.length) {
		if (backslash === "escapes" && sql[i] === "\\") {
			if (sql[i + 1] === "\n") break;
			i += 2;
			continue;
		}
		if (sql[i] === quote) {
			if (backslash === "ambiguous" && hasOddBackslashRunBefore(sql, index, i)) return {
				kind,
				end: sql.length,
				terminated: false
			};
			if (sql[i + 1] === quote) {
				i += 2;
				continue;
			}
			return {
				kind,
				end: i + 1,
				terminated: true
			};
		}
		i++;
	}
	return {
		kind,
		end: sql.length,
		terminated: false
	};
}
/**
* The length of a dollar-quote tag at `index` (`$$`, `$fn$`), or 0
* when this `$` opens no tag.
*
* The tag body follows identifier rules - the same ones names follow, non-ASCII
* included - which is what keeps a positional parameter (`$1`) and a bare `$` out
* of it. A dialect that opts out of the tagged form (`dollarTags: false`) still
* measures here, and `readSqlSpan` reads a tag longer than `$$` as code.
*/
function measureDollarTag(sql, index) {
	let i = index + 1;
	if (sql[i] !== "$") {
		if (i >= sql.length || !IDENTIFIER_START.test(sql[i])) return 0;
		i++;
		while (i < sql.length && IDENTIFIER_PART.test(sql[i])) i++;
		if (sql[i] !== "$") return 0;
	}
	return i + 1 - index;
}
/**
* The trivia or literal run starting at `index`, or `null` when code starts there
* (including when `index` is past the end of the input).
*
* Callers walk a statement by asking at every position: is this a span? If yes,
* jump to `end`; if no, this character is the statement's own code.
*
* `grammar` is the dialect's reading of the characters the engines disagree about.
* Omitting it is a real answer, not a missing one: it means "no dialect was
* named", and the compatibility default applies.
*
* Pass the whole statement, not a suffix of it: the alternate-quote, raw-string and hint
* branches look at the character BEFORE `index` to tell an opener from the tail of a name
* or of a code `*\/`, so a slice that cuts a name in half can answer differently than the
* same text in place. A PREFIX slice is safe, which is what the callers here take (`sql.slice(0, end)`).
*/
function readSqlSpan(sql, index, grammar = DEFAULT_SQL_GRAMMAR) {
	const ch = sql[index];
	if (ch === void 0) return null;
	if (isWhitespace(ch)) {
		let end = index + 1;
		while (end < sql.length && isWhitespace(sql[end])) end++;
		return {
			kind: "whitespace",
			end,
			terminated: true
		};
	}
	if (opensLineComment(sql, index, grammar)) {
		const lineEnd = grammar.lineCommentEndsAtCarriageReturn ? /\r\n?|\n/g : /\n/g;
		lineEnd.lastIndex = index;
		let found = lineEnd.exec(sql);
		while (grammar.lineCommentBackslashContinues && found !== null && found[0] === "\n" && sql[found.index - 1] === "\\") found = lineEnd.exec(sql);
		return {
			kind: "line-comment",
			end: found === null ? sql.length : found.index + found[0].length,
			terminated: true
		};
	}
	if (ch === "/" && sql[index + 1] === "*") {
		if (grammar.hintsAreCode && (sql[index + 2] === "+" || sql[index - 1] === "*")) return null;
		if (grammar.blockComment === "nesting") return readNestedBlockComment(sql, index, grammar.hintsAreCode === true);
		const close = sql.indexOf("*/", index + 2);
		if (close === -1) return {
			kind: "block-comment",
			end: sql.length,
			terminated: false
		};
		return {
			kind: "block-comment",
			end: close + 2,
			terminated: true
		};
	}
	if (grammar.alternateQuoting) {
		const tagLength = measureAlternateQuoteTag(sql, index);
		if (tagLength > 0 && !continuesWord(sql, index)) return readAlternateQuoted(sql, index, tagLength);
	}
	if (grammar.rawStrings && (ch === "r" || ch === "R") && !continuesWord(sql, index, true)) {
		const quote = sql[index + 1];
		if (quote === "'" || quote === "\"") {
			const close = sql.indexOf(quote, index + 2);
			if (close === -1) return {
				kind: "string",
				end: sql.length,
				terminated: false
			};
			return {
				kind: "string",
				end: close + 1,
				terminated: true
			};
		}
	}
	const literalBackslash = grammar.backslashAlwaysEscapes ? "escapes" : "ambiguous";
	if (grammar.tripleQuotedStrings && (ch === "'" || ch === "\"") && sql.startsWith(ch.repeat(3), index)) return readTripleQuoted(sql, index, ch, ch === "'" ? "string" : "quoted-identifier");
	if (ch === "'") return readQuoted(sql, index, "'", "string", grammar.singleQuoteBackslashEscapes === void 0 ? literalBackslash : grammar.singleQuoteBackslashEscapes ? "escapes" : "never");
	if (ch === "\"") {
		let quoteBackslash = literalBackslash;
		if (grammar.doubleQuoteBackslashEscapes !== void 0) quoteBackslash = grammar.doubleQuoteBackslashEscapes ? "escapes" : "never";
		return readQuoted(sql, index, "\"", "quoted-identifier", quoteBackslash);
	}
	if (ch === "`") return readQuoted(sql, index, "`", "quoted-identifier", grammar.backtickBackslashEscapes ? "escapes" : "never");
	if (ch === "[") return grammar.bracket === "subscript" ? readSubscripted(sql, index, grammar) : readBracketed(sql, index);
	if (ch === "$") {
		const tagLength = measureDollarTag(sql, index);
		if (tagLength === 0) return null;
		if (grammar.dollarTags === false && tagLength > 2) return null;
		const tag = sql.slice(index, index + tagLength);
		const close = sql.indexOf(tag, index + tagLength);
		if (close === -1) return {
			kind: "dollar-string",
			end: sql.length,
			terminated: false
		};
		return {
			kind: "dollar-string",
			end: close + tagLength,
			terminated: true
		};
	}
	return null;
}
/**
* Whether this text carries a run that never closes - i.e. whether part of it is
* text no reader over this module can resolve.
*
* Every OTHER reader here consumes `terminated: false` and then throws it away:
* `statement-end.ts` refuses the cut, `words.ts` reports the word it could not see
* as absent, `readSubscripted` above gives up on the bracket. Each is answering a
* question where declining to act is the safe direction, because their mistake
* would be a row bound appended to a write.
*
* The confirmation gate's costs run the other way - silence there is an
* unconfirmed destructive statement, while asking costs a click - so it needs the
* signal itself rather than a reader's response to it (#297). Hence a predicate
* over spans rather than a fourth reader that re-derives it: an unterminated run
* hides whatever is written INSIDE it, and the whole answer is whether one exists.
*
* A scanner for the same reason as the rest of this module: it advances one span
* or one character at a time and cannot backtrack, so it stays linear on the
* pasted-script sizes the execute path sees.
*/
function hasUnterminatedSpan(sql, grammar = DEFAULT_SQL_GRAMMAR) {
	let i = 0;
	while (i < sql.length) {
		const span = readSqlSpan(sql, i, grammar);
		if (span === null) {
			i++;
			continue;
		}
		if (!span.terminated) return true;
		i = span.end;
	}
	return false;
}
/**
* Whether this text carries a line comment that holds a lone carriage return with code after it: a carriage return the
* line feed right after it does not pair with, followed before the comment's line feed by anything but ASCII
* whitespace. Only ASCII whitespace counts as nothing: measured, one shipped engine runs what follows a U+00A0 or
* U+2028 (its package states the reading).
*
* Engines disagree about where such a comment ENDS. Some end it at the carriage return, so what follows is code they
* run; others run it on to the line feed, so what follows is comment text. One connection type can reach servers from
* both groups (a wire-compatible server reached through another engine's connection type ends it elsewhere than that
* engine, as the engine's package states), so no grammar row can settle it, and the caller whose mistake would be a
* write run unconfirmed or a bound written into a comment treats
* the text as ambiguous instead.
*
* The comment is read as running on to the line feed whatever `grammar` declares, which is the reading under which it
* can hold the carriage return at all. That makes the answer the same in both directions: where the grammar ends the
* comment at the carriage return, the two readings part at this same character. Every other span is read
* under `grammar`, so a carriage return inside a literal or a block comment is not counted. A `[` that opens a
* subscript is code, as in `hasCodeCharacter`, so a comment inside the brackets is read too.
*/
function hasLoneCarriageReturnInLineComment(sql, grammar = DEFAULT_SQL_GRAMMAR) {
	const toLineFeed = {
		...grammar,
		lineCommentEndsAtCarriageReturn: false
	};
	const subscripts = grammar.bracket === "subscript";
	let i = 0;
	while (i < sql.length) {
		const span = subscripts && sql[i] === "[" ? null : readSqlSpan(sql, i, toLineFeed);
		if (span === null) {
			i++;
			continue;
		}
		if (span.kind === "line-comment" && /\r(?!\n)[ \t\r\f\v]*[^ \t\r\n\f\v]/.test(sql.slice(i, span.end))) return true;
		i = span.end;
	}
	return false;
}
/**
* Whether a character of `characters` stands at a code position of this text under `grammar`: outside every span
* `readSqlSpan` reads there, with the contents of a subscript read as code. ASCII white space is itself a span, so it
* is never such a character. `characters` is tested against one UTF-16 code unit at a time, and a global or sticky
* class is refused, since its `test` would carry `lastIndex` from one character to the next.
*
* It is the question behind the provider refusals of a character the engine reads differently from Studio's readers,
* such as a Unicode space the engine reads as a space where every reader here sees a code character: a provider
* names the characters it measured and asks this.
*
* Under a row whose `[` opens a subscript, a `[` reads as code without a call to `readSqlSpan`, the one character the
* walk does not hand it: `readSqlSpan` reads a subscript to the matching `]`, or to the end of the text when none
* closes it, and stepping over that span would skip code, while stepping one character into it would read the rest of
* the text again at each nested or unclosed `[`, quadratic in them. Under a row whose `[` opens a name, the name is a
* span like any other quoted name.
*
* @throws {Error} When `characters` is global or sticky.
*/
function hasCodeCharacter(sql, grammar, characters) {
	if (characters.global || characters.sticky) throw new Error(`hasCodeCharacter takes a class that is neither global nor sticky, not ${String(characters)}`);
	const subscripts = grammar.bracket === "subscript";
	let i = 0;
	while (i < sql.length) {
		const span = subscripts && sql[i] === "[" ? null : readSqlSpan(sql, i, grammar);
		if (span !== null) {
			i = span.end;
			continue;
		}
		if (characters.test(sql[i])) return true;
		i++;
	}
	return false;
}

// src/sql/leading-keyword.ts
/**
* Which keyword a SQL statement leads with, ignoring whitespace and comments.
*
* Extracted from the query prefix reader (`./select-prefix.ts`, then Studio's), which asked it to decide whether
* a statement can be wrapped in an EXPLAIN. Studio's `lib/db` needs the same tolerance to
* classify a statement before injecting a LIMIT, where getting it wrong is worse:
* a comment-led SELECT reaches the server unbounded (#275). Neither layer could own
* the primitive - `lib/db` importing from Studio's explain layer inverted the dependency
* direction, and a second copy of the pattern below would eventually lose the
* reasoning attached to it - so it lived in Studio's src/lib/sql, beside the other
* dialect-agnostic SQL-text utilities, with both layers above it, and now lives in
* the provider SDK's sql entry, so a provider package reads with it too. Callers in
* the SDK: the query prefix reader (`./select-prefix.ts`); in Studio: `db/utils/query-limiter`'s statement typing and
* already-bounded probes and the dangerous-query predicate; and the provider packages' own row limiters.
*
* The answer is deliberately NOT checked against a keyword list. Callers
* disagree about the list - the query limiter cares about
* SELECT/INSERT/UPDATE/DELETE/DDL/WITH while `isReadOnlyQuery` also counts SHOW,
* DESCRIBE, EXPLAIN and PRAGMA - so this reports whichever word leads and leaves
* the vocabulary to the caller.
*/
/**
* Whether a span is trivia the keyword can sit behind.
*
* Whitespace and comments are; a literal, a quoted name and a bracketed run are
* the statement's own text, so the scan STOPS at one rather than stepping over it
* looking for a word. Skipping them instead would report `UPDATE` as the leading
* keyword of `'x' UPDATE t SET …`.
*/
function isLeadingTrivia(kind) {
	return kind === "whitespace" || kind === "line-comment" || kind === "block-comment";
}
/**
* Whitespace as this reader counts it, which is JS `\s` and therefore WIDER than the
* ASCII set `spans.ts` reads as a whitespace span.
*
* The pattern this scan replaced used `\s`, and the compatibility rule is reason
* enough on its own: with `\s` tested per character, this scan answers what that
* pattern answered, for every input.
*
* One engine makes the narrower alphabet cost something real rather than merely
* differ, which is why the rule is stated here rather than quietly dropped: on a
* connection whose single-byte character set reads byte 0xA0 as a space, that server
* RUNS the statement behind it, and rejects it under the character set its provider
* negotiates by default (measured; the engine's package states the reading). A
* connection string selects that character set, so the case is reachable rather than
* theoretical, and the cost would be a bound lost on an ordinary read and the
* confirmation prompt taken off a leading-U+00A0 `DROP TABLE users` that the server
* still executes. U+2028, U+3000 and a BOM were rejected on every character set and
* server tried - they are here for the compatibility rule alone.
*
* Applied one character at a time, so it carries no quantifier and cannot backtrack.
*/
const UNICODE_SPACE = /\s/;
/** Whether `ch` can open a keyword, i.e. `/[A-Za-z_]/`. */
function isKeywordStart(ch) {
	return ch >= "A" && ch <= "Z" || ch >= "a" && ch <= "z" || ch === "_";
}
/** Whether `ch` continues one, i.e. `/\w/`. */
function isKeywordPart(ch) {
	return isKeywordStart(ch) || ch >= "0" && ch <= "9";
}
/**
* The trivia grammar this reader applies, which is the caller's with one
* deliberate override.
*
* `#` in LEADING position is read as a comment on every dialect, including the
* ones where `#` is code (`#tmp` is one dialect's temp table, `ID#` another's
* identifier, `#id` a bind variable, `#>` an operator). No
* dialect here can OPEN a statement with one, so skipping the run costs nothing
* anywhere and keeps every dialect's `# note`-led statement classified - which is
* what #275 fixed and what the provider suites pin. Reading it as the dialect
* would take those bounds back off, so this override is the same decision the
* previous reading made, now stated instead of implied (#292 left this reader
* alone for exactly this reason).
*
* Every other fact is the caller's: where a block comment ENDS is the dialect's
* answer (#300), and so is whether a `q'…'` tag or a bracketed run is a literal,
* because the scan has to stop at one of those and stopping in the wrong place
* reports a word from inside a literal.
*
* The override changes only how a `#` that opens a span is read (`opensLineComment`
* in `spans.ts`), so `readLeadingKeyword` makes this copy only for a statement whose
* leading trivia holds a `#` under a grammar that reads `#` as code, once per call,
* and reads every other span under the caller's grammar; no grammar is remembered
* between calls, since the SDK's runtime entries keep no state between calls.
*/
function leadingTriviaGrammar(grammar) {
	return {
		...grammar,
		hash: "comment"
	};
}
/**
* The keyword this statement leads with, or `null` when it leads with none -
* empty, whitespace only, comments only, an unterminated comment, or anything
* that does not open with a word (a parenthesised SELECT, a bare expression, a
* literal).
*
* A comment is not a statement, so a comment on its own answers `null` rather
* than reaching past itself for a keyword that is not there.
*
* `grammar` is the dialect's reading of the characters the engines disagree about;
* omitting it means no dialect was named and applies the compatibility default.
* It matters here because where a comment ENDS is one of those disagreements: a
* dialect that nests block comments keeps reading past the `*\/` a flat reading
* stops at, so the word a flat reading reports can be one the operator commented
* out - and this reader is what the confirmation gate and the query limiter type a
* statement by (#300).
*
* The trivia scan is `readSqlSpan`'s, so this reader and the ones that walk the
* rest of the statement cannot disagree about a comment. It used to be a regex
* whose own trivia grammar was hard-coded, and the SHAPE of that pattern was
* load-bearing: each of its three alternatives sat inside a `*` quantifier, so any
* way of matching the same text twice was a way for a NON-matching input to
* backtrack. All three were measured on its predecessors in
* the query prefix reader (`./select-prefix.ts`), with a tail that never reaches a keyword:
*
* - No leading `\s*` beside a `\s` alternative - two ways to match one run of
*   spaces. Quadratic: 958ms on 20k leading spaces.
* - Both line-comment forms anchored to a newline OR end-of-input. Without that
*   tail `[^\n]*` could give characters back and let a later iteration match `--`
*   again, so a run of bare dashes partitioned exponentially: 634ms on a
*   FORTY-NINE character input, found by CodeQL (`js/redos`) after the other two
*   were fixed.
* - A TEMPERED block-comment body (`[^*]|\*(?!\/)`) rather than a lazy
*   `[\s\S]*?\*\/`, which inside a `*` quantifier could run past the first `*\/`
*   and swallow several comments: 852ms on a 4 KB run of `/**\/`.
*
* None of that risk transfers to a scanner: it advances one span or one character
* at a time and cannot backtrack at all. The reasoning is kept because it is why
* the replacement may not be a regex again, and `leading-keyword.test.ts` keeps
* its bounded-time guard on both readings - the flat one and the nesting one,
* whose depth count is the new thing that could have made this quadratic.
*/
function readLeadingKeyword(sql, grammar = DEFAULT_SQL_GRAMMAR) {
	let triviaGrammar;
	let i = 0;
	while (i < sql.length) {
		const read = sql[i] === "#" && grammar.hash !== "comment" ? triviaGrammar ??= leadingTriviaGrammar(grammar) : grammar;
		const span = readSqlSpan(sql, i, read);
		if (span === null) {
			if (!UNICODE_SPACE.test(sql[i])) break;
			i++;
			continue;
		}
		if (!isLeadingTrivia(span.kind) || !span.terminated) return null;
		i = span.end;
	}
	const first = sql[i];
	if (first === void 0 || !isKeywordStart(first)) return null;
	let end = i + 1;
	while (end < sql.length && isKeywordPart(sql[end])) end++;
	return {
		keyword: sql.slice(i, end).toUpperCase(),
		start: i,
		end
	};
}

// src/sql/words.ts
/**
* Where a SQL statement's own code WORDS are.
*
* Studio's SQL readers in its src/lib/sql/ read words through this module, which lived there until it moved into the
* SDK whole beside `spans.ts`; a reader this prose names by file name alone is one of those, or one that moved from
* there into this directory beside this module.
*
* `spans.ts` answers where a statement's non-code runs are - trivia and literals -
* and this is the complement every reader above it needs: a word is only the
* statement's if it is not inside one of those runs. Splitting them this way is what
* lets `readSqlWord` be shared by the readers that walk a statement token by token
* (`operative-keyword.ts`) and by the ones that only need to know whether a word is
* present at all.
*
* `findCodeWord` exists because the alternative - `/\bWORD\b/i` over the whole text
* - answers for a word the statement merely MENTIONS. That is the same defect the SQL
* readers have now fixed four times over (#275, #280, #287, #294): a keyword inside a
* comment, a string or a quoted identifier is not the statement doing it. It is also
* measurably cheaper on the shapes that matter: the pattern it replaced in the
* dangerous-query predicate, `/\bUPDATE\b[\s\S]*?\bSET\b/i`, restarts its lazy tail
* at every `UPDATE` in the input and took 1025ms on 140 KB of them (guarded in
* `tests/components/QuerySafetyDialog.test.tsx`), while a scan that advances one span
* or one word at a time cannot backtrack at all.
*/
/**
* The word at `index`, or `null` when one does not start there.
*
* A word runs over the shared identifier alphabet, plus `$` after the first
* character: one dialect allows it anywhere inside an identifier and another after
* the first character. It stays out of the START position so a dollar-quoted string
* is still read as the literal it is.
*/
function readSqlWord(sql, index) {
	if (index >= sql.length || !IDENTIFIER_START.test(sql[index])) return null;
	let end = index + 1;
	while (end < sql.length && (IDENTIFIER_PART.test(sql[end]) || sql[end] === "$")) end++;
	return {
		text: sql.slice(index, end).toUpperCase(),
		end
	};
}
/**
* Where `word` appears in this statement's CODE at or after `from`, or `null`.
*
* Whole words only - `UPDATED` and `xUPDATE` are not `UPDATE` - and `word` may be
* written in any case.
*
* An undeterminable literal or comment (`spans.ts` reports one as reaching the end
* of the input) therefore hides whatever follows it, which for a caller asking "does
* this statement write?" is the unhelpful direction. It is left where `spans.ts`
* decided it: the two dialect readings of `'\'` put the end of the string in
* different places, the text is a syntax error under one of them, and guessing here
* would answer for words inside a literal under the other. Pinned by a test in
* `sdk/tests/sql/words.test.ts`.
*
* So a caller that must not be silent about such text asks about it separately
* rather than reading this reader's `null` as "the word is not there": the
* confirmation gate calls `hasUnterminatedSpan` and prompts on it (#297). This
* reader's answer stays what it is - where the word was FOUND - because the readers
* that walk a statement to rewrite it need exactly that.
*
* WHICH runs are not code is the dialect's answer for one character: a write
* written after a `#` is commented out under `hash: "comment"` and the statement's
* own code in a dialect that reads `#` as code, and the safety predicate above this
* reader has to prompt in the second case and not the first (#292). Omitting `grammar` keeps the reading a
* dialect-less call always had.
*/
function findCodeWord(sql, word, from = 0, grammar = DEFAULT_SQL_GRAMMAR) {
	const target = word.toUpperCase();
	let i = from;
	while (i < sql.length) {
		const span = readSqlSpan(sql, i, grammar);
		if (span !== null) {
			i = span.end;
			continue;
		}
		const found = readSqlWord(sql, i);
		if (found === null) {
			i++;
			continue;
		}
		if (found.text === target) return {
			start: i,
			end: found.end
		};
		i = found.end;
	}
	return null;
}
const NO_WORDS = [];
var IndexedCodeWords = class {
	query;
	found;
	prefixed;
	quoted;
	constructor(query, found, prefixed, quoted) {
		this.query = query;
		this.found = found;
		this.prefixed = prefixed;
		this.quoted = quoted;
	}
	find(word, from = 0) {
		const list = this.occurrences(word);
		let low = 0;
		let high = list.length;
		while (low < high) {
			const middle = low + high >> 1;
			if (list[middle].start < from) low = middle + 1;
			else high = middle;
		}
		return list[low] ?? null;
	}
	occurrences(word) {
		if (!this.query.words.has(word)) throw new Error(`The code word index was not asked about ${word}.`);
		return this.found.get(word) ?? NO_WORDS;
	}
	startsWith(prefix) {
		if (!this.query.prefixes.includes(prefix)) throw new Error(`The code word index was not asked about the prefix ${prefix}.`);
		return this.prefixed.has(prefix);
	}
	quotedIdentifiers() {
		if (!this.query.quotedIdentifiers) throw new Error("The code word index was not asked about quoted identifiers.");
		return this.quoted;
	}
};
/**
* The code words of `sql` that `query` names, read in one walk, for a reader with many questions about one text.
*
* The walk is `findCodeWord`'s from the start of the text, so the occurrences of a word are, in order, exactly what
* `findCodeWord` finds for it from 0 and then from the end of each occurrence, and the quoted identifiers are the ones a
* reader walking the same way crosses. A reader that asked `findCodeWord` once per word walked the text once per word:
* the confirmation gate asks about some sixty words of one text in one dialect, and a 1,000,000-unit text cost it more
* than a second.
*/
function indexCodeWords(sql, query, grammar = DEFAULT_SQL_GRAMMAR) {
	const found = /* @__PURE__ */ new Map();
	const prefixed = /* @__PURE__ */ new Set();
	const quoted = [];
	let i = 0;
	while (i < sql.length) {
		const span = readSqlSpan(sql, i, grammar);
		if (span !== null) {
			if (query.quotedIdentifiers && span.kind === "quoted-identifier" && span.terminated) quoted.push({
				start: i,
				end: span.end
			});
			i = span.end;
			continue;
		}
		const word = readSqlWord(sql, i);
		if (word === null) {
			i++;
			continue;
		}
		if (query.words.has(word.text)) {
			const list = found.get(word.text);
			if (list === void 0) found.set(word.text, [{
				start: i,
				end: word.end
			}]);
			else list.push({
				start: i,
				end: word.end
			});
		}
		for (const prefix of query.prefixes) if (word.text.startsWith(prefix)) prefixed.add(prefix);
		i = word.end;
	}
	return new IndexedCodeWords(query, found, prefixed, quoted);
}

// src/sql/parenthesised.ts
/** No walk has stood on the index yet. */
const UNKNOWN = -2;
/**
* An index's entry while its answer is the answer at another index, the next one its walk stood on: `-3 - next`. An
* answer itself is -1 or an index, so the two never meet.
*/
function pointerTo(next) {
	return -3 - next;
}
var ParenthesisedRuns = class {
	sql;
	grammar;
	walk;
	/**
	* For each index a walk stood on, where the walk from it at depth 0 first meets a `)` it did not open: the index past
	* it, or -1 when the text ends first or a span on the way never closes. Until that is found, the entry points to the
	* next index the walk stood on (`pointerTo`), whose answer it shares.
	*/
	closes;
	constructor(sql, grammar, walk) {
		this.sql = sql;
		this.grammar = grammar;
		this.walk = walk;
	}
	/**
	* The index past the `)` that closes the run opening at `open`, a `(` the walk reads as code, or -1 when the run
	* never closes: the text ends first, or a span inside the run never closes.
	*/
	closeOf(open) {
		return this.closeFrom(open + 1);
	}
	closeFrom(from) {
		const sql = this.sql;
		this.closes ??= new Int32Array(sql.length + 1).fill(UNKNOWN);
		const closes = this.closes;
		const runs = [];
		let at = from;
		for (;;) {
			let close;
			if (closes[at] !== UNKNOWN) close = this.answerAt(at);
			else {
				const span = at < sql.length ? readSqlSpan(sql, at, this.grammar) : null;
				if (at >= sql.length || span !== null && !span.terminated) close = -1;
				else if (span !== null) {
					closes[at] = pointerTo(span.end);
					at = span.end;
					continue;
				} else if (sql[at] === ")") close = at + 1;
				else if (sql[at] === "(") {
					runs.push(at);
					at += 1;
					continue;
				} else {
					const next = this.walk === "words" ? readSqlWord(sql, at)?.end ?? at + 1 : at + 1;
					closes[at] = pointerTo(next);
					at = next;
					continue;
				}
				closes[at] = close;
			}
			const open = runs.pop();
			if (open === void 0) return close;
			if (close === -1) {
				closes[open] = -1;
				for (const outer of runs) closes[outer] = -1;
				return -1;
			}
			closes[open] = pointerTo(close);
			at = close;
		}
	}
	/** The answer at an index a walk stood on, following its pointers and pointing every index on the way at it. */
	answerAt(index) {
		const closes = this.closes;
		let last = index;
		while (closes[last] <= -3) last = -3 - closes[last];
		const answer = closes[last];
		let at = index;
		while (at !== last) {
			const next = -3 - closes[at];
			closes[at] = answer;
			at = next;
		}
		return answer;
	}
};

// src/sql/operative-keyword.ts
/**
* Which keyword actually OPERATES a SQL statement.
*
* For every statement but one that leads with `WITH`, that is the leading keyword
* and this module answers exactly what `leading-keyword.ts` does. A `WITH` is the
* exception: its CTE list is a preamble, and the statement the server executes is
* whatever follows the list. `WITH t AS (…) INSERT INTO … SELECT …` is an INSERT.
*
* A list element comes in two shapes across the dialects here - the standard
* `name [(cols)] AS (body)` and the expression shape `<expr> AS <alias>` one dialect
* uses - and both are read, because an element this walker cannot cross ends the
* reading and costs the statement its bound. Recognising only the standard one is how
* that dialect's own CTE idiom stopped being limited (#291).
*
* The query limiter used to type a `WITH` by asking whether the word `SELECT`
* appeared anywhere in its text. The `INSERT … SELECT` idiom supplies that word
* itself, so an ordinary data-modifying CTE was typed `SELECT` and a bound was
* appended to it. In a dialect where that bound applies to the rows the statement
* WRITES, it committed at most the default limit of them while the UI reported a
* truncated result set (#287). Every other failure in this family costs an
* over-large read; this one costs a partially committed write, which re-running
* the query cannot undo.
*
* The plan statement's write screen, `hasDataModifyingStatement` (`./select-prefix.ts`),
* answers a similar-looking question and is deliberately NOT reused here. It is a
* whole-text `/\b(?:INSERT|UPDATE|DELETE|MERGE)\b/i` that over-refuses on purpose,
* because its cost of being wrong is a disabled EXPLAIN button. Inverted into the
* limiter the same over-detection costs a BOUND: a read-only CTE whose text merely
* quotes a write keyword (`FROM "delete_queue"`, `WHERE action = 'delete'`) would
* return every row, re-opening the unbounded read #275 closed. Explain needs a
* SAFE answer, the limiter needs a PRECISE one, so this reads the grammar.
*/
/** A `CteListRuns` for `sql` read under `grammar`, which nothing has walked yet. */
function cteListRuns(sql, grammar) {
	return {
		characters: new ParenthesisedRuns(sql, grammar, "characters"),
		words: new ParenthesisedRuns(sql, grammar, "words")
	};
}
/**
* The next index at which the statement's own code resumes, or `-1` when it never
* does - the input ended, or ended inside a comment, so there is nothing further
* to read and no honest way to guess what it would have been.
*/
function skipTrivia(sql, from, grammar) {
	let i = from;
	while (i < sql.length) {
		const span = readSqlSpan(sql, i, grammar);
		if (span === null) return i;
		if (span.kind !== "whitespace" && span.kind !== "line-comment" && span.kind !== "block-comment") return i;
		if (!span.terminated) return -1;
		i = span.end;
	}
	return -1;
}
/**
* The index past the `)` that closes the paren at `open`, or `-1` when it is never
* closed.
*
* Literals and comments are skipped whole, so a paren inside a string, a quoted
* identifier, a dollar-quoted body or a comment cannot close a CTE definition.
* That is the case a naive scan gets wrong in the direction that matters: stopping
* at the first `)` inside a definition would put the reader in the middle of the
* CTE body and let a `SELECT` there answer for the whole statement.
*/
function skipParenthesised(sql, open, grammar, runs) {
	if (runs !== void 0) return runs.characters.closeOf(open);
	let depth = 0;
	let i = open;
	while (i < sql.length) {
		const span = readSqlSpan(sql, i, grammar);
		if (span !== null) {
			if (!span.terminated) return -1;
			i = span.end;
			continue;
		}
		if (sql[i] === "(") depth++;
		else if (sql[i] === ")") {
			depth--;
			if (depth === 0) return i + 1;
		}
		i++;
	}
	return -1;
}
/** The index past a CTE's name - a bare word or a quoted identifier - or `-1`. */
function skipCteName(sql, index, grammar) {
	const span = readSqlSpan(sql, index, grammar);
	if (span !== null) {
		if (span.kind === "quoted-identifier" && span.terminated) return span.end;
		return -1;
	}
	return readSqlWord(sql, index)?.end ?? -1;
}
function readStandardElement(sql, index, grammar, runs) {
	const afterName = skipCteName(sql, index, grammar);
	if (afterName < 0) return { kind: "other-shape" };
	let i = skipTrivia(sql, afterName, grammar);
	if (i < 0) return { kind: "malformed" };
	if (sql[i] === "(") {
		const afterColumns = skipParenthesised(sql, i, grammar, runs);
		if (afterColumns < 0) return { kind: "malformed" };
		i = skipTrivia(sql, afterColumns, grammar);
		if (i < 0) return { kind: "malformed" };
	}
	const as = readSqlWord(sql, i);
	if (as?.text !== "AS") return { kind: "other-shape" };
	i = skipTrivia(sql, as.end, grammar);
	if (i < 0) return { kind: "malformed" };
	let hint = readSqlWord(sql, i);
	const committed = hint?.text === "NOT" || hint?.text === "MATERIALIZED";
	if (hint?.text === "NOT") {
		i = skipTrivia(sql, hint.end, grammar);
		if (i < 0) return { kind: "malformed" };
		hint = readSqlWord(sql, i);
		if (hint?.text !== "MATERIALIZED") return { kind: "malformed" };
	}
	if (hint?.text === "MATERIALIZED") {
		i = skipTrivia(sql, hint.end, grammar);
		if (i < 0) return { kind: "malformed" };
	}
	if (sql[i] !== "(") return { kind: committed ? "malformed" : "other-shape" };
	const afterBody = skipParenthesised(sql, i, grammar, runs);
	if (afterBody < 0) return { kind: "malformed" };
	return {
		kind: "element",
		body: i,
		end: afterBody
	};
}
/**
* The index past an `<expr> AS <alias>` element, the expression shape, or `-1`.
*
* The expression is not parsed, only scanned for the `AS` that ends it: at paren
* depth 0, outside every literal, comment and bracketed run. That is where the
* element's own `AS` is and where an expression's internal one (`CAST(x AS Int32)`)
* is not - which is all this module needs, since it never has to understand the
* expression, only find where it stops.
*/
function skipExpressionElement(sql, index, grammar, runs) {
	let depth = 0;
	let i = index;
	while (i < sql.length) {
		const span = readSqlSpan(sql, i, grammar);
		if (span !== null) {
			if (!span.terminated) return -1;
			i = span.end;
			continue;
		}
		const ch = sql[i];
		if (ch === "(") {
			if (runs !== void 0) {
				const close = runs.words.closeOf(i);
				if (close < 0) return -1;
				i = close;
				continue;
			}
			depth++;
			i++;
			continue;
		}
		if (ch === ")") {
			depth--;
			if (depth < 0) return -1;
			i++;
			continue;
		}
		if (ch === "," && depth === 0) return -1;
		const word = readSqlWord(sql, i);
		if (word === null) {
			i++;
			continue;
		}
		if (depth === 0 && word.text === "AS") {
			const aliasAt = skipTrivia(sql, word.end, grammar);
			if (aliasAt < 0) return -1;
			return skipCteName(sql, aliasAt, grammar);
		}
		i = word.end;
	}
	return -1;
}
/**
* One element of a CTE list, or `null` when it cannot be read.
*
* Two shapes, tried in this order:
*
* - the standard `name [(cols)] AS [[NOT] MATERIALIZED] (body)`, which every
*   dialect here has and the only one that can carry a WRITE;
* - the expression shape `<expr> AS <alias>`, which puts an expression where the standard
*   shape puts a name (#291). It is reached only where the standard read reports
*   the element is not that shape at all, so adding it cannot retype a statement
*   the standard shape already reads - which is what keeps #287's writing CTEs
*   answering their own write keyword.
*/
function readCteElement(sql, index, grammar, runs) {
	const standard = readStandardElement(sql, index, grammar, runs);
	if (standard.kind === "element") return {
		body: standard.body,
		end: standard.end
	};
	if (standard.kind === "malformed") return null;
	const end = skipExpressionElement(sql, index, grammar, runs);
	return end < 0 ? null : {
		body: -1,
		end
	};
}
/**
* The CTE list that starts after a `WITH`.
*
* Walks the list's real grammar - `[RECURSIVE] <element> [, …]` - rather than
* searching the text, because every text search over a CTE can be answered by the
* CTE's own body. Anything that does not match answers `null`: see the bias note
* on `readOperativeKeyword`. A list with nothing after it is `null` as well.
*/
function readCteList(sql, afterWith, grammar, runs) {
	const bodies = [];
	let i = skipTrivia(sql, afterWith, grammar);
	if (i < 0) return null;
	const recursive = readSqlWord(sql, i);
	if (recursive?.text === "RECURSIVE") {
		i = skipTrivia(sql, recursive.end, grammar);
		if (i < 0) return null;
	}
	for (;;) {
		const element = readCteElement(sql, i, grammar, runs);
		if (element === null) return null;
		if (element.body >= 0) bodies.push(element.body);
		i = skipTrivia(sql, element.end, grammar);
		if (i < 0) return null;
		if (sql[i] !== ",") break;
		i = skipTrivia(sql, i + 1, grammar);
		if (i < 0) return null;
	}
	return {
		bodies,
		after: i
	};
}
/** The keyword after a `WITH` statement's CTE list, or `null` when there is none to read. */
function readKeywordAfterCteList(sql, afterWith, grammar, runs) {
	const list = readCteList(sql, afterWith, grammar, runs);
	if (list === null) return null;
	const operative = readSqlWord(sql, list.after);
	if (operative === null) return null;
	return {
		keyword: operative.text,
		start: list.after,
		end: operative.end
	};
}
/**
* The keywords that open a data-modifying statement a CTE body may hold.
* `UPSERT` is one wire-compatible server's, which documents it as a CTE body; no
* other dialect here has a statement by that name.
*/
const WRITE_KEYWORDS = Object.freeze([
	"INSERT",
	"UPDATE",
	"DELETE",
	"MERGE",
	"UPSERT"
]);
/**
* The write a CTE list's bodies do, or `null` when every body reads.
*
* A body writes when its first word is a write keyword, or when it is a nested
* `WITH` whose own list writes or whose operative keyword is one. Only the first
* word of each body is read, so a write keyword the body merely mentions deeper in
* its text - a table called `delete_queue`, a value `'delete'`, a subquery - never
* counts, and neither does one in a literal or a comment.
*/
function readListWrite(sql, list, grammar) {
	for (const open of list.bodies) {
		const write = readBodyWrite(sql, open, grammar);
		if (write !== null) return write;
	}
	return null;
}
/** The write the parenthesised body opening at `open` does, or `null` when it reads. */
function readBodyWrite(sql, open, grammar) {
	const at = skipTrivia(sql, open + 1, grammar);
	const word = readSqlWord(sql, at);
	if (word === null) return null;
	const keyword = {
		keyword: word.text,
		start: at,
		end: word.end
	};
	if (WRITE_KEYWORDS.includes(word.text)) return keyword;
	if (word.text !== "WITH") return null;
	const nested = readCteList(sql, word.end, grammar);
	if (nested === null) return keyword;
	const write = readListWrite(sql, nested, grammar);
	if (write !== null) return write;
	if (sql[nested.after] === "(") return readBodyWrite(sql, nested.after, grammar);
	const operative = readSqlWord(sql, nested.after);
	if (operative === null) return keyword;
	return WRITE_KEYWORDS.includes(operative.text) ? {
		keyword: operative.text,
		start: nested.after,
		end: operative.end
	} : null;
}
/**
* The keyword that operates this statement, or `null` when there is none to read.
*
* `null` covers both "no statement here" (empty, whitespace, comments only) and
* "the statement's shape cannot be determined" - an unclosed CTE body, a CTE list
* in which no element can be read, an unterminated comment or literal, or a `WITH`
* with nothing after its list. Both answer `null` on purpose: callers use this to
* decide whether to REWRITE a statement, and the two ways of being wrong are not
* equally bad. Declining to bound a statement costs an over-large read the user can
* re-run; bounding one that writes commits part of it. So input this reader cannot
* cross is not reported as a read.
*
* Two known shapes are WELL FORMED and still answer not-`SELECT`, so they lose a
* bound. Both are reads, so the cost is an over-large result set and neither can
* bound a write; each is pinned by a test so the gap is a decision rather than a
* surprise:
*
* - A recursive CTE's optional `SEARCH` / `CYCLE` clause sits between the list and
*   the operative statement, and this reader stops at the first word after the
*   list, so it reports `SEARCH` there.
* - An expression element whose head reads as a NAME and whose alias is one of
*   the inlining hints (`WITH col AS materialized SELECT …`): the hint
*   commits the element to the standard shape, which then wants a body. Accepting
*   the hint as an alias instead is what would let `WITH t AS NOT LAZY (…)` report
*   `LAZY` as the operative keyword, so the trade goes this way on purpose.
*
* Three more go the OTHER way, and are recorded here precisely because they are the
* direction this function otherwise promises to avoid - each is pinned by a test:
*
* - Any element the standard read DECLINES - a head that is not a name, or an `AS`
*   with no body after it - is re-read as an expression, and that read ends at the
*   first `AS <name>` at paren depth 0 however far away it is. So
*   `WITH 2 INSERT INTO users AS u SELECT 1` and
*   `WITH x AS DELETE, foo AS (SELECT 1) SELECT 1` both answer `SELECT`. Reading an
*   expression means knowing where it ends only by its `AS`, so this is the price of
*   reading the shape at all. No dialect here accepts such text - a CTE element is a
*   name or an expression, and neither is a statement - so the cost is a bound
*   appended to text the server rejects either way, not a partially committed write.
* - The alternate quoting form (`q'{…}'`) is a literal only under a grammar that
*   states `alternateQuoting`, which one dialect here does (#292). Under any other -
*   including the compatibility default - the body is walked as code, so a `)` or a
*   keyword written inside one moves the reading. That is the honest answer there: no
*   other dialect spells a literal that way, so those characters really are a name
*   followed by an ordinary string - which is also how that dialect itself reads a
*   name that merely ends in the tag's letters (`freq'x'`).
* - A line comment of a dialect whose grammar states `hash: "comment"`, whose first
*   character makes another dialect's operator (`#-`, `#>`), is code to a reader that
*   was given NO dialect, so a paren inside such a comment can end a CTE body early.
*   That is now only the dialect-less reading: pass the first grammar and the comment
*   is a comment, pass the second and the operator is an operator (#292). Every caller
*   in Studio passes one.
*/
function readOperativeKeyword(sql, grammar = DEFAULT_SQL_GRAMMAR) {
	const leading = readLeadingKeyword(sql, grammar);
	if (leading === null || leading.keyword !== "WITH") return leading;
	return readKeywordAfterCteList(sql, leading.end, grammar);
}
/**
* The keyword `readOperativeKeyword(sql.slice(start), grammar)` answers, for a caller that asks it of many statements
* nested in one text: the confirmation gate asks it of every CTE body that opens with `WITH`.
*
* The leading keyword is read on the slice, as there. The CTE list after a `WITH` is read where it stands instead, with
* `runs` (`cteListRuns(sql, grammar)`) remembering where every parenthesised run it crossed closes, so the lists of
* statements nested in each other cross each run once between them rather than once each. Read in place, the list
* reads the same: every index it reads lies past the four letters of `WITH`, and the readers look back two characters
* at most, so no reading reaches the text before `start`. Only the keyword is answered, since the two readings count
* their offsets from different places.
*/
function readOperativeKeywordAt(sql, start, grammar, runs) {
	const leading = readLeadingKeyword(sql.slice(start), grammar);
	if (leading === null || leading.keyword !== "WITH") return leading?.keyword ?? null;
	return readKeywordAfterCteList(sql, start + leading.end, grammar, runs)?.keyword ?? null;
}
/**
* The write keyword of the first CTE body that writes, or `null` when the statement
* is not a `WITH`, its list cannot be read, or every body reads.
*
* `readOperativeKeyword` answers which statement runs AFTER the list, and a body
* is not that statement - yet a dialect with data-modifying bodies runs one exactly
* once and always to completion, however few of its rows the outer statement reads
* (the engine's package cites its manual). So
* `WITH d AS (DELETE … RETURNING *) SELECT * FROM d` is operated by a SELECT and
* still deletes. The query limiter bounded it as a read, which made it pageable,
* and every next page re-ran the DELETE in full. The limiter asks this reader as
* well, and a statement that answers is not bounded.
*
* An unreadable list answers `null` here because `readOperativeKeyword` already
* answers `null` for it, which the limiter never bounds.
*/
function readCteBodyWrite(sql, grammar = DEFAULT_SQL_GRAMMAR) {
	const leading = readLeadingKeyword(sql, grammar);
	if (leading === null || leading.keyword !== "WITH") return null;
	const list = readCteList(sql, leading.end, grammar);
	return list === null ? null : readListWrite(sql, list, grammar);
}
/** The marks that make the word right behind them a name: a variable's, a parameter's, a temporary table's. */
const NAME_MARKS = "@:#";
/**
* The `INTO` through which a SELECT writes its rows instead of answering them, or `null` where the statement has none
* or its dialect takes none (`SqlGrammar.selectInto`).
*
* `SELECT ... INTO copy FROM t` leads with `SELECT` and still writes, so a bound in it bounds the rows WRITTEN: a copy
* of 5000 rows held the first page and was reported as done. A plan statement that executes what it plans writes the
* copy. The query limiter and that plan's write screen ask this reader as well.
*
* It is asked of a text that leads with SELECT or WITH. The clause stands in a select list, that is between a `SELECT`
* and its `FROM`, at the depth of that SELECT, since the main query of a CTE list may stand in parentheses. Where it
* stands nowhere else, the statement's own `FROM` ends the search, so a batch that goes on without a `;` is read for its
* first SELECT.
*/
function readSelectInto(sql, grammar) {
	if (grammar.selectInto === void 0) return null;
	const takesLast = grammar.selectInto === "before-from-or-last";
	const inList = [false];
	let before = "";
	let i = 0;
	while (i < sql.length) {
		const span = readSqlSpan(sql, i, grammar);
		if (span !== null) {
			if (span.kind !== "whitespace" && span.kind !== "line-comment" && span.kind !== "block-comment") before = "";
			i = span.end;
			continue;
		}
		const word = readSqlWord(sql, i);
		if (word === null) {
			before = sql[i++];
			if (before === "(") inList.push(false);
			else if (before === ")" && inList.length > 1) inList.pop();
			else if (before === ";" && inList.length === 1) return null;
			else if (/[0-9]/.test(before)) {
				while (i < sql.length && /[0-9_.]/.test(sql[i])) i++;
				before = "";
			}
			continue;
		}
		const start = i;
		i = word.end;
		const led = before === "." || before === "AS" || start > 0 && NAME_MARKS.includes(sql[start - 1]);
		const marked = grammar.hash === "code" && (sql[i] === "#" || sql[i] === "@") && word.text !== "SELECT";
		if (led || marked) {
			before = "";
			continue;
		}
		const depth = inList.length - 1;
		if (word.text === "SELECT") inList[depth] = true;
		if (word.text === "FROM" && before !== "DISTINCT") {
			if (depth === 0 && !takesLast) return null;
			inList[depth] = false;
		}
		if (word.text === "INTO" && (inList[depth] || depth === 0 && takesLast)) return {
			keyword: word.text,
			start,
			end: word.end
		};
		before = word.text;
	}
	return null;
}
/** The span kinds a setting's value may be, beside a word or a number: a string or a quoted span, read whole. */
const SETTING_VALUE_SPANS = Object.freeze([
	"string",
	"quoted-identifier",
	"dollar-string"
]);
/**
* The index past the value of a setting that starts at `index`, or `-1` when no value starts there: one string or
* quoted span, closed, or one word or number, a run of `IDENTIFIER_PART` characters.
*/
function settingValueEnd(sql, index, grammar) {
	const span = readSqlSpan(sql, index, grammar);
	if (span !== null) return SETTING_VALUE_SPANS.includes(span.kind) && span.terminated ? span.end : -1;
	let end = index;
	while (end < sql.length && IDENTIFIER_PART.test(sql[end])) end++;
	return end === index ? -1 : end;
}
/**
* The keyword that operates the statement a grammar's executing keyword runs (`SqlGrammar.executingKeywords`), with
* its offsets in `sql`, or `null` where there is none to read.
*
* `operative` is the statement's own operative keyword, `readOperativeKeyword(sql, grammar)`, which a caller that has
* read it passes. The answer is `null` where the grammar states no executing keyword, where `operative` is `null`, or
* where its keyword is none of the stated ones, compared upper-cased. Otherwise the text after the keyword is read:
* whitespace and comments, then a run of settings, each `NAME = value` with whitespace and comments allowed around
* the `=`, its value one word or number or one string or quoted span (`settingValueEnd`). A name with no `=` after it,
* or no value after its `=`, ends the run before that name. What follows is read by `readOperativeKeyword`, so a CTE
* list there is a preamble as anywhere, and its answer is the one given, its offsets moved into `sql`; nothing to read
* after the keyword or its settings is `null`.
*
* Every keyword is answered as it is read: `ANALYZE TABLE t` answers `TABLE` and `ANALYZE SELECT 1` answers
* `SELECT`, and the caller decides which of them asks. One level is read and no more, and the settings loop passes at
* least one word each turn, so a run of any length is read in one pass with no recursion.
*/
function readExecutedStatement(sql, grammar, operative = readOperativeKeyword(sql, grammar)) {
	const keywords = grammar.executingKeywords;
	if (keywords === void 0 || operative === null) return null;
	if (!keywords.some((keyword) => keyword.toUpperCase() === operative.keyword)) return null;
	let at = skipTrivia(sql, operative.end, grammar);
	if (at < 0) return null;
	for (;;) {
		const name = readSqlWord(sql, at);
		if (name === null) break;
		const equals = skipTrivia(sql, name.end, grammar);
		if (equals < 0 || sql[equals] !== "=") break;
		const value = skipTrivia(sql, equals + 1, grammar);
		if (value < 0) break;
		const valueEnd = settingValueEnd(sql, value, grammar);
		if (valueEnd < 0) break;
		at = skipTrivia(sql, valueEnd, grammar);
		if (at < 0) return null;
	}
	const executed = readOperativeKeyword(sql.slice(at), grammar);
	return executed === null ? null : {
		keyword: executed.keyword,
		start: at + executed.start,
		end: at + executed.end
	};
}

// src/sql/statement-splitter.ts
/**
* Where a multi-statement buffer's statements begin and end.
*
* The boundary is a `;` that is CODE, so the whole job is knowing which
* characters are code - and that is `spans.ts`'s job, under the dialect facts
* `grammar.ts` carries (the facts' type, beside this module; Studio resolves each
* engine's row in its own src/lib/sql/grammar.ts). This module used to inline its
* own scan of strings, comments and dollar-quoting instead, wound together with the
* line counting it needs, and it knew none of those facts: `#` was code, `q'…'` was a name
* followed by a string, `[…]` and `` `…` `` were nothing at all, and a block
* comment always ended at the first closer. So it disagreed with every other
* SQL reader about where a statement ends, and unlike them its
* disagreement is not a missing bound: `/api/db/multi-query` RUNS each fragment
* this returns.
*
* The sharp shape, and why S1 is a safety fix. Under a dialect that nests block
* comments (`blockComment: "nesting"`), the text
*
*     /* a /* b *\/ ; DROP TABLE users; -- *\/ SELECT 1
*
* is ONE read: everything up to the second closer is comment text and the
* statement is `SELECT 1` (measured; the engine's package states it). The flat,
* dialect-blind reading cut it into three fragments whose SECOND is a bare `DROP TABLE users`,
* the multi-statement route ran them in order, and the confirmation gate said
* nothing because it reads the whole editor text - where there is no operative
* keyword to find. The same family as #300, with the blast radius of an executed
* statement rather than a missing row bound.
*
* S1 fixed the reading and left one fact still missing from the shared module, which
* kept the same defect alive on three shipped engines: the dialects whose grammar states
* `doubleSlashComment` read `//` to the end of the line, so
*
*     SELECT id FROM probe.customers // note; DROP TABLE probe.customers
*
* is ONE statement to each of the three (measured 2026-08-25: the SELECT answers and
* the DROP does not run; their packages state the versions), and this
* splitter returned two fragments whose second was a bare DROP. The confirmation gate
* did prompt - the two readers agreed, which is what S1 bought - but confirming ran a
* statement the operator's text never contained. `grammar.ts` carries the fact now
* (`doubleSlashComment`), so this file needed no change of its own: reading through
* `spans.ts` is what makes a new dialect fact arrive here for free.
*
* A caller that names no dialect gets `DEFAULT_SQL_GRAMMAR`, the same stated
* default every other reader here applies to a dialect-less call, rather than the
* ad-hoc reading this file used to have. It is a decision, not an absence: pinned
* by its own tests.
*
* WHAT a statement is was the next fact missing (#1312). A `pl-sql` unit, a trigger under
* `trigger-body` and a batch each carry `;` INSIDE one statement, and the end-to-end pass of
* 2026-10-03/04 measured the cost on four engines: one stored a procedure cut at its inner
* `;` INVALID while the route reported its first fragment `success`, one answered that the
* input was incomplete, and one lost a variable between its declaration and its use because
* each fragment was its own request (the engines' packages state each refusal). `grammar.ts`
* now carries the `script` facts, and this file reads them in three places:
*
* - a procedural BODY (`BodyReader` below) holds every `;` until its `END`, under one of
*   the named rules or the openers a dialect states as data (`ProceduralBodyOpeners`);
* - a SEPARATOR LINE (`GO`, `/`) ends the statement in progress and is never sent;
* - `splitExecutionUnits` groups statements into what one request carries, which for
*   a dialect whose `script.unit` is `batch` is the whole batch between separator lines.
*/
/** Newlines in `text[from, to)`, which is how a span's height reaches the line count. */
function countNewlines(text, from, to) {
	let newlines = 0;
	for (let i = from; i < to; i++) if (text[i] === "\n") newlines++;
	return newlines;
}
/** Whether only blanks stand between the previous newline (or the input's start) and `index`. */
function startsLine(text, index) {
	let i = index - 1;
	while (i >= 0 && (text[i] === " " || text[i] === "	")) i--;
	return i < 0 || text[i] === "\n";
}
/**
* Where the line after a separator line starts, or `null` when the line at `index` is not
* one: the token, then only blanks and an optional `--` comment up to the newline.
*/
function separatorLineEnd(text, index, token) {
	if (text.slice(index, index + token.length).toUpperCase() !== token) return null;
	let i = index + token.length;
	while (i < text.length && (text[i] === " " || text[i] === "	" || text[i] === "\r")) i++;
	if (text.startsWith("--", i)) while (i < text.length && text[i] !== "\n") i++;
	if (i === text.length) return i;
	return text[i] === "\n" ? i + 1 : null;
}
/** The next code word after `from`, skipping only whitespace and comments. */
function nextCodeWord(text, from, grammar) {
	let i = from;
	for (;;) {
		const span = readSqlSpan(text, i, grammar);
		if (span === null || span.kind !== "whitespace" && span.kind !== "line-comment" && span.kind !== "block-comment") break;
		i = span.end;
	}
	const word = readSqlWord(text, i);
	return word === null ? null : {
		...word,
		start: i
	};
}
/** Words allowed between `CREATE` and the kind of PL/SQL unit being created. */
const PLSQL_CREATE_MODIFIERS = Object.freeze([
	"OR",
	"REPLACE",
	"EDITIONABLE",
	"NONEDITIONABLE",
	"EDITIONING"
]);
/** The unit kinds whose header ends at an `AS` or `IS` that opens their declarations. */
const PLSQL_ROUTINES = Object.freeze([
	"PROCEDURE",
	"FUNCTION",
	"PACKAGE"
]);
/** The closers that end a construct this reader never counted as opened. */
const UNCOUNTED_CLOSERS = Object.freeze(["IF", "LOOP"]);
/**
* What may follow a routine header's `AS`/`IS` in place of a body: a call spec
* (`AS LANGUAGE JAVA NAME '…'`, `AS LANGUAGE C …`, `AS EXTERNAL …`) or an MLE module call
* (`AS MLE MODULE …`). None of them has an `END`, so none opens a frame; reading one as a
* declaration section held every `;` after it and swallowed the rest of the script.
*/
const PLSQL_CALL_SPECS = Object.freeze({
	LANGUAGE: Object.freeze([
		"JAVA",
		"C",
		"JAVASCRIPT"
	]),
	EXTERNAL: Object.freeze([
		"LIBRARY",
		"NAME",
		"PARAMETERS",
		"WITH",
		"LANGUAGE",
		"AGENT",
		"CALLING"
	]),
	MLE: Object.freeze(["MODULE", "LANGUAGE"])
});
/** The words that open a compound trigger's timing point (`BEFORE EACH ROW IS …`). */
const PLSQL_TIMING_POINTS = Object.freeze([
	"BEFORE",
	"AFTER",
	"INSTEAD"
]);
/**
* Whether the statement being read has a procedural body, and where that body ends.
*
* Reads the statement's code words one at a time. Until the leading words decide the
* statement's kind it only collects them (a body form's statement is a unit where they
* open with one of its `openers`); a statement that is not a body unit is then
* left alone entirely, so every other statement reads exactly as it did before the
* `script` fact existed. A unit holds every `;` while a frame is open, and the first
* `;` after its last frame closes ends it as usual.
*
* A unit whose frames never close - a construct this reader does not model - holds its
* `;` to the end of the input or to the next separator line, which is a client tool's own rule for a PL/SQL
* unit: it ends at `/`. That is the fail-safe direction, one statement too long rather than a
* fragment the engine stores INVALID. An unterminated body form's start likewise holds the rest
* of the text, and the engine then refuses the whole text unparsed, so no statement after the
* start runs (measured; the engine's package states the refusal).
*/
var BodyReader = class {
	rule;
	state;
	lead = [];
	frames = [];
	opened = false;
	/** The unit creates a procedure, function, package or type body. */
	routine = false;
	/** A routine header has been read and its `AS`/`IS` would open its declarations. */
	header = false;
	parens = 0;
	constructor(rule) {
		this.rule = rule;
		this.state = rule === "none" ? "plain" : "lead";
	}
	/** Whether words still matter to this statement. */
	get reading() {
		return this.state !== "plain";
	}
	/** Whether a `;` at this point belongs to an open body rather than ending the statement. */
	get holdsSemicolon() {
		return this.frames.length > 0;
	}
	/**
	* Whether the `;` that ends the statement is part of it: PL/SQL's `END;`, and the `;` a
	* routine's call spec ends with, without which the engine refuses the unit as well
	* (measured; the engine's package states the refusal).
	*/
	get keepsTerminator() {
		return this.rule === "pl-sql" && (this.opened || this.routine);
	}
	semicolon() {
		this.header = false;
	}
	paren(character) {
		this.parens += character === "(" ? 1 : -1;
	}
	/**
	* Take one code word. `peek` reads the word after it, which `END`, `AS`/`IS` and
	* `COMPOUND` ask for; the answer is how far the reader consumed, the word's end or the
	* peeked word's. `label` says the word is a `<<label>>`, which names a block rather than
	* starting a statement, so it decides nothing about the statement's kind.
	*/
	word(word, peek, label = false) {
		if (this.state === "lead") {
			if (label) return word.end;
			this.classify(word.text);
		}
		if (this.state !== "unit") return word.end;
		const started = typeof this.rule === "object" && this.parens === 0 ? bodyStartEnd(this.rule.bodyStart, word, peek) : null;
		if (started !== null || typeof this.rule !== "object" && word.text === "BEGIN") {
			if (this.frames.at(-1) === "declare") this.frames[this.frames.length - 1] = "body";
			else this.open("body");
			return started ?? word.end;
		}
		switch (word.text) {
			case "CASE":
				this.open("case");
				return word.end;
			case "END": {
				if (typeof this.rule === "object") {
					this.frames.pop();
					return word.end;
				}
				const next = peek();
				if (next !== null && UNCOUNTED_CLOSERS.includes(next.text)) return next.end;
				this.frames.pop();
				return next !== null && next.text === "CASE" ? next.end : word.end;
			}
		}
		if (this.rule === "pl-sql" && this.parens === 0) return this.plsqlWord(word, peek);
		if (typeof this.rule === "object" && this.parens === 0 && (!this.opened || this.frames.at(-1) === "declare") && word.text === this.rule.declarationsAfter) this.open("declare");
		return word.end;
	}
	plsqlWord(word, peek) {
		const text = word.text;
		if (text === "DECLARE") this.open("declare");
		else if (text === "PROCEDURE" || text === "FUNCTION") this.header = true;
		else if (PLSQL_TIMING_POINTS.includes(text) && this.frames.at(-1) === "section") this.header = true;
		else if ((text === "AS" || text === "IS") && this.header) {
			this.header = false;
			const next = peek();
			const follows = next !== null && Object.hasOwn(PLSQL_CALL_SPECS, next.text) ? PLSQL_CALL_SPECS[next.text] : void 0;
			const after = next === null || follows === void 0 ? null : peek(next.end);
			if (after === null || follows === void 0 || !follows.includes(after.text)) this.open("declare");
		} else if (text === "COMPOUND") {
			const next = peek();
			if (next !== null && next.text === "TRIGGER") {
				this.open("section");
				return next.end;
			}
		}
		return word.end;
	}
	open(frame) {
		this.frames.push(frame);
		this.opened = true;
	}
	/** Decide from the leading words whether this statement is a unit with a body. */
	classify(text) {
		if (typeof this.rule === "object") {
			this.classifyByOpeners(text, this.rule);
			return;
		}
		const first = this.lead.length === 0;
		if (first && text !== "CREATE") {
			const anonymous = this.rule === "pl-sql" && (text === "DECLARE" || text === "BEGIN");
			this.state = anonymous ? "unit" : "plain";
			return;
		}
		this.lead.push(text);
		if (first) return;
		if (this.rule === "trigger-body") {
			if (text === "TRIGGER") this.state = "unit";
			else if (text !== "TEMP" && text !== "TEMPORARY") this.state = "plain";
			return;
		}
		if (this.lead.at(-2) === "TYPE") {
			this.state = text === "BODY" ? "unit" : "plain";
			this.header = text === "BODY";
			this.routine = text === "BODY";
		} else if (PLSQL_ROUTINES.includes(text)) {
			this.state = "unit";
			this.header = true;
			this.routine = true;
		} else if (text === "TRIGGER") this.state = "unit";
		else if (text !== "TYPE" && !PLSQL_CREATE_MODIFIERS.includes(text)) this.state = "plain";
	}
	/**
	* Under a body form: the statement is a unit once its leading words equal one of the
	* form's `openers`, plain once they begin none of them, and still undecided otherwise.
	*/
	classifyByOpeners(text, form) {
		this.lead.push(text);
		const lead = this.lead;
		const begun = form.openers.filter((opener) => opener.length >= lead.length && lead.every((leading, index) => opener[index] === leading));
		if (begun.length === 0) this.state = "plain";
		else if (begun.some((opener) => opener.length === lead.length)) this.state = "unit";
	}
};
/**
* Where a body form's `bodyStart` ends when it is read at `word`: `word` is its first word and the code words after it,
* past white space and comments, are its other words in order. Null where it is not read there.
*/
function bodyStartEnd(bodyStart, word, peek) {
	if (word.text !== bodyStart[0]) return null;
	let end = word.end;
	for (const expected of bodyStart.slice(1)) {
		const next = peek(end);
		if (next === null || next.text !== expected) return null;
		end = next.end;
	}
	return end;
}
function scan(input, grammar) {
	const statements = [];
	const { blocks, separatorLine } = grammar.script;
	let segmentStart = 0;
	let statementStartLine = 0;
	let currentLine = 0;
	let batch = 0;
	let separated = false;
	let body = new BodyReader(blocks);
	let i = 0;
	const terminated = grammar.script.terminatedStatements ?? [];
	const keepsOwnTerminator = (text) => {
		if (terminated.length === 0) return false;
		const keyword = readOperativeKeyword(text, grammar)?.keyword;
		return keyword !== void 0 && terminated.includes(keyword);
	};
	const push = (end) => {
		const raw = input.slice(segmentStart, end);
		const sql = raw.trim();
		if (sql.length === 0) return;
		const leading = raw.length - raw.trimStart().length;
		statements.push({
			sql,
			startLine: statementStartLine,
			start: segmentStart + leading,
			end: segmentStart + leading + sql.length,
			batch
		});
	};
	const startNext = (from) => {
		i = from;
		const trivia = readSqlSpan(input, i, grammar);
		if (trivia !== null && trivia.kind === "whitespace") {
			currentLine += countNewlines(input, i, trivia.end);
			i = trivia.end;
		}
		segmentStart = i;
		statementStartLine = currentLine;
		body = new BodyReader(blocks);
	};
	while (i < input.length) {
		const span = readSqlSpan(input, i, grammar);
		if (span !== null) {
			currentLine += countNewlines(input, i, span.end);
			i = span.end;
			continue;
		}
		if (separatorLine !== null && startsLine(input, i)) {
			const after = separatorLineEnd(input, i, separatorLine);
			if (after !== null) {
				push(i);
				separated = true;
				batch++;
				currentLine += countNewlines(input, i, after);
				startNext(after);
				continue;
			}
		}
		if (input[i] === ";") {
			if (body.holdsSemicolon) {
				body.semicolon();
				i++;
				continue;
			}
			push(body.keepsTerminator || keepsOwnTerminator(input.slice(segmentStart, i)) ? i + 1 : i);
			startNext(i + 1);
			continue;
		}
		if (body.reading) {
			const word = i > 0 && (IDENTIFIER_PART.test(input[i - 1]) || input[i - 1] === "$") ? null : readSqlWord(input, i);
			if (word !== null && input[i - 1] === ".") {
				i = word.end;
				continue;
			}
			if (word !== null) {
				const peek = (from = word.end) => nextCodeWord(input, from, grammar);
				const end = body.word(word, peek, input.startsWith("<<", i - 2));
				currentLine += countNewlines(input, i, end);
				i = end;
				continue;
			}
			if (input[i] === "(" || input[i] === ")") body.paren(input[i]);
		}
		i++;
	}
	push(input.length);
	return {
		statements,
		separated
	};
}
/** A scanned statement without the bookkeeping the scan needed. */
function asStatement({ sql, startLine, start, end }) {
	return {
		sql,
		startLine,
		start,
		end
	};
}
/**
* The statements of `input`, read under `grammar`.
*
* A procedural body is one statement with its `;` inside it, and a separator line ends
* the statement in progress without being part of any. This is the reading every caller
* that asks about STATEMENTS wants; a caller that SENDS text wants
* `splitExecutionUnits`, which differs only where the dialect's unit is the batch.
*/
function splitStatements(input, grammar = DEFAULT_SQL_GRAMMAR) {
	return scan(input, grammar).statements.map(asStatement);
}
/**
* What the engine receives, one request per unit.
*
* The statements themselves, except where `grammar.script.unit` is `batch`: there every
* statement between two separator lines travels as ONE request, the original text from
* the first statement's start to the last one's end, inner `;` and all. That is what
* keeps a batch dialect's variable and `#temp` table alive from one statement to the next
* within a batch; across a separator line they are not, which the dialect's client tools
* agree with for the variable and D92 records for the temp table.
*/
function splitExecutionUnits(input, grammar = DEFAULT_SQL_GRAMMAR) {
	const { statements } = scan(input, grammar);
	if (grammar.script.unit === "statement") return statements.map((statement) => ({
		...asStatement(statement),
		statements: [asStatement(statement)]
	}));
	const units = [];
	let unitBatch = -1;
	for (const statement of statements) {
		const unit = units.at(-1);
		if (unit !== void 0 && statement.batch === unitBatch) {
			unit.end = statement.end;
			unit.sql = input.slice(unit.start, unit.end);
			unit.statements.push(asStatement(statement));
		} else {
			units.push({
				...asStatement(statement),
				statements: [asStatement(statement)]
			});
			unitBatch = statement.batch;
		}
	}
	return units;
}
/** The objects whose `CREATE` or `ALTER` must open a batch and whose body runs to its end. */
const BATCH_MODULES = Object.freeze([
	"PROC",
	"PROCEDURE",
	"FUNCTION",
	"TRIGGER",
	"VIEW"
]);
/**
* Whether this unit is ONE module definition rather than a run of statements: its first
* statement is `CREATE`, `ALTER` or `CREATE OR ALTER` of a procedure, function, trigger or
* view. A batch dialect requires such a statement to be the first in its batch and reads
* everything after it, to the end of the batch, as the module's body, so the `;`-statements
* inside it are not statements the server runs.
*
* Every other multi-statement unit IS a run of statements sent together, and the callers
* that ask treat it as one: the cursor runs only the statement it is in, and the route
* bounds the last statement when it is a read.
*/
function unitIsModuleBody(unit, grammar = DEFAULT_SQL_GRAMMAR) {
	const first = unit.statements[0].sql;
	const verb = nextCodeWord(first, 0, grammar);
	if (verb === null || verb.text !== "CREATE" && verb.text !== "ALTER") return false;
	let kind = nextCodeWord(first, verb.end, grammar);
	if (kind?.text === "OR") {
		const alter = nextCodeWord(first, kind.end, grammar);
		kind = alter === null ? null : nextCodeWord(first, alter.end, grammar);
	}
	return kind !== null && BATCH_MODULES.includes(kind.text);
}
/**
* What "run the statement the cursor is in" may send: each unit, except that a batch which
* is a run of statements offers its statements one by one. A caret on a `SELECT` must never
* send the `DELETE` written after it in the same batch; a caret anywhere in a procedure body
* sends the whole `CREATE PROCEDURE`, which is the only statement that body belongs to.
*/
function splitCursorTargets(input, grammar = DEFAULT_SQL_GRAMMAR) {
	return splitExecutionUnits(input, grammar).flatMap((unit) => {
		const { statements, ...whole } = unit;
		return statements.length > 1 && !unitIsModuleBody(unit, grammar) ? statements : [whole];
	});
}
/**
* Whether the text has to be cut before the engine sees it, which is the question the
* editor asks to choose between the single-statement route and the multi-statement one.
*
* More than one statement, or ONE statement with a separator line around it: `GO` and
* `/` are refused by the engine (`Incorrect syntax near 'GO'`), so even a single
* statement written with one has to reach the route that strips it.
*/
function isMultiStatement(input, grammar = DEFAULT_SQL_GRAMMAR) {
	const { statements, separated } = scan(input, grammar);
	return statements.length > 1 || separated;
}
/** Does this fragment hold anything but whitespace and comments? */
function carriesCode(fragment, grammar) {
	let i = 0;
	while (i < fragment.length) {
		const span = readSqlSpan(fragment, i, grammar);
		if (span === null) return true;
		if (span.kind !== "whitespace" && span.kind !== "line-comment" && span.kind !== "block-comment") return true;
		i = span.end;
	}
	return false;
}
/**
* How many statements the text holds, not counting a fragment of comments only.
*
* `splitStatements` keeps such a fragment, so `SELECT 1; -- note` splits in two. That
* is the right answer for the multi-statement ROUTE, whose behaviour for it is settled
* and left alone here, but the wrong one for a caller asking whether a text is one
* statement: the explain path refuses more than one (#1311), and counting the note
* refused a single SELECT the run itself accepts.
*/
function countCodeStatements(input, grammar = DEFAULT_SQL_GRAMMAR) {
	return splitStatements(input, grammar).filter((statement) => carriesCode(statement.sql, grammar)).length;
}

export { DEFAULT_SQL_GRAMMAR, IDENTIFIER_PART, IDENTIFIER_START, ParenthesisedRuns, SPAN_GRAMMAR_FACTS, countCodeStatements, cteListRuns, findCodeWord, hasCodeCharacter, hasLoneCarriageReturnInLineComment, hasUnterminatedSpan, hashRunIsAmbiguous, indexCodeWords, isMultiStatement, readCteBodyWrite, readExecutedStatement, readLeadingKeyword, readOperativeKeyword, readOperativeKeywordAt, readSelectInto, readSqlSpan, readSqlWord, spanGrammarOf, splitCursorTargets, splitExecutionUnits, splitStatements, unitIsModuleBody };