import { ANSWER_LIST_MAX, CONFIRMATION_TEXT_MAX_BYTES, CallRefusalError, ProviderDefinitionError, agentCardArguments, checkAgentFacet, checkAgentReadingAnswer, checkAgentReadingRequest, checkAgentReadingSession, checkConsoleFacet, checkContentAnswer, checkContentRequest, checkEditAnswer, checkEditRequest, checkExecuteAnswer, checkExecuteRequest, checkFunctionAnswer, checkHealthAnswer, checkKeyScanAnswer, checkKeyScanRequest, checkMaintenanceFacet, checkMaintenancePreviewAnswer, checkMaintenancePreviewRequest, checkMaintenanceRunAnswer, checkMaintenanceRunRequest, checkMonitoringFacet, checkMonitoringPanelRequest, checkObjectsFacet, checkOpenCautions, checkPanelAnswer, checkPoolStatsAnswer, checkProviderModule, checkReadOnlyRequest, checkSourceAnswer, checkSourceRequest, checkTestConnectionAnswer, checkTestConnectionFacet, checkTreeAnswer, checkTreeRequest, checkUploadAnswer, checkUploadRequest, cleanupContext, declaredCardCheck, declaredExplainFormats, freezeContext, freezeData, isContractField, isPlainRecord, isStatementTimeout, pointerTo, readAgentCardValues, readOwn, refuseCallStart, sessionCalls, sessionExplainFormat, sessionMaintenance, sessionObjectModel } from "../object-edit-6a0ea02b.js";
import { MANIFEST_SCHEMA_TEXT } from "../manifest/manifest-schema.generated.js";
import { compileManifestValidator } from "../validate-54c2a68d.js";
import { composeCalls, composeMaintenance, composeObjectModel, composeStatementLanguageData } from "../manifest/compose.js";
import { compileCompletions, completionItemsAt } from "../completion-3f5bc4bb.js";
import { types } from "node:util";
import { utf8Length } from "../results-63d0829d.js";
import { spawnSync } from "node:child_process";
import { admitter, byteAnswer, byteConnection, cappedBody, checkedByteRequest, signedByteHeaders, signerFailure } from "../byte-transport-f14eccb4.js";
import { CLOSED, abortFailure, asNeverSent } from "../transport-core-0543a648.js";
import { absentReading } from "../manifest/absent-readings.js";
import { decodeValue, encodeValue } from "../codec-f4061510.js";

// src/testing/manifest-validator.ts
/**
* The manifest validator the testing kits' card and reading checks read a package's manifest with:
* `compileManifestValidator` over the SDK's own schema text, compiled once per process on the first check and reused
* by every check after it, because each compile costs over 100 ms. It is compiled on first use rather than at load, so
* the testing entry's other importers never pay for it.
*
* Its `let` is the one top-level `let` in SDK source, listed in tests/sdk-purity.test.ts. The testing entry never runs
* in Studio's process (tests/unit/package-imports.test.ts), and the validator answers each call from that call alone,
* so no check reads what another left.
*/
let compiled;
/** The testing kits' manifest validator, compiled on the first call of the process. */
function kitManifestValidator() {
	compiled ??= compileManifestValidator(new TextEncoder().encode(MANIFEST_SCHEMA_TEXT));
	return compiled;
}

// src/testing/agent-card-check.ts
/**
* The author-time check of a package's recommendation card, the card an engine's statement language states at
* `statementLanguageData.agent.card` and the package checks with the function its card names
* (`/statementLanguageData/agent/card/check`). Studio's host calls that check for a card the model wrote, so a
* package's tests hold the card to what the host does with it, without Studio.
*
* `checkAgentCard` does what the host does, in its order, and stops where the host would: it holds the module to the
* contract (`checkProviderModule`, thrown as the loader refuses a module) and reads its manifest with the schema and
* its rules (`compileManifestValidator` over the SDK's own schema text, compiled once per process on the first check),
* answering a manifest the host would refuse with its refusals; it reads the candidate by the card's stated fields
* (`readAgentCardValues`), answering a candidate the host would refuse with its refusals and never calling the check;
* it calls the check twice, synchronously, with `this` undefined and what Studio hands it (`agentCardArguments`); and
* it holds each answer to the slot's form (`checkFunctionAnswer`) and to the card's declared codes and leaf paths
* (`declaredCardCheck`). A failure the host would log is answered by its kind, nothing the check wrote among it; an
* answer that differs between the two calls is the kit's own finding, since a check is handed nothing but the card and
* answers one card one way. Otherwise it answers the check Studio reads, each refusal with its declared sentence.
*
* The kit runs no bounded child: a check is handed at most sixteen leaves of at most 1,024 code units.
*/
/** The slot of a card's check in the function table. */
const CARD_CHECK_SLOT = "/statementLanguageData/agent/card/check";
/**
* Holds `module`'s recommendation card of the engine `options.engine` to what Studio's host does with it, as the
* module's docblock says, and answers what the host would.
*
* @throws {ProviderDefinitionError} With every refusal `checkProviderModule` answers, for a module the loader refuses.
* @throws {RangeError} When the manifest declares no engine `options.engine`, or its statement language states no card,
* which is the test's own defect.
*/
function checkAgentCard(module, options) {
	const definition = checkProviderModule(module);
	if (definition.length > 0) throw new ProviderDefinitionError(definition);
	const verdict = kitManifestValidator().validate(module.manifest);
	if (!verdict.admitted) return {
		kind: "manifest-refused",
		refusals: verdict.refusals
	};
	const engine = verdict.manifest.engines.find(({ id }) => id === options.engine);
	if (engine === void 0) throw new RangeError(`The manifest declares no engine ${JSON.stringify(options.engine)}.`);
	const card = engine.statementLanguageData?.agent?.card;
	if (card === void 0) throw new RangeError(`The statement language of the engine ${JSON.stringify(options.engine)} states no card.`);
	const read = readAgentCardValues(card, options.candidate);
	if (read.kind === "refused") return {
		kind: "values-refused",
		refusals: read.refusals
	};
	const check = module.functions?.[options.engine]?.[card.check];
	if (check === void 0) throw new Error(`The function table exports no ${JSON.stringify(card.check)} for the engine's card.`);
	const answers = [];
	for (let call = 0; call < 2; call += 1) {
		const args = agentCardArguments(read.values);
		let answer;
		try {
			answer = Reflect.apply(check, void 0, args);
		} catch {
			return {
				kind: "check-failed",
				failure: "threw"
			};
		}
		if (answer instanceof Promise && Object.getPrototypeOf(answer) === Promise.prototype) Reflect.apply(Promise.prototype.then, answer, [void 0, () => void 0]);
		const held = checkFunctionAnswer(CARD_CHECK_SLOT, answer, args);
		if (held.kind === "refused") return {
			kind: "check-failed",
			failure: held.refusal
		};
		const declared = declaredCardCheck(card, held.answer);
		if (typeof declared === "string") return {
			kind: "check-failed",
			failure: declared
		};
		answers.push(declared);
	}
	const [first, second] = answers;
	if (JSON.stringify(first) !== JSON.stringify(second)) return {
		kind: "check-failed",
		failure: "answered-two-ways"
	};
	return {
		kind: "checked",
		check: first
	};
}

// src/testing/agent-reading-check.ts
/**
* The author-time check of a package's curated reading, the reading an engine's statement language states at
* `statementLanguageData.agent.readings` and the package answers with `agent.reading`. Studio's host makes that call
* for a model-written input, so a package's tests hold the reading to what the host does with it, without Studio.
*
* `checkAgentReading` does what the host does, in its order, and stops where the host would: it holds the module to the
* contract (`checkProviderModule`, thrown as the loader refuses a module) and reads its manifest with the schema and
* its rules (`compileManifestValidator` over the SDK's own schema text, compiled once per process on the first check),
* answering a manifest the host would refuse with its refusals; it builds the request as the host does, the reading's
* own `rowCeiling` as its `maxRows`, and holds it to the session's calls and to the reading's fields
* (`checkAgentFacet`, `checkAgentReadingRequest`), answering a request the host would refuse with its refusals and
* never calling the package; it calls `agent.reading` on the handle and with the context the test passes; and it reads
* the answer by its closed forms (`checkAgentReadingAnswer`), answering one the host would refuse with its refusals and
* otherwise the answer Studio reads, a declared refusal in the package's own form (`packageReadingAnswer`). A throw of the package's reaches the test as it is.
*
* The host makes the call only on the engine's read-only statement session; the handle the test passes is the test's
* own, so opening it under that policy is the test's part.
*/
/**
* Holds `module`'s curated reading `options.reading` of the engine `options.engine` to what Studio's host does with it,
* as the module's docblock says, and answers what the host would.
*
* @throws {ProviderDefinitionError} With every refusal `checkProviderModule` answers, for a module the loader refuses.
* @throws {RangeError} When the manifest declares no engine `options.engine`, which is the test's own defect.
*/
async function checkAgentReading(module, options) {
	const definition = checkProviderModule(module);
	if (definition.length > 0) throw new ProviderDefinitionError(definition);
	const verdict = kitManifestValidator().validate(module.manifest);
	if (!verdict.admitted) return {
		kind: "manifest-refused",
		refusals: verdict.refusals
	};
	const { manifest } = verdict;
	const engine = manifest.engines.find(({ id }) => id === options.engine);
	if (engine === void 0) throw new RangeError(`The manifest declares no engine ${JSON.stringify(options.engine)}.`);
	const readings = composeStatementLanguageData(engine.statementLanguageData)?.agent?.readings;
	const stated = readings?.find(({ id }) => id === options.reading);
	const request = {
		reading: options.reading,
		input: options.input,
		maxRows: stated === void 0 ? 0 : stated.rowCeiling,
		maxBytes: options.maxBytes
	};
	const refusals = [...checkAgentFacet(manifest.calls, "reading"), ...checkAgentReadingRequest(readings, request)];
	if (refusals.length > 0 || stated === void 0) return {
		kind: "request-refused",
		refusals
	};
	const reading = module.impl.agent?.reading;
	if (reading === void 0) throw new Error("The module offers agent.reading and its implementation has no agent.reading function.");
	const answer = await reading.call(module.impl.agent, options.handle, request, options.ctx);
	const check = checkAgentReadingAnswer(stated, request, answer);
	if (check.kind === "refused") return {
		kind: "answer-refused",
		refusals: check.refusals
	};
	return {
		kind: "read",
		request,
		answer: packageReadingAnswer(check.answer)
	};
}
/**
* `answer`, an agent reading's answer as the host's check read it, in the form the package answers it: a declared
* refusal as its code alone, frozen, without the reading's row the check adds, and rows and over-ceiling as they are.
* The kit stands in for the package's side of the call, whose type is `AgentReadingAnswer`.
*/
function packageReadingAnswer(answer) {
	return answer.kind === "refused" ? Object.freeze({
		kind: answer.kind,
		code: answer.code
	}) : answer;
}

// src/testing/completion-check.ts
/**
* The author-time check that an editor completion table stated as data (`editor.language.completionData`) answers
* what the legacy completion function it replaces answers, item by item, over a corpus of cursor positions: the check
* a port runs before the legacy function is deleted, so a user sees the same items before and after.
*
* `completionCorpus` builds the corpus: every cursor offset of each seed text, its end included. The check compiles the
* table with the completion entry (`@libredb/provider-sdk/completion`), which is the interpreter Studio's browser runs,
* and at each cursor reads both answers. Where either answer offers an item, the two must agree on `start`, the offset
* the replaced text starts at, and on every item's label, insert text, kind, detail and filter text, in order. The
* first difference at a cursor is one finding naming the text, the offset, the item's index (null for `start`) and
* the field, with both values; an item one answer has and the other lacks is a finding of the field `item`, with each
* side's label.
*
* The legacy function is the package author's own and runs in the author's test process, as it ran in the browser: a
* function written to answer a cursor with a bounded walk of the text before it. The table side is bounded by the
* completion entry's own bounds, so the check needs no child process.
*/
/** Every cursor offset of each seed, from 0 to its length, in the seeds' order. */
function completionCorpus(seeds) {
	return seeds.flatMap((text) => Array.from({ length: text.length + 1 }, (_, offset) => ({
		text,
		offset
	})));
}
const ITEM_FIELDS = [
	"label",
	"insertText",
	"kind",
	"detail",
	"filterText"
];
/** The first difference between two answers at one cursor, or undefined where they agree. */
function difference(entry, declared, legacy) {
	if (declared.items.length === 0 && legacy.items.length === 0) return void 0;
	const finding = (index, field, mine, theirs) => ({
		text: entry.text,
		offset: entry.offset,
		index,
		field,
		declared: mine,
		legacy: theirs
	});
	if (declared.start !== legacy.start) return finding(null, "start", declared.start, legacy.start);
	const count = Math.max(declared.items.length, legacy.items.length);
	for (let index = 0; index < count; index++) {
		const mine = declared.items[index];
		const theirs = legacy.items[index];
		if (mine === void 0 || theirs === void 0) return finding(index, "item", mine?.label, theirs?.label);
		for (const field of ITEM_FIELDS) if (mine[field] !== theirs[field]) return finding(index, field, mine[field], theirs[field]);
	}
}
/**
* Every cursor of the corpus where the table's answer differs from the legacy function's, the first difference at
* each, in the corpus's order; empty where the table answers every cursor as the legacy function does.
*
* @throws {TokenizerDataError | CompletionDataError} Where the tokenizer or the table is refused.
*/
function checkDeclaredCompletions(options) {
	const compiled = compileCompletions(options.completionData, options.tokenizerData);
	const findings = [];
	for (const entry of options.corpus) {
		const found = difference(entry, completionItemsAt(compiled, entry.text, entry.offset, options.objects), options.legacy(entry.text, entry.offset));
		if (found !== void 0) findings.push(found);
	}
	return findings;
}

// src/testing/request-reader-check.ts
/**
* The author-time check of a package's request reader, the function a statement language's declared request form names
* at `/statementLanguageData/agent/request/reader`. Studio calls that reader synchronously in its own process, with no
* worker and no timeout, for every request its form admits: a reader that throws, answers by anything but the request,
* or takes long blocks or misleads every agent and MCP read of the language. So a package's tests hold its reader to
* this check before it ships.
*
* `requestReaderCorpus` builds the requests the check reads, from the author's seeds and tokens and a fixed-seed
* generator written here, so one set of options builds one corpus on every platform. `checkRequestReader` reads each
* request twice, forward and then in reverse order, and reports a finding where the reader throws, answers outside the
* slot's form (`checkFunctionAnswer`), refuses by a code its language does not declare, answers one request two ways,
* or stays over its budget on both readings and on each of five more calls after both passes (`settleReadings`). The
* check is a corpus, not a proof: a request outside it can still take longer.
*
* The budget is linear in the request, as the confirmation reader check's is: `REQUEST_READER_BUDGET_MS_PER_KIB`
* milliseconds for each KiB of its UTF-8 bytes, and never less than `REQUEST_READER_BUDGET_FLOOR_MS`. A fixed budget
* failed a reader that is linear in its request on a loaded runner: the slowest package reader measured on 2026-12-03
* under Node 24 reads its worst request of 4,096 code units in about 1.3 ms, settled (about 0.29 ms per KiB at every
* length), which the rate's 8 ms holds with a margin of about six for slower runners, while a reader that is quadratic
* in its request fails it by far.
*
* A reader that never returns makes `checkRequestReader` never return, and one that allocates without bound makes it
* grow without bound, so the check is run in a bounded child: `runRequestReaderCheck` spawns Node under a heap limit and
* a time limit on a module the caller bundled, which runs `checkRequestReader` and prints its report as its last line
* of standard output, and answers that report or how the child ended. The SDK reads no `process` and bundles nothing,
* so the caller names its Node and bundles the module (Node loads no TypeScript source, and Bun's runtime honours no
* heap limit, measured with Bun 1.4.4).
*
* The confirmation reader check (`confirmation-reader-check.ts`) builds its corpus with this generator,
* `readerCorpusEntries`, settles its times with `settleReadings` and runs its child with this runner,
* `runReaderCheckChild`.
*/
/**
* The milliseconds one reading may take for each KiB of its request's UTF-8 bytes, as `settleReadings` settles it. Twice
* the confirmation reader check's rate: a request reader runs on a loaded CI runner at three or more times its local
* cost, and a reader that loops or is quadratic still fails this rate by orders of magnitude.
*/
const REQUEST_READER_BUDGET_MS_PER_KIB = 4;
/** The fewest milliseconds a reading may take whatever its length. */
const REQUEST_READER_BUDGET_FLOOR_MS = 5;
/** The slot of a request reader in the function table. */
const READER_SLOT$1 = "/statementLanguageData/agent/request/reader";
/**
* A reader check's budget for one text: `rate` milliseconds for each KiB of its UTF-8 bytes, and never less than
* `floor`. A rate that is not a finite positive number, which would turn the budget off, is refused by a `RangeError`
* here, before any text is read. The request and the confirmation reader checks both read their budgets through it.
*/
function readingBudget(rate, floor) {
	if (!Number.isFinite(rate) || rate <= 0) throw new RangeError("The check's budgetMsPerKiB is not a finite positive number");
	return (text) => Math.max(floor, rate * utf8Length(text) / 1024);
}
/**
* How many rounds `settleReadings` times again every text still over its budget after a check's two passes, before
* the least of its times is read as its own.
*/
const RETIMES = 5;
/**
* The settled time of each text of a reader check's corpus: `least` holds, for each text, the least time of its
* readings in the check's forward and reverse passes, and `budgets` its budget. After both passes, every text still
* over its budget is read again by `retime`, which answers the milliseconds of one more reading of the text at that
* index, in `RETIMES` rounds, each round over every such text in corpus order, and the least of all its times is its
* settled time. The readings of one text are so spread over the check: a runner stalled for a moment, by other processes
* on its CPUs or a pause of the runtime, covers the readings of that moment and none of a text's others, where five
* retimes back to back were covered by one stall together. Measured on 2026-12-11 under Node 24 on one CPU shared with
* busy loops that ran 0.3 s of each 1.5 s: back to back, 5 of 40 checks of a reader spinning 1.5 ms per KiB, and 10
* of 20 checks of a shipped package's request reader under `--jitless`, a slower runner's stand-in, found a request
* over budget that was in it; spread, none of 40 and none of 20 did. A runner loaded for the whole check, as three busy processes
* on one CPU are, still slows every reading, so no order of readings by a wall clock settles it. A reader over its
* budget on every reading is still over it. `least` is updated in place.
*/
function settleReadings(least, budgets, retime) {
	for (let round = 0; round < RETIMES; round += 1) {
		let over = false;
		for (const [index, budget] of budgets.entries()) {
			const ms = least[index];
			if (ms <= budget) continue;
			over = true;
			least[index] = Math.min(ms, retime(index));
		}
		if (!over) break;
	}
	let overAt = -1;
	let worstSettledMs = 0;
	let worstBudgetShare = 0;
	for (const [index, budget] of budgets.entries()) {
		const ms = least[index];
		if (overAt < 0 && ms > budget) overAt = index;
		worstSettledMs = Math.max(worstSettledMs, ms);
		worstBudgetShare = Math.max(worstBudgetShare, ms / budget);
	}
	return {
		overAt,
		worstSettledMs,
		worstBudgetShare
	};
}
/** A generator of numbers in [0, 1) from one 32-bit seed (mulberry32), the same sequence on every platform. */
function generator(seed) {
	let state = seed >>> 0;
	return () => {
		state = state + 0x6d2b79f5 >>> 0;
		let value = state;
		value = Math.imul(value ^ value >>> 15, value | 1);
		value ^= value + Math.imul(value ^ value >>> 7, value | 61);
		return ((value ^ value >>> 14) >>> 0) / 4294967296;
	};
}
/** `text` repeated until it is `length` code units long, cut there. */
function pumped(text, length) {
	return text.repeat(Math.ceil(length / text.length)).slice(0, length);
}
/** Characters a mutation inserts besides those of the seeds and tokens: JSON's own, a NUL, and wide characters. */
const INSERTED = " {}[]\":,\\\0é😀";
/** The text `entry` stands for: itself, or its source pumped to its length in code units and cut by `measure` there. */
function corpusText(entry, measure) {
	return typeof entry === "string" ? entry : measure.cut(pumped(entry.source, entry.length), entry.length);
}
/**
* The corpus a reader check builds, its pumped texts as entries `corpusText` builds: the seeds; each token and each
* seed pumped to `bound` and to half of it; `randomTexts` texts of one to eight random tokens joined by nothing or a
* space; and `mutatedSeeds` seeds each changed by one to three inserts, deletes or swaps of neighbours; each cut by
* `measure` to at most `bound`. The same options build the same corpus. A bound that is no positive integer, an empty
* token or seed, or a seed longer than `bound`, is refused by a `RangeError`: none can be pumped, and the reader is
* never handed a text past the bound.
*/
function readerCorpusEntries(options, bound, measure) {
	const { seeds, tokens } = options;
	if (!Number.isInteger(bound) || bound < 1) throw new RangeError(`The corpus's ${measure.bound} is not a positive integer`);
	for (const [name, list] of [["token", tokens], ["seed", seeds]]) if (list.some((text) => text.length === 0)) throw new RangeError(`A ${name} of the corpus is empty`);
	if (seeds.some((seed) => measure.size(seed) > bound)) throw new RangeError(`A seed of the corpus is longer than its ${measure.bound}`);
	const random = generator(options.seed ?? 1);
	const pick = (list) => list[Math.floor(random() * list.length)];
	const half = Math.max(1, Math.floor(bound / 2));
	const corpus = [...seeds];
	for (const source of [...tokens, ...seeds]) corpus.push({
		source,
		length: bound
	}, {
		source,
		length: half
	});
	if (tokens.length > 0) for (let index = 0; index < (options.randomTexts ?? 3e3); index += 1) {
		const count = 1 + Math.floor(random() * 8);
		const parts = Array.from({ length: count }, () => pick(tokens));
		corpus.push(measure.cut(parts.join(random() < .5 ? "" : " "), bound));
	}
	const characters = [.../* @__PURE__ */ new Set([
		...seeds.join(""),
		...tokens.join(""),
		...INSERTED
	])];
	if (seeds.length > 0) for (let index = 0; index < (options.mutatedSeeds ?? 3e3); index += 1) {
		const text = [...pick(seeds)];
		const mutations = 1 + Math.floor(random() * 3);
		for (let step = 0; step < mutations; step += 1) {
			const at = Math.floor(random() * (text.length + 1));
			const kind = Math.floor(random() * 3);
			if (kind === 0) text.splice(at, 0, pick(characters));
			else if (kind === 1 && text.length > 1) text.splice(Math.min(at, text.length - 1), 1);
			else if (at + 1 < text.length) [text[at], text[at + 1]] = [text[at + 1], text[at]];
		}
		corpus.push(measure.cut(text.join(""), bound));
	}
	return corpus;
}
/** A request's measure: its length in UTF-16 code units, as `String.length` counts it, cut there. */
const CODE_UNITS = Object.freeze({
	bound: "maxCharacters",
	size: (text) => text.length,
	cut: (text, bound) => text.slice(0, bound)
});
/**
* The corpus `options` builds: the seeds; each token and each seed pumped to `maxCharacters` and to half of it;
* `randomTexts` requests of one to eight random tokens joined by nothing or a space; and `mutatedSeeds` seeds each
* changed by one to three inserts, deletes or swaps of neighbours; each at most `maxCharacters` code units. The same
* options build the same corpus. An empty token or seed, or a seed longer than `maxCharacters`, is refused by a
* `RangeError`: none can be pumped, and the reader is never handed a request past the bound.
*/
function requestReaderCorpus(options) {
	return readerCorpusEntries(options, options.maxCharacters, CODE_UNITS).map((entry) => corpusText(entry, CODE_UNITS));
}
/** `reader`'s verdict on `text`, and how many milliseconds the call took. */
function read$1(reader, text) {
	const start = performance.now();
	let answer;
	try {
		answer = Reflect.apply(reader, void 0, [text]);
	} catch {
		return {
			verdict: { kind: "threw" },
			ms: performance.now() - start
		};
	}
	const ms = performance.now() - start;
	const held = checkFunctionAnswer(READER_SLOT$1, answer, [text]);
	return {
		verdict: held.kind === "read" ? {
			kind: "read",
			reading: held.answer
		} : { kind: "wrong-form" },
		ms
	};
}
/** Whether two verdicts are one answer. */
function sameVerdict$1(a, b) {
	if (a.kind !== "read" || b.kind !== "read") return a.kind === b.kind;
	return JSON.stringify(a.reading) === JSON.stringify(b.reading);
}
/**
* `reader` checked over the corpus `options` builds: each request read forward and then in reverse order, a finding for
* each kind on the first request that shows it, the longest settled time and the largest share of its budget any
* reading took. A reading's budget is `budgetMsPerKiB` for each KiB of its request's UTF-8 bytes, and never less than
* `REQUEST_READER_BUDGET_FLOOR_MS`. A request over its budget on both its readings is timed five more times after both
* passes, spread as `settleReadings` spreads them, and the least of its times is its settled time, so a stall of the
* runner is not a finding. A `budgetMsPerKiB` that is not a finite positive
* number is refused by a `RangeError` before the corpus is built or any request read. Synchronous, and it never returns
* where the reader never does: run it in a bounded child (`runRequestReaderCheck`).
*/
function checkRequestReader(reader, options) {
	const budgetOf = readingBudget(options.budgetMsPerKiB ?? 4, 5);
	const corpus = requestReaderCorpus(options);
	const findings = /* @__PURE__ */ new Map();
	const find = (kind, text) => {
		if (!findings.has(kind)) findings.set(kind, text);
	};
	const least = [];
	const forward = corpus.map((text) => {
		const first = read$1(reader, text);
		least.push(first.ms);
		return first.verdict;
	});
	for (let index = corpus.length - 1; index >= 0; index -= 1) {
		const text = corpus[index];
		const first = forward[index];
		const again = read$1(reader, text);
		least[index] = Math.min(least[index], again.ms);
		if (!sameVerdict$1(first, again.verdict)) find("changed", text);
		if (first.kind === "threw") find("threw", text);
		else if (first.kind === "wrong-form") find("wrong-form", text);
		else if (!first.reading.admitted && !options.refusalCodes.includes(first.reading.refusal)) find("undeclared-refusal", text);
	}
	const settled = settleReadings(least, corpus.map(budgetOf), (index) => read$1(reader, corpus[index]).ms);
	if (settled.overAt >= 0) find("over-budget", corpus[settled.overAt]);
	return {
		findings: [...findings].map(([kind, text]) => ({
			kind,
			text
		})),
		inputs: corpus.length,
		worstSettledMs: settled.worstSettledMs,
		worstBudgetShare: settled.worstBudgetShare
	};
}
/**
* The most bytes the child's standard output and error may each hold: a report quotes at most one text for each kind
* of finding, a request of 65,536 units or a statement of 1 MiB, each at most six bytes a unit as JSON.
*/
const CHILD_OUTPUT_MAX_BYTES = 67108864;
/**
* Runs the check's module in a Node child under `--max-old-space-size` and a time limit, killed by SIGKILL at the limit,
* and answers the report on its last line of standard output, read with a trailing carriage return removed (Node on
* Windows ends lines with CRLF), or how it ended: `timeout` where the time limit killed it, reported as `ETIMEDOUT` on
* every platform, and `exit` where it exited other than 0 or by a signal, its heap limit among them, with the first line
* of its standard error that names a fatal error, or else its first. A child that cannot be spawned throws its error,
* and a last line that is no JSON throws a `SyntaxError`. The report is the module's to print, read as `Report` unchecked.
*/
function runReaderCheckChild(options) {
	const child = spawnSync(options.node, [`--max-old-space-size=${options.heapLimitMiB}`, options.module], {
		timeout: options.timeoutMs,
		killSignal: "SIGKILL",
		encoding: "utf8",
		maxBuffer: CHILD_OUTPUT_MAX_BYTES
	});
	const lines = (child.stderr ?? "").split("\n").map((line) => line.replace(/\r$/, ""));
	const firstErrorLine = lines.find((line) => line.includes("FATAL")) ?? lines.find((line) => line.trim() !== "") ?? "";
	const error = child.error;
	if (error?.code === "ETIMEDOUT") return {
		kind: "ended",
		reason: "timeout",
		exitCode: child.status,
		signal: child.signal,
		firstErrorLine
	};
	if (error !== void 0) throw error;
	if (child.status !== 0 || child.signal !== null) return {
		kind: "ended",
		reason: "exit",
		exitCode: child.status,
		signal: child.signal,
		firstErrorLine
	};
	const last = (child.stdout ?? "").replace(/\r?\n$/, "").split("\n").at(-1)?.replace(/\r$/, "") ?? "";
	return {
		kind: "checked",
		report: JSON.parse(last)
	};
}
/** Runs the request reader check's module in a bounded Node child, as `runReaderCheckChild` does. */
function runRequestReaderCheck(options) {
	return runReaderCheckChild(options);
}

// src/testing/confirmation-reader-check.ts
/**
* The author-time check of a package's confirmation reader, the function a statement language stated as data names at
* `/statementLanguageData/confirmation/function`. Studio calls that reader synchronously in its own process, with no
* worker and no timeout, for every statement a run or an analysis reads, handing it a text of at most the language's
* `confirmation.maxTextBytes` and never more than `CONFIRMATION_TEXT_MAX_BYTES` UTF-8 bytes: a reader that throws,
* answers outside its form, names an operation its language does not declare, or takes long misleads or blocks every
* statement of the language. So a package's tests hold its reader to this check before it ships, as they hold its
* request reader to `checkRequestReader`.
*
* `confirmationReaderCorpus` builds the statements the check reads with the request reader check's generator, from
* the author's seeds and tokens, with the bound in UTF-8 bytes: each token and seed is pumped to the language's own
* bound, the largest text Studio hands the reader, and every text is cut at a code point boundary. The pumped texts
* hold about (tokens + seeds) x 1.5 x the bound of text, more than a child's heap at a bound of 1 MiB, so
* `checkConfirmationReader` never holds them together: it builds each pumped text when it reads it and keeps only its
* verdict.
*
* The check reads each statement twice, forward and then in reverse order, reading each answer as Studio's host does: a
* throw, a throw inside the answer's check, which only a Proxy's trap can raise, is `threw`; a Proxy, a promise, its
* rejection handled so it never ends the process, and any answer off the `confirmation-reading` form
* (`checkFunctionAnswer`) are `wrong-form`; an operation outside the language's declared `confirmation.operations` is
* `undeclared-operation`; one statement answered two ways is `changed`; and a statement that stays over its budget on
* both readings and on each of five more calls after both passes (`settleReadings`) is `over-budget`. Where the options
* state a connection, both readings are told it, and each statement is read a third time, untimed and in a pass of its
* own, told none: a reader told a connection answers what it answers without one, or a refusal, and any other answer is
* `changed-by-connection`; a third reading that throws or is off the form is found as such. The check is a corpus, not
* a proof: a statement outside it can still take longer.
*
* The budget is linear in the text: `CONFIRMATION_READER_BUDGET_MS_PER_KIB` milliseconds for each KiB of its UTF-8
* bytes, and never less than `CONFIRMATION_READER_BUDGET_FLOOR_MS`. The rate holds the slowest reader Studio's own
* engines hold, measured on 2026-12-03 under Node 24 at 0.52 ms per KiB on a 1 MiB statement (534 ms, 0.23 s under
* Bun) and growing with the text from 0.18 ms per KiB at 64 KiB, with a margin of about four for slower runners, while
* a reader that is quadratic in its text, loops or allocates without bound fails it by far.
*
* A reader that never returns makes `checkConfirmationReader` never return, and one that allocates without bound makes
* it grow without bound, so the check is run in a bounded child: `runConfirmationReaderCheck` spawns Node under a heap
* limit and a time limit on a module the caller bundled, as `runRequestReaderCheck` does, with the same runner. A
* package runs it in its own tests: one bundles, with `Bun.build({ target: "node" })`, a module that imports
* `checkConfirmationReader` and the package's reader and prints the report as its last line of standard output, and
* runs it with a heap above the reader's working set at the bound and a time limit above the check's time. Measured on
* 2026-12-03 at a 1 MiB bound: the heaviest reader Studio's own engines hold needs more than 320 MiB of heap (it
* passed at 384) and its corpus about a minute, a lighter one fits 256 MiB in under half a minute.
*/
/** The milliseconds one reading may take for each KiB of its text's UTF-8 bytes, as `settleReadings` settles it. */
const CONFIRMATION_READER_BUDGET_MS_PER_KIB = 2;
/** The fewest milliseconds a reading may take whatever its length, as the request reader check's floor. */
const CONFIRMATION_READER_BUDGET_FLOOR_MS = 5;
/** The slot of a confirmation reader in the function table. */
const READER_SLOT = "/statementLanguageData/confirmation/function";
/** A statement's measure: its UTF-8 bytes, a lone surrogate as three, cut at a code point boundary. */
const UTF8_BYTES = Object.freeze({
	bound: "bound in UTF-8 bytes",
	size: utf8Length,
	cut: (text, bound) => {
		let bytes = 0;
		let index = 0;
		while (index < text.length) {
			const unit = text.charCodeAt(index);
			const pair = unit >= 55296 && unit <= 56319 && (text.charCodeAt(index + 1) & 64512) === 56320;
			const size = unit < 128 ? 1 : unit < 2048 ? 2 : pair ? 4 : 3;
			if (bytes + size > bound) break;
			bytes += size;
			index += pair ? 2 : 1;
		}
		return text.slice(0, index);
	}
});
/** The corpus's entries and their bound, `maxTextBytes` refused by a `RangeError` where it is neither null nor a positive integer. */
function entriesOf(options) {
	const declared = options.maxTextBytes;
	if (declared !== null && (!Number.isInteger(declared) || declared < 1)) throw new RangeError("The corpus's maxTextBytes is neither null nor a positive integer");
	return readerCorpusEntries(options, Math.min(declared ?? 1048576, CONFIRMATION_TEXT_MAX_BYTES), UTF8_BYTES);
}
/**
* The corpus `options` builds, every text built: the seeds; each token and each seed pumped to the bound and to half
* of it; `randomTexts` statements of one to eight random tokens joined by nothing or a space; and `mutatedSeeds` seeds
* each changed by one to three inserts, deletes or swaps of neighbours; each at most the bound in UTF-8 bytes, cut at a
* code point boundary. The bound is `maxTextBytes`, and `CONFIRMATION_TEXT_MAX_BYTES` where it is null or larger. The
* pumped texts alone hold about (tokens + seeds) x 1.5 x the bound of text, so this list is for a small bound;
* `checkConfirmationReader` builds them one at a time. The same options build the same corpus. `maxTextBytes` neither
* null nor a positive integer, an empty token or seed, or a seed longer than the bound, is refused by a `RangeError`.
*/
function confirmationReaderCorpus(options) {
	return entriesOf(options).map((entry) => corpusText(entry, UTF8_BYTES));
}
/**
* Gives a native promise a rejection handler that does nothing, so a rejection never ends the check's process, as
* Studio's host does; a promise of another kind is left as it is, since attaching a handler would run its own code.
*/
function settleIgnored(answer) {
	if (!(answer instanceof Promise)) return;
	if (Object.getPrototypeOf(answer) !== Promise.prototype || Object.hasOwn(answer, "constructor")) return;
	Reflect.apply(Promise.prototype.then, answer, [void 0, () => void 0]);
}
/** `reader`'s verdict on `args`, read as Studio's host reads it, and how many milliseconds the call took. */
function read(reader, args) {
	const start = performance.now();
	let answer;
	try {
		answer = Reflect.apply(reader, void 0, args);
	} catch {
		return {
			verdict: { kind: "threw" },
			ms: performance.now() - start
		};
	}
	const ms = performance.now() - start;
	if (typeof answer === "object" && answer !== null && types.isProxy(answer)) return {
		verdict: { kind: "wrong-form" },
		ms
	};
	settleIgnored(answer);
	try {
		const held = checkFunctionAnswer(READER_SLOT, answer, args);
		return {
			verdict: held.kind === "read" ? {
				kind: "read",
				reading: held.answer
			} : { kind: "wrong-form" },
			ms
		};
	} catch {
		return {
			verdict: { kind: "threw" },
			ms
		};
	}
}
/** Whether two verdicts are one answer. */
function sameVerdict(a, b) {
	if (a.kind !== "read" || b.kind !== "read") return a.kind === b.kind;
	return JSON.stringify(a.reading) === JSON.stringify(b.reading);
}
/**
* `connection` as the reader is told it, a deep-frozen copy.
*
* @throws {RangeError} For fields no host may hand, naming the field and never its value: a field of the contract, or
* one `withheld` names.
*/
function toldConnection(connection) {
	for (const name of Object.keys(connection.fields)) {
		if (isContractField(name)) throw new RangeError(`The connection's fields hold ${JSON.stringify(name)}, a field of the contract, which no reader is told`);
		if (connection.withheld.includes(name)) throw new RangeError(`The connection's fields hold ${JSON.stringify(name)}, which its withheld names`);
	}
	return freezeData(structuredClone(connection));
}
/**
* `reader` checked over the corpus `options` builds, each pumped text built when it is read and dropped after: each
* statement read forward and then in reverse order, a finding for each kind on the first statement that shows it, the
* longest settled time and the largest share of its budget any reading took. A reading's budget is `budgetMsPerKiB`
* for each KiB of its text's UTF-8 bytes, and never less than `CONFIRMATION_READER_BUDGET_FLOOR_MS`. A statement over
* its budget on both its readings is timed five more times after both passes, spread as `settleReadings` spreads them,
* and the least of its times is its settled time, so a stall of the runner is not a finding. A `budgetMsPerKiB` that
* is not a finite positive number, which would turn the budget off, is refused by a `RangeError`, as the corpus's
* options and a `connection` no host may hand (`toldConnection`) are. Synchronous, and it never returns where the
* reader never does: run it in a bounded child (`runConfirmationReaderCheck`).
*/
function checkConfirmationReader(reader, options) {
	const entries = entriesOf(options);
	const budgetOf = readingBudget(options.budgetMsPerKiB ?? 2, 5);
	const findings = /* @__PURE__ */ new Map();
	const find = (kind, text) => {
		if (!findings.has(kind)) findings.set(kind, text);
	};
	const textAt = (index) => corpusText(entries[index], UTF8_BYTES);
	const connection = options.connection === void 0 ? void 0 : toldConnection(options.connection);
	const readAt = (text) => read(reader, connection === void 0 ? [text] : [text, connection]);
	const least = [];
	const budgets = [];
	const forward = entries.map((_, index) => {
		const text = textAt(index);
		const first = readAt(text);
		least.push(first.ms);
		budgets.push(budgetOf(text));
		return first.verdict;
	});
	for (let index = entries.length - 1; index >= 0; index -= 1) {
		const text = textAt(index);
		const first = forward[index];
		const again = readAt(text);
		least[index] = Math.min(least[index], again.ms);
		if (!sameVerdict(first, again.verdict)) find("changed", text);
		if (first.kind === "threw") find("threw", text);
		else if (first.kind === "wrong-form") find("wrong-form", text);
		else if (first.reading.kind === "operations" && !first.reading.operations.every((name) => options.operations.includes(name))) find("undeclared-operation", text);
	}
	if (connection !== void 0) for (let index = entries.length - 1; index >= 0; index -= 1) {
		const text = textAt(index);
		const told = forward[index];
		const alone = read(reader, [text]).verdict;
		if (alone.kind !== "read") find(alone.kind, text);
		else if (told.kind === "read" && told.reading.kind !== "refusal" && !sameVerdict(told, alone)) find("changed-by-connection", text);
	}
	const settled = settleReadings(least, budgets, (index) => readAt(textAt(index)).ms);
	if (settled.overAt >= 0) find("over-budget", textAt(settled.overAt));
	return {
		findings: [...findings].map(([kind, text]) => ({
			kind,
			text
		})),
		inputs: entries.length,
		worstSettledMs: settled.worstSettledMs,
		worstBudgetShare: settled.worstBudgetShare
	};
}
/**
* Runs the confirmation reader check's module in a Node child under `--max-old-space-size` and a time limit, with the
* request reader check's runner (`runRequestReaderCheck`): the report on the child's last line of standard output, or
* `timeout` where the time limit killed it and `exit` where it ended otherwise, its heap limit among them.
*/
function runConfirmationReaderCheck(options) {
	return runReaderCheckChild(options);
}

// src/testing/memory-byte-transport.ts
/**
* The memory byte transport: a byte transport with no socket, for a package's client tests, whose answers the test
* states. It has the signature of `createByteTransport` plus the answerer, so it stands where a client takes its
* transport factory, `(options) => ByteTransport`, by partial application.
*
* It runs the wire transport's own code, not a copy of it: the checks when it is built (the failure factory, the write
* methods, the response-header selection, the socket bound, the scheme and TLS, the authority, the lookup source asked once with the origin's host,
* the connection headers and the request's header names, the signer), the checks of each request in the wire order,
* the header set handed to the signer and the one signer call with the Host the wire transport sends, the refusal of a
* 101 and of a 3xx with its status and selected headers, the response-header selection and the cap and the cut. So a
* client test cannot pass against a stand-in that accepts what the wire transport refuses.
*
* It differs from the wire transport only where there is no socket:
* - nothing is dialled and the lookup the source answered is never called;
* - `maxSockets` queues nothing: every request is signed and answered as it arrives;
* - `signalUntilSent` holds until the answerer is called, which is when the request is sent here;
* - `closesConnection` is checked and closes nothing;
* - a HEAD answers no body, whatever the answerer returns, as node:http reads none;
* - the answerer's headers are read as node:http reads a server's: `content-type`, `retry-after` and `location` the
*   first of repeated lines, `content-encoding` the lines joined with ", ", and the selection from every line in order;
* - the answerer's body is counted as one chunk, so the cap and the cut give what they give over a socket;
* - the answerer's promise is raced against the request's signal and close(), which fail it through the caller's
*   `failures` with the wire transport's sentences; an answerer that throws, or whose promise rejects, or whose answer
*   throws when it is read, rejects the request with what was thrown, so a test plants a transport failure by
*   throwing one built with `options.failures`.
*/
/** Headers node:http keeps the first of when a server repeats them; content-encoding is joined instead. */
const FIRST_OF_REPEATED = [
	"content-type",
	"retry-after",
	"location"
];
/** The answerer's header lines as node:http joins a server's, for the four the byte transport reads. */
function joinedHeaders(lines) {
	const joined = {};
	for (const [given, value] of lines) {
		const name = given.toLowerCase();
		if (FIRST_OF_REPEATED.includes(name)) {
			if (!Object.hasOwn(joined, name)) joined[name] = value;
		} else if (name === "content-encoding") joined[name] = Object.hasOwn(joined, name) ? `${joined[name]}, ${value}` : value;
	}
	return joined;
}
/**
* A byte transport answered by `answer` instead of a server, under the wire transport's rules; see the module
* docblock for the few places it differs. Built with the options a wire transport takes, and refused where it would be.
*/
function memoryByteTransport(options, answer) {
	const connection = byteConnection(options);
	const { failures } = connection;
	let closed = false;
	/** Each request the answerer has not answered yet, by the function that stops it; close() stops them all. */
	const active = /* @__PURE__ */ new Set();
	const admitted = admitter(failures, () => closed);
	return {
		async request(request) {
			const checked = checkedByteRequest(connection, request, admitted);
			const { method, target, signal, signalUntilSent } = checked;
			return new Promise((resolve, reject) => {
				let settled = false;
				const settle = () => {
					if (settled) return false;
					settled = true;
					active.delete(fail);
					signal.removeEventListener("abort", onAbort);
					signalUntilSent?.removeEventListener("abort", onAbortUnsent);
					return true;
				};
				const fail = (failure) => {
					if (settle()) reject(failure);
				};
				const onAbort = () => fail(abortFailure(failures, signal));
				const onAbortUnsent = () => fail(asNeverSent(abortFailure(failures, signalUntilSent)));
				active.add(fail);
				signal.addEventListener("abort", onAbort, { once: true });
				signalUntilSent?.addEventListener("abort", onAbortUnsent, { once: true });
				let headers;
				try {
					headers = signedByteHeaders(connection, checked);
				} catch (error) {
					fail(signerFailure(error));
					return;
				}
				if (settled) return;
				signalUntilSent?.removeEventListener("abort", onAbortUnsent);
				let answered;
				try {
					answered = Promise.resolve(answer(Object.freeze({
						method,
						target,
						headers: Object.freeze({ ...headers }),
						...checked.body === void 0 ? {} : { body: checked.body.bytes },
						signal
					})));
				} catch (error) {
					fail(error);
					return;
				}
				answered.then((given) => {
					if (settled) return;
					const lines = given.headers ?? [];
					const respond = byteAnswer(connection, checked, given.status, lines.flatMap(([name, value]) => [name, value]), joinedHeaders(lines));
					if (respond instanceof Error) {
						fail(respond);
						return;
					}
					const body = cappedBody(connection, checked);
					const chunk = method === "HEAD" || given.body === void 0 ? void 0 : Buffer.from(given.body);
					const taken = chunk === void 0 ? "kept" : body.take(chunk);
					if (taken instanceof Error) {
						fail(taken);
						return;
					}
					if (settle()) resolve(respond(body.bytes(), taken === "cut"));
				}).catch(fail);
			});
		},
		close() {
			closed = true;
			for (const stop of [...active]) stop(failures.failure("aborted", CLOSED));
		}
	};
}

// src/testing/frames.ts
/**
* The calls the memory test transport serves, the parts of their frames, and what it refuses of a frame.
*
* Every refusal names its rule, the call, the part of the call's frame it is about and a JSON Pointer rooted at that
* part. No refusal and no sentence carries a value of the frame: a sentence names the rule, the call, the part, the
* quoted pointer and, for a key, the quoted key.
*/
/** Every call the transport serves, by its contract name; a result source's two calls are `result.next` and `result.close`. */
const SERVED_CALLS = Object.freeze([
	"open",
	"close",
	"health",
	"console.execute",
	"console.cancel",
	"console.endScope",
	"console.transaction",
	"objects.tree",
	"objects.source",
	"objects.keyScan",
	"objects.edit",
	"objects.content",
	"objects.upload",
	"maintenance.run",
	"maintenance.preview",
	"monitoring.panel",
	"monitoring.poolStats",
	"testConnection.check",
	"agent.reading",
	"result.next",
	"result.close"
]);
/**
* The parts of a call a refusal can be about: the context the host passes, the request, the answer, and the session
* handle or result source the call is made on, which never crosses.
*/
const FRAME_PARTS = Object.freeze([
	"context",
	"request",
	"answer",
	"handle"
]);
/** Every rule a frame refusal can name. */
const FRAME_REFUSAL_RULES = Object.freeze([
	/** A key the part's shape does not define; `name` is the key. */
	"frame-key-unknown",
	/** A key the part's shape requires and the part lacks; `name` is the key. */
	"frame-key-missing",
	/** A value of the wrong type or outside its vocabulary, an accessor, or a list with a hole. */
	"frame-value-unreadable",
	/** What one side handed that the value codec's JSON round trip changes or drops. */
	"round-trip-changed",
	/** A session handle the served instance does not hold open: closed, or not one it handed out. */
	"session-not-open",
	/** A result source the served instance does not hold open: closed, or not one it handed out. */
	"result-not-open"
]);
/** Thrown with every refusal of one frame, its message their sentences. */
var FrameRefusalError = class extends Error {
	refusals;
	constructor(refusals) {
		super(refusals.map(frameRefusalSentence).join(" "));
		this.name = "FrameRefusalError";
		this.refusals = Object.freeze([...refusals]);
	}
};
/**
* A refusal in one sentence for people, naming the call, the part, where it is and, for a key, which, the pointer and
* the key quoted as JSON strings so the sentence stays one line; never a value of the frame.
*/
function frameRefusalSentence(refusal) {
	const at = refusal.pointer === "" ? "the top level" : JSON.stringify(refusal.pointer);
	const name = JSON.stringify(refusal.name ?? "");
	const where = `the ${refusal.part} of the ${refusal.call} frame`;
	switch (refusal.rule) {
		case "frame-key-unknown": return `The key ${name} at ${at} of ${where} is one its shape does not define.`;
		case "frame-key-missing": return `The key ${name} at ${at} of ${where} is missing, and its shape requires it.`;
		case "frame-value-unreadable": return `The value at ${at} of ${where} is an accessor, a list with a hole, or not of the type its shape defines there.`;
		case "round-trip-changed": return `The value at ${at} of ${where} does not cross unchanged, since the value codec's JSON round trip changes or drops it.`;
		case "session-not-open": return `The session handle at ${at} of the ${refusal.call} call is not one the served instance holds open, so no frame was sent.`;
		case "result-not-open": return `The result source at ${at} of the ${refusal.call} call is not one the served instance holds open, so no frame was sent.`;
	}
}

// src/testing/refused-port.ts
/**
* The loopback port a test dials when it needs the operating system to refuse a connection.
*
* A port a test bound on port 0, read and closed again is not refused for long: under a parallel test runner another
* process's bind on port 0 can be handed the same port before the dial, and the dial then reaches that live listener.
* Port 4 is never handed out that way, on any of the three platforms the tests run on.
*
* On Linux it lies below `net.ipv4.ip_unprivileged_port_start` (1024 by default), so no unprivileged process can bind
* it, and outside `net.ipv4.ip_local_port_range` (32768 to 60999 by default), so no bind on port 0 and no outgoing
* connection's local port is ever it, for TCP and UDP alike. On macOS the ephemeral range is
* `net.inet.ip.portrange.first` to `net.inet.ip.portrange.last` (49152 to 65535 by default) for TCP and UDP, and Node
* and Bun never ask for the low range below 1024. On Windows the dynamic port range is 49152 to 65535 by default for
* TCP and for UDP; a refused loopback connect takes about 2 seconds there, because Windows retries the SYN after the
* reset, so a test runs such dials concurrently. IANA lists port 4 as unassigned, and it is not on the Fetch standard's
* bad port list, which makes Node's `fetch` refuse port 1 before any dial.
*
* macOS and Windows let an unprivileged process bind a port below 1024 explicitly, so a test must never bind this one;
* tests/unit/no-bind-then-close-port.test.ts refuses a `listen` or `bind` call on it in the repository.
*/
const REFUSED_LOOPBACK_PORT = 4;

// src/testing/round-trip.ts
/**
* The round trip comparison: what one side handed, compared deep-equal with
* what the other side decoded, rather than copied with `structuredClone`, so whatever the value codec's JSON round trip
* changes or drops is refused by name instead of reaching the other side silently.
*
* The sent value is walked by its own property descriptors, never calling a getter. Refused as `round-trip-changed`,
* at the first pointer of each difference: a symbol-keyed property, at the pointer of the object that holds it, since
* a JSON Pointer cannot name a symbol; a non-enumerable own property and an accessor, at their pointers; an array's
* own property that is not an index, at the array; a key the other side lacks or has extra, at the key; a length that
* differs, at the list; and a leaf that differs. Compared equal, as the codec defines them: `-0` and `0`; NaN and NaN;
* a `Uint8Array`, or any subclass such as a Buffer, and a plain `Uint8Array` of the same bytes; a valid `Date`, or a
* subclass, and a `Date` of the same time; an object with no prototype and one with `Object.prototype`, of the same
* members. A `Uint8Array` and a `Date` are compared by their bytes and their time alone.
*
* It runs only on a value the codec encoded, so it meets no array hole and nothing outside the codec's domain.
*/
const INDEX = /^(?:0|[1-9][0-9]*)$/;
/** Whether `value` is an object with `Object.prototype` or no prototype, and not an array. */
function isDataObject(value) {
	if (typeof value !== "object" || value === null || Array.isArray(value)) return false;
	const prototype = Object.getPrototypeOf(value);
	return prototype === Object.prototype || prototype === null;
}
function sameBytes(sent, received) {
	if (!(received instanceof Uint8Array) || received.length !== sent.length) return false;
	for (let index = 0; index < sent.length; index += 1) if (sent[index] !== received[index]) return false;
	return true;
}
/** Whether two leaves are equal as the codec carries them: `===`, with NaN equal to NaN. */
function sameLeaf(sent, received) {
	return sent === received || Number.isNaN(sent) && Number.isNaN(received);
}
/**
* The members of `sent`, an array or a data object, at `pointer`, compared with `received`'s. Its own keys are read by
* descriptor: a symbol key, a non-enumerable property, an accessor, and an array's non-index key are each refused; the
* data members that cross are answered for the caller to compare.
*/
function crossingMembers(sent, pointer, skip, changed) {
	const array = Array.isArray(sent);
	const members = [];
	let holderRefused = false;
	for (const key of Reflect.ownKeys(sent)) {
		if (typeof key === "symbol" || array && key !== "length" && !INDEX.test(key)) {
			if (!holderRefused) changed.push(pointer);
			holderRefused = true;
			continue;
		}
		if (array && key === "length" || skip.includes(key)) continue;
		const descriptor = Object.getOwnPropertyDescriptor(sent, key);
		if (!("value" in descriptor) || descriptor.enumerable !== true) changed.push(pointerTo(pointer, key));
		else members.push([key, descriptor.value]);
	}
	return members;
}
/** Every pointer at which `received` differs from `sent`, into `changed`. */
function compare(sent, received, pointer, skip, changed) {
	if (sent instanceof Uint8Array) {
		if (!sameBytes(sent, received)) changed.push(pointer);
		return;
	}
	if (sent instanceof Date) {
		if (!(received instanceof Date) || received.getTime() !== sent.getTime()) changed.push(pointer);
		return;
	}
	if (Array.isArray(sent)) {
		if (!Array.isArray(received) || received.length !== sent.length) {
			changed.push(pointer);
			return;
		}
		for (const [key, item] of crossingMembers(sent, pointer, skip, changed)) compare(item, received[Number(key)], pointerTo(pointer, key), [], changed);
		return;
	}
	if (isDataObject(sent)) {
		if (!isDataObject(received)) {
			changed.push(pointer);
			return;
		}
		const fields = received;
		for (const [key, item] of crossingMembers(sent, pointer, skip, changed)) if (Object.hasOwn(received, key)) compare(item, fields[key], pointerTo(pointer, key), [], changed);
		else changed.push(pointerTo(pointer, key));
		for (const key of Object.keys(received)) if (!Object.hasOwn(sent, key) && !skip.includes(key)) changed.push(pointerTo(pointer, key));
		return;
	}
	if (!sameLeaf(sent, received)) changed.push(pointer);
}
/**
* Every way `received`, what one side decoded, differs from `sent`, what the other side handed, each refused as
* `round-trip-changed` at its pointer into the part `at` names, in the order `sent` is walked. Top-level keys `at.skip`
* names are compared nowhere here. A getter of `sent` is never called.
*/
function roundTripRefusals(sent, received, at) {
	const changed = [];
	compare(sent, received, "", at.skip ?? [], changed);
	return changed.map((pointer) => ({
		rule: "round-trip-changed",
		call: at.call,
		part: at.part,
		pointer
	}));
}

// src/testing/absent-cells.ts
/**
* The absent cells of a batch of a result that states sparse rows, as the memory test transport carries them.
*
* In such a result a row's own cell whose value is `undefined` is a member the row lacks (`ResultSource.sparseRows`).
* JSON has no `undefined`, so the batch's frame carries `null` in each absent place and `absent`, the `[row, cell]`
* index pair of each such place in ascending order, present only when the batch has one (`RowBatchFrame`). A row's
* measured size is then the UTF-8 length of its JSON text in the frame, as the pump measures an absent cell as `null`.
* `sparseFrameOfBatch` writes that form on the provider's side, and `sparseBatchOfFrame` reads it back on the host's.
*/
/** The refusal of the `result.next` answer at `pointer`, thrown. */
function refuseAt(pointer) {
	throw new FrameRefusalError([{
		rule: "frame-value-unreadable",
		call: "result.next",
		part: "answer",
		pointer
	}]);
}
/**
* `batch`, what a source of a result that states sparse rows answered, in its frame form: a copy whose rows have
* `null` in each place where a row's own cell is `undefined`, an array hole kept a hole, with `absent` naming those
* places when there is one. A batch that is no plain record, or whose `rows` is not an own data array, is answered as it is, and a
* row that is not an array is kept as it is, so the frame's reader refuses each by its shape.
*
* @throws {FrameRefusalError} For a batch that holds a key `absent` of its own, which the frame keeps for its pairs.
*/
function sparseFrameOfBatch(batch) {
	if (!isPlainRecord(batch)) return batch;
	if (readOwn(batch, "absent").kind !== "absent") refuseAt("/absent");
	const rows = readOwn(batch, "rows");
	if (rows.kind !== "data" || !Array.isArray(rows.value)) return batch;
	const absent = [];
	const framedRows = rows.value.map((row, rowIndex) => {
		if (!Array.isArray(row)) return row;
		const cells = row;
		const framed = new Array(cells.length);
		for (let cellIndex = 0; cellIndex < cells.length; cellIndex += 1) {
			if (!(cellIndex in cells)) continue;
			const cell = cells[cellIndex];
			if (cell === void 0) absent.push([rowIndex, cellIndex]);
			framed[cellIndex] = cell === void 0 ? null : cell;
		}
		return framed;
	});
	const fields = batch;
	return {
		...Object.fromEntries(Object.keys(batch).map((key) => [key, key === "rows" ? framedRows : fields[key]])),
		...absent.length > 0 ? { absent } : {}
	};
}
/**
* The batch `frame`, a decoded `result.next` answer its shape admitted, as the host receives it: `frame` itself when it
* carries no `absent`, and otherwise its rows copied with `undefined` in each place a pair names.
*
* @throws {FrameRefusalError} As `frame-value-unreadable` at `/absent` for an `absent` on a result `sparseRows` does
* not state, or an empty one, and at the pair for a pair that is not two indexes of a cell of the batch, that does not
* follow the pair before it in ascending order, or that names a cell that is not `null`.
*/
function sparseBatchOfFrame(frame, sparseRows) {
	const { absent, ...batch } = frame;
	if (absent === void 0) return frame;
	if (!sparseRows || absent.length === 0) refuseAt("/absent");
	const rows = frame.rows.map((row) => [...row]);
	let previous;
	absent.forEach((pair, index) => {
		const at = pointerTo("/absent", index);
		if (pair.length !== 2) refuseAt(at);
		const [row, cell] = pair;
		if (!Number.isSafeInteger(row) || !Number.isSafeInteger(cell) || row < 0 || cell < 0) refuseAt(at);
		if (row >= rows.length || cell >= rows[row].length) refuseAt(at);
		if (previous !== void 0 && (row < previous[0] || row === previous[0] && cell <= previous[1])) refuseAt(at);
		if (rows[row][cell] !== null) refuseAt(at);
		rows[row][cell] = void 0;
		previous = [row, cell];
	});
	return {
		...batch,
		rows
	};
}

// src/testing/shapes.ts
/**
* The closed shape of every part of every frame the memory test transport carries.
*
* Each part of a call's frame is read as the call type it carries: a record names every member of its type, required
* or optional as the type has it, and refuses any other key; a value is read by type, and a vocabulary the types state
* only as a union is read against a `Record<Union, true>` literal, so a member added to a call type, or to one of its
* unions, fails typecheck here until its reader names it. Each record reader is declared as `ShapeOf` its type, a
* mapped type that requires one entry per member, marked `required` or `optional` as the member is: a member is
* optional exactly when the type admits a value without it. A union of records is read as the one form its keys name,
* a request that names its action or its panel as that action's or that panel's shape, a source part as the form its
* `unavailable` and `statement` keys name, and a map with free keys, the tree's counts, key by key. A timestamp member is read as a valid `Date`, the value the codec decodes its timestamp to.
*
* A reader reads a value `decodeValue` produced, so every record is a plain object and every list dense and no longer
* than the frame text. It still reads every key by its own descriptor, never calling a getter, and stops a list at its
* first hole, so a value no frame produced is refused by name rather than walked to its length.
*/
const unreadable = (pointer, found) => {
	found.push({
		rule: "frame-value-unreadable",
		pointer
	});
};
/** A reader of the values `admits` answers true for. */
function value(admits) {
	return (item, pointer, found) => {
		if (!admits(item)) unreadable(pointer, found);
	};
}
const text = value((item) => typeof item === "string");
const number = value((item) => typeof item === "number");
const boolean = value((item) => typeof item === "boolean");
const textOrNumber = value((item) => typeof item === "string" || typeof item === "number");
const exactlyTrue = value((item) => item === true);
const exactlyFalse = value((item) => item === false);
/** A valid `Date`, a subclass included: what the value codec decodes a timestamp to. */
const timestamp = value((item) => item instanceof Date && !Number.isNaN(item.getTime()));
/** Bytes: the plain `Uint8Array` the value codec decodes them to. */
const bytes = value((item) => item instanceof Uint8Array);
/** Any value in the codec's domain: the decoder admitted it. */
const anyValue = () => {};
/** A reader of the strings `vocabulary` has as keys. */
function vocabulary(words) {
	return value((item) => typeof item === "string" && Object.hasOwn(words, item));
}
function nullable(reader) {
	return (item, pointer, found) => {
		if (item !== null) reader(item, pointer, found);
	};
}
/**
* A reader of a list whose items `reader` reads. Items are read by index and by their own descriptors; the first hole
* or accessor is refused and ends the list, so no loop runs to the length of a list no frame produced.
*/
function listOf(reader) {
	return (item, pointer, found) => {
		if (!Array.isArray(item)) return unreadable(pointer, found);
		for (let index = 0; index < item.length; index += 1) {
			const at = pointerTo(pointer, index);
			const read = readOwn(item, String(index));
			if (read.kind !== "data") return unreadable(at, found);
			reader(read.value, at, found);
		}
	};
}
/**
* A reader of a closed record of `shape`: every own key, enumerable or not, is one the shape defines, or of the form
* `others` admits, each required key is present, and each member is a data property its reader admits. A getter is
* never called.
*/
function record(shape, others) {
	const entries = shape;
	return (item, pointer, found) => {
		if (!isPlainRecord(item)) return unreadable(pointer, found);
		const keys = Object.getOwnPropertyNames(item);
		for (const key of keys) {
			const at = pointerTo(pointer, key);
			const other = others !== void 0 && others.name.test(key) ? { optional: others.reader } : void 0;
			const entry = Object.hasOwn(entries, key) ? entries[key] : other;
			if (entry === void 0) {
				found.push({
					rule: "frame-key-unknown",
					pointer: at,
					name: key
				});
				continue;
			}
			const read = readOwn(item, key);
			if (read.kind !== "data") unreadable(at, found);
			else ("required" in entry ? entry.required : entry.optional)(read.value, at, found);
		}
		for (const [key, entry] of Object.entries(entries)) if ("required" in entry && !keys.includes(key)) found.push({
			rule: "frame-key-missing",
			pointer: pointerTo(pointer, key),
			name: key
		});
	};
}
/**
* A reader of a record whose every own key, enumerable or not, is free, each a data property whose value `reader`
* reads; a getter is never called, and any other value is refused at its pointer.
*/
function mapOf(reader) {
	return (item, pointer, found) => {
		if (!isPlainRecord(item)) return unreadable(pointer, found);
		for (const key of Object.getOwnPropertyNames(item)) {
			const at = pointerTo(pointer, key);
			const read = readOwn(item, key);
			if (read.kind !== "data") unreadable(at, found);
			else reader(read.value, at, found);
		}
	};
}
/** The form of the closed shape `shape`. */
function form(shape) {
	return {
		keys: Object.keys(shape),
		read: record(shape)
	};
}
/**
* A reader of a record that is exactly one of `forms`, closed shapes whose keys are pairwise distinct, told apart by
* its keys: a record with a key of exactly one form is read as that form, and any other value, a record with keys of
* two forms or of none among them, is refused at its pointer.
*/
function oneOfRecords(forms) {
	return (item, pointer, found) => {
		const keys = isPlainRecord(item) ? Object.getOwnPropertyNames(item) : [];
		const [only, ...others] = forms.filter((candidate) => keys.some((key) => candidate.keys.includes(key)));
		if (only === void 0 || others.length > 0) return unreadable(pointer, found);
		only.read(item, pointer, found);
	};
}
/**
* A reader of a record that is exactly one of two closed shapes, told apart by its keys: a record with a key of one
* shape and none of the other is read as that shape, and any other value is refused at its pointer.
*/
function eitherRecord(first, second) {
	const firstKeys = Object.keys(first);
	const secondKeys = Object.keys(second);
	const readFirst = record(first);
	const readSecond = record(second);
	return (item, pointer, found) => {
		const keys = isPlainRecord(item) ? Object.getOwnPropertyNames(item) : [];
		const isFirst = keys.some((key) => firstKeys.includes(key));
		if (isFirst === keys.some((key) => secondKeys.includes(key))) return unreadable(pointer, found);
		(isFirst ? readFirst : readSecond)(item, pointer, found);
	};
}
const required = (reader) => ({ required: reader });
const optional = (reader) => ({ optional: reader });
const TLS_MODES = Object.freeze({
	disable: true,
	require: true,
	"verify-system": true,
	"verify-ca": true,
	"verify-full": true
});
const EGRESS_SOURCES = Object.freeze({
	default: true,
	set: true
});
const VECTOR_KINDS = Object.freeze({
	dense: true,
	sparse: true,
	multi: true
});
const VECTOR_DTYPES = Object.freeze({
	float32: true,
	float64: true,
	float16: true,
	bfloat16: true,
	int8: true,
	uint8: true,
	binary: true
});
const SPARSE_ENCODINGS = Object.freeze({
	"index-map": true,
	"indices-values": true
});
const OPEN_TRANSACTIONS = Object.freeze({
	none: true,
	"rolled-back": true
});
/** The modes of a read-only execute, `READ_ONLY_MODES`, typed so every mode has a word. */
const READ_ONLY_MODE_WORDS = Object.freeze({
	execute: true,
	"estimate-plan": true
});
const SESSION_STATE_WORDS = Object.freeze({
	"in-transaction": true,
	"not-in-transaction": true,
	unknown: true
});
const readBegin = record({
	action: required(vocabulary(Object.freeze({ begin: true }))),
	requireReportedState: optional(exactlyTrue)
});
const readOtherAction = record({ action: required(vocabulary(Object.freeze({
	commit: true,
	rollback: true,
	state: true
}))) });
/**
* A transaction request, read as the closed shape of the action it names: a record whose `action` is the data value
* `begin` is read as a begin, which may carry `requireReportedState`, and any other value as one of the other actions,
* which refuses `requireReportedState` as a key it does not define and an `action` that is missing, an accessor or no
* action. The `action` is read by its own descriptor, so a getter is never called.
*/
const transactionRequest = (item, pointer, found) => {
	const action = readOwn(item, "action");
	(isPlainRecord(item) && action.kind === "data" && action.value === "begin" ? readBegin : readOtherAction)(item, pointer, found);
};
const path = listOf(text);
/**
* A foreign key's referenced table's path: one to `ANSWER_LIST_MAX.referencedPath` segments, none empty, as
* `checkTreeAnswer` reads it.
*/
const referencedPath = (item, pointer, found) => {
	if (!Array.isArray(item) || item.length === 0 || item.length > ANSWER_LIST_MAX.referencedPath) return unreadable(pointer, found);
	listOf(value((segment) => typeof segment === "string" && segment !== ""))(item, pointer, found);
};
/** The closed shape of each tree request, by the action it names. */
const TREE_REQUESTS = Object.freeze({
	containers: record({
		action: required(vocabulary(Object.freeze({ containers: true }))),
		parent: optional(path)
	}),
	count: record({
		action: required(vocabulary(Object.freeze({ count: true }))),
		container: required(path)
	}),
	list: record({
		action: required(vocabulary(Object.freeze({ list: true }))),
		container: required(path),
		kind: required(text)
	}),
	describe: record({
		action: required(vocabulary(Object.freeze({ describe: true }))),
		path: required(path),
		kind: required(text)
	}),
	describeMany: record({
		action: required(vocabulary(Object.freeze({ describeMany: true }))),
		container: required(path),
		kind: required(text),
		limit: optional(number),
		defaultSql: optional(exactlyTrue)
	})
});
/**
* A tree request, read as the closed shape of the action it names: a record whose `action` is the data value of one
* of `TREE_ACTIONS` is read as that action's request, which refuses a member of another action as a key it does not
* define. A record without `action` is refused as `frame-key-missing` there, and one whose `action` is an accessor or
* no action as `frame-value-unreadable` there; any other value is refused at its pointer. The `action` is read by its
* own descriptor, so a getter is never called.
*/
const treeRequest = (item, pointer, found) => {
	if (!isPlainRecord(item)) return unreadable(pointer, found);
	const read = readOwn(item, "action");
	const at = pointerTo(pointer, "action");
	if (read.kind === "absent") {
		found.push({
			rule: "frame-key-missing",
			pointer: at,
			name: "action"
		});
		return;
	}
	const word = read.kind === "data" ? read.value : void 0;
	if (typeof word !== "string" || !Object.hasOwn(TREE_REQUESTS, word)) return unreadable(at, found);
	TREE_REQUESTS[word](item, pointer, found);
};
/** A kind count: the sentence of a refused read, or a count, with what bounded it where a sample did. */
const kindCount = eitherRecord({ unavailable: required(text) }, {
	count: required(number),
	sampledFrom: optional(text)
});
const readRange = oneOfRecords([
	form({ key: required(text) }),
	form({ prefix: required(text) }),
	form({
		start: required(text),
		end: required(text)
	})
]);
const PROVENANCES = Object.freeze({ sampled: true });
const columnSchema = record({
	name: required(text),
	type: required(text),
	baseType: optional(text),
	declaredType: optional(text),
	nullable: required(boolean),
	isPrimary: required(boolean),
	defaultValue: optional(text),
	defaultExpression: optional(text),
	provenance: optional(vocabulary(PROVENANCES)),
	projectable: optional(boolean)
});
const INDEX_CONSTRAINTS = Object.freeze({
	"primary-key": true,
	unique: true,
	"foreign-key": true,
	exclusion: true
});
const indexSchema = record({
	name: required(text),
	columns: required(listOf(text)),
	unique: required(boolean),
	constraint: optional(vocabulary(INDEX_CONSTRAINTS))
});
const unavailableIndexes = record({ unavailable: required(text) });
/** An object's indexes: a list of indexes, or the engine's sentence for a read that was refused. */
const indexes = (item, pointer, found) => {
	if (Array.isArray(item)) listOf(indexSchema)(item, pointer, found);
	else unavailableIndexes(item, pointer, found);
};
const objectDetail = record({
	path: required(path),
	columns: required(listOf(columnSchema)),
	indexes: required(indexes),
	foreignKeys: required(listOf(record({
		columnName: required(text),
		referencedTable: required(text),
		referencedPath: optional(referencedPath),
		referencedColumn: required(text)
	}))),
	exclusionConstraints: optional(listOf(record({
		name: required(text),
		definition: required(text)
	})))
});
/**
* A tree answer, exactly one of its five forms, told apart by its keys. The frame reader reads shapes only: which form
* answers which action is the host's answer reader's.
*/
const treeAnswer = oneOfRecords([
	form({
		containers: required(listOf(record({
			path: required(path),
			name: required(text),
			level: required(number),
			isSessionDefault: optional(boolean),
			kinds: optional(listOf(text))
		}))),
		needsConfiguration: optional(text)
	}),
	form({ counts: required(mapOf(kindCount)) }),
	form({ objects: required(listOf(record({
		path: required(path),
		name: required(text),
		kind: required(text),
		status: optional(text),
		rowCount: optional(number),
		sizeBytes: optional(number),
		readRanges: optional(listOf(readRange))
	}))) }),
	form({ detail: required(objectDetail) }),
	form({
		details: required(listOf(objectDetail)),
		truncated: optional(record({
			limit: required(number),
			reason: required(text)
		}))
	})
]);
const SOURCE_FORMS = Object.freeze({
	complete: true,
	partial: true
});
const SOURCE_ORIGINS = Object.freeze({
	stored: true,
	regenerated: true,
	rendered: true
});
const readOfferedEdit = record({ offered: required(exactlyTrue) });
const readRefusedEdit = record({
	offered: required(exactlyFalse),
	reason: required(text)
});
/** A part's edit: refused with its sentence where it has a `reason` key, offered otherwise. */
const partEdit = (item, pointer, found) => {
	(isPlainRecord(item) && Object.hasOwn(item, "reason") ? readRefusedEdit : readOfferedEdit)(item, pointer, found);
};
const readReadablePart = record({
	id: required(text),
	label: required(text),
	text: required(text),
	language: required(text),
	form: required(vocabulary(SOURCE_FORMS)),
	origin: required(vocabulary(SOURCE_ORIGINS)),
	truncated: optional(record({
		limit: required(number),
		reason: required(text)
	})),
	edit: optional(partEdit)
});
const readRefusedPart = record({
	id: required(text),
	label: required(text),
	unavailable: required(text)
});
const readStatementPart = record({
	id: required(text),
	label: required(text),
	unavailable: required(text),
	statement: required(exactlyTrue)
});
/**
* A source part, read as the form its keys name: the engine's statement where it has `unavailable` and `statement`
* keys, the engine's sentence for a part it cannot read where it has `unavailable` alone, and a readable part
* otherwise. So a text beside `unavailable` is a key the sentence's form cannot have. The frame reader reads shapes only:
* an empty text, a sentence past its bound and a repeated id are the host's answer check's.
*/
const sourcePart = (item, pointer, found) => {
	const keys = isPlainRecord(item) ? Object.getOwnPropertyNames(item) : [];
	(!keys.includes("unavailable") ? readReadablePart : keys.includes("statement") ? readStatementPart : readRefusedPart)(item, pointer, found);
};
const sourceRequest = record({
	path: required(path),
	kind: required(text)
});
/** A source document: its path, its kind and its parts, each read as its form (`sourcePart`). */
const sourceAnswer = record({
	path: required(path),
	kind: required(text),
	parts: required(listOf(sourcePart))
});
const keyScanRequest = record({
	cursor: required(text),
	pattern: optional(text),
	count: required(number),
	level: optional(exactlyTrue),
	database: optional(number)
});
const READ_OUTCOME_SCOPES = Object.freeze({
	incomplete: true,
	unknown: true
});
/**
* A key scan page: its keys, a level page's folders, cursor, descriptors by key and total, whether it describes one node
* of a clustered deployment, and what it skipped and could not establish.
*/
const keyScanAnswer = record({
	keys: required(listOf(text)),
	prefixes: optional(listOf(text)),
	cursor: required(text),
	types: required(mapOf(text)),
	total: required(number),
	clustered: optional(boolean),
	skipped: optional(record({
		count: required(number),
		reason: required(text)
	})),
	readOutcome: optional(record({
		scope: required(vocabulary(READ_OUTCOME_SCOPES)),
		endReason: required(text),
		provenLoss: optional(listOf(text))
	}))
});
/**
* A record read as the closed shape of one of `arms`, chosen by its own data member `key`, a text or a boolean, by its
* text: a record without `key` is refused as `frame-key-missing` there, one whose `key` is an accessor or names no arm
* as `frame-value-unreadable` there, and any other value at its pointer. The member is read by its own descriptor, so
* a getter is never called.
*/
function byMember(key, arms) {
	return (item, pointer, found) => {
		if (!isPlainRecord(item)) return unreadable(pointer, found);
		const read = readOwn(item, key);
		const at = pointerTo(pointer, key);
		if (read.kind === "absent") {
			found.push({
				rule: "frame-key-missing",
				pointer: at,
				name: key
			});
			return;
		}
		const chosen = read.kind === "data" ? read.value : void 0;
		const name = typeof chosen === "string" || typeof chosen === "boolean" ? String(chosen) : void 0;
		if (name === void 0 || !Object.hasOwn(arms, name)) return unreadable(at, found);
		arms[name](item, pointer, found);
	};
}
const EDIT_STRATEGIES = Object.freeze({
	"guarded-atomic-batch": true,
	"transactional-replace": true,
	"replace-in-place-statement": true,
	"replace-in-place-command": true,
	"alter-in-place": true,
	"temp-name-test-create": true
});
const EDIT_CONSEQUENCE_CLASSES = Object.freeze({
	"replaces-whole-container": true,
	"destroys-sibling-part": true,
	"destroys-overloads": true,
	"destroys-index": true,
	"destroys-comment": true,
	"forks-object": true,
	"transfers-security-principal": true,
	"changes-module-semantics": true
});
const EDIT_REFUSAL_CLASSES = Object.freeze({
	identity: true,
	privilege: true,
	definition: true,
	guard: true,
	unsupported: true
});
const REVISION_SCOPES = Object.freeze({
	server: true,
	connection: true
});
/** An edit step's segment: the package's text or a range of the reader's text, by its `from`. */
const editSegment = byMember("from", {
	provider: record({
		from: required(text),
		text: required(text)
	}),
	user: record({
		from: required(text),
		start: required(number),
		end: required(number)
	})
});
const editStep = record({
	text: required(text),
	language: required(text),
	segments: required(listOf(editSegment))
});
/** An edit unit: statements or one command, by its `medium`. */
const editUnit = byMember("medium", {
	statement: record({
		medium: required(text),
		steps: required(listOf(editStep))
	}),
	command: record({
		medium: required(text),
		name: required(text),
		arguments: required(listOf(text)),
		payload: required(editStep),
		trailing: optional(listOf(text)),
		payloadLabel: optional(text)
	})
});
const editPin = byMember("mode", {
	asserted: record({
		mode: required(text),
		setting: required(text),
		value: required(text)
	}),
	pinned: record({
		mode: required(text),
		setting: required(text),
		value: required(text)
	})
});
const editRevision = byMember("check", {
	guarded: record({
		check: required(text),
		token: required(text),
		basis: required(text),
		scope: required(vocabulary(REVISION_SCOPES))
	}),
	compared: record({
		check: required(text),
		token: required(text),
		basis: required(text),
		scope: required(vocabulary(REVISION_SCOPES))
	}),
	unavailable: record({
		check: required(text),
		reason: required(text)
	})
});
/** The revision an apply request hands back: an `unavailable` one carries no reason, the others as answered. */
const editApplyRevision = byMember("check", {
	guarded: record({
		check: required(text),
		token: required(text),
		basis: required(text),
		scope: required(vocabulary(REVISION_SCOPES))
	}),
	compared: record({
		check: required(text),
		token: required(text),
		basis: required(text),
		scope: required(vocabulary(REVISION_SCOPES))
	}),
	unavailable: record({ check: required(text) })
});
const editConsequence = record({
	loses: required(vocabulary(EDIT_CONSEQUENCE_CLASSES)),
	fact: required(record({
		source: required(text),
		observed: required(text)
	}))
});
const editPosition = byMember("within", {
	user: record({
		within: required(text),
		line: required(number),
		column: required(number)
	}),
	outside: record({ within: required(text) }),
	none: record({ within: required(text) })
});
const editRefusal = record({
	refusal: required(vocabulary(EDIT_REFUSAL_CLASSES)),
	sentence: required(text),
	code: optional(text),
	hint: optional(text),
	at: required(editPosition)
});
const editText = record({
	text: required(text),
	language: required(text),
	truncated: optional(record({
		limit: required(number),
		reason: required(text)
	}))
});
/** The address every edit request names: the object's path and kind, and the part's id. */
const EDIT_ADDRESS = {
	path: required(path),
	kind: required(text),
	partId: required(text)
};
/** An edit request, read as the closed shape of the action it names. */
const editRequest = byMember("action", {
	plan: record({
		action: required(text),
		...EDIT_ADDRESS,
		text: required(text)
	}),
	current: record({
		action: required(text),
		...EDIT_ADDRESS
	}),
	apply: record({
		action: required(text),
		...EDIT_ADDRESS,
		strategy: required(vocabulary(EDIT_STRATEGIES)),
		unit: required(editUnit),
		session: required(listOf(editPin)),
		revision: required(editApplyRevision),
		consequences: required(listOf(editConsequence))
	})
});
/** An object content request, read as the closed shape of the action it names. */
const contentRequest = byMember("action", {
	stat: record({
		action: required(text),
		path: required(path),
		kind: required(text),
		version: optional(text)
	}),
	read: record({
		action: required(text),
		path: required(path),
		kind: required(text),
		revision: required(text),
		size: required(number),
		offset: required(number),
		length: required(number)
	})
});
/** An object content answer, one of its four forms, told apart by its keys; the check reads which action was asked. */
const contentAnswer = oneOfRecords([
	form({
		size: required(number),
		revision: required(text),
		fileName: required(text),
		mediaType: required(nullable(text))
	}),
	form({ unavailable: required(text) }),
	form({ bytes: required(bytes) }),
	form({ changed: required(exactlyTrue) })
]);
/** What an upload takes its target to be, one of its two forms. */
const uploadExpected = byMember("state", {
	absent: record({ state: required(text) }),
	revision: record({
		state: required(text),
		revision: required(text)
	})
});
/** An object upload request, read as the closed shape of the action it names. */
const uploadRequest = byMember("action", {
	look: record({
		action: required(text),
		path: required(path),
		kind: required(text)
	}),
	whole: record({
		action: required(text),
		path: required(path),
		kind: required(text),
		expected: required(uploadExpected),
		mediaType: required(nullable(text)),
		bytes: required(bytes)
	}),
	begin: record({
		action: required(text),
		path: required(path),
		kind: required(text),
		expected: required(uploadExpected),
		mediaType: required(nullable(text)),
		size: required(number)
	}),
	part: record({
		action: required(text),
		path: required(path),
		kind: required(text),
		upload: required(text),
		size: required(number),
		number: required(number),
		bytes: required(bytes)
	}),
	finish: record({
		action: required(text),
		path: required(path),
		kind: required(text),
		upload: required(text),
		expected: required(uploadExpected),
		size: required(number),
		receipts: required(listOf(text))
	}),
	abort: record({
		action: required(text),
		path: required(path),
		kind: required(text),
		upload: required(text)
	})
});
/** An object upload answer, one of its eight forms, told apart by its keys; the check reads which action was asked. */
const uploadAnswer = oneOfRecords([
	form({ there: required(nullable(record({
		size: required(number),
		revision: required(text),
		replaced: required(text)
	}))) }),
	form({ refused: required(text) }),
	form({
		size: required(number),
		notices: required(listOf(text))
	}),
	form({ changed: required(exactlyTrue) }),
	form({ unconfirmed: required(text) }),
	form({ upload: required(text) }),
	form({ receipt: required(text) }),
	form({ aborted: required(exactlyTrue) })
]);
const editPlanAnswer = byMember("built", {
	true: record({
		built: required(exactlyTrue),
		strategy: required(vocabulary(EDIT_STRATEGIES)),
		unit: required(editUnit),
		session: required(listOf(editPin)),
		revision: required(editRevision),
		consequences: required(listOf(editConsequence)),
		preimage: required(editText)
	}),
	false: record({
		built: required(exactlyFalse),
		refusal: required(editRefusal)
	})
});
const editApplyAnswer = byMember("outcome", {
	applied: record({
		outcome: required(text),
		revision: required(editRevision)
	}),
	"applied-with-collateral": record({
		outcome: required(text),
		lost: required(listOf(editConsequence)),
		revision: required(editRevision)
	}),
	"applied-elsewhere": record({
		outcome: required(text),
		undone: required(boolean),
		wrote: optional(text)
	}),
	conflict: byMember("conflict", {
		"object-changed": record({
			outcome: required(text),
			conflict: required(text),
			current: required(editText)
		}),
		"engine-refused-concurrent": record({
			outcome: required(text),
			conflict: required(text),
			sentence: required(text),
			code: optional(text)
		})
	}),
	refused: record({
		outcome: required(text),
		refusal: required(editRefusal)
	}),
	interrupted: record({
		outcome: required(text),
		committed: required(vocabulary(Object.freeze({
			unknown: true,
			"rolled-back": true
		}))),
		sentence: required(text)
	})
});
/**
* An edit answer, read as the form of the member that names it: a plan by its `built`, an apply outcome by its
* `outcome`, and a current text by its `current` alone; a record with none of the three is refused at its pointer.
*/
const editAnswer = (item, pointer, found) => {
	const keys = isPlainRecord(item) ? Object.getOwnPropertyNames(item) : [];
	if (keys.includes("built")) return editPlanAnswer(item, pointer, found);
	if (keys.includes("outcome")) return editApplyAnswer(item, pointer, found);
	if (keys.includes("current")) return record({ current: required(editText) })(item, pointer, found);
	unreadable(pointer, found);
};
const maintenanceOperation = vocabulary(Object.freeze({
	vacuum: true,
	analyze: true,
	reindex: true,
	kill: true,
	optimize: true,
	check: true,
	compact: true,
	defragment: true,
	disarm: true,
	load: true,
	release: true
}));
const maintenanceRunRequest = record({
	operation: required(maintenanceOperation),
	target: optional(text),
	container: optional(text)
});
const readMaintenanceRunAnswer = record({
	success: required(boolean),
	executionTime: required(number),
	message: required(text),
	rows: optional(listOf(mapOf(anyValue))),
	fields: optional(listOf(text))
});
/**
* A maintenance run's answer: its rows each a record of codec values, keyed by its fields, which it carries whenever
* it carries rows, so an answer with `rows` and no `fields` is refused as `frame-key-missing` at `fields`.
*/
const maintenanceRunAnswer = (item, pointer, found) => {
	readMaintenanceRunAnswer(item, pointer, found);
	if (isPlainRecord(item) && Object.hasOwn(item, "rows") && !Object.hasOwn(item, "fields")) found.push({
		rule: "frame-key-missing",
		pointer: pointerTo(pointer, "fields"),
		name: "fields"
	});
};
/**
* The path of the object a maintenance preview reads, container levels first and the object last, so an empty path,
* which names no object, is refused at its pointer.
*/
const objectPath = (item, pointer, found) => {
	if (Array.isArray(item) && item.length === 0) return unreadable(pointer, found);
	path(item, pointer, found);
};
const maintenancePreviewRequest = record({
	operation: required(maintenanceOperation),
	path: required(objectPath)
});
const maintenancePreview = record({
	summary: required(text),
	facts: required(listOf(record({
		label: required(text),
		value: required(text)
	}))),
	refusal: optional(text),
	note: optional(text)
});
/** The closed shape of each monitoring panel request, by the panel it names. */
const PANEL_REQUESTS = Object.freeze({
	overview: record({ panel: required(vocabulary(Object.freeze({ overview: true }))) }),
	performance: record({ panel: required(vocabulary(Object.freeze({ performance: true }))) }),
	slowQueries: record({
		panel: required(vocabulary(Object.freeze({ slowQueries: true }))),
		limit: required(number)
	}),
	activeSessions: record({
		panel: required(vocabulary(Object.freeze({ activeSessions: true }))),
		limit: required(number)
	}),
	tables: record({
		panel: required(vocabulary(Object.freeze({ tables: true }))),
		schema: optional(text)
	}),
	indexes: record({
		panel: required(vocabulary(Object.freeze({ indexes: true }))),
		schema: optional(text)
	}),
	storage: record({ panel: required(vocabulary(Object.freeze({ storage: true }))) })
});
/**
* A monitoring panel request, read as the closed shape of the panel it names: a record whose `panel` is the data value
* of one of the panels is read as that panel's request, which refuses a member of another panel as a key it does not
* define. A record without `panel` is refused as `frame-key-missing` there, and one whose `panel` is an accessor or no
* panel as `frame-value-unreadable` there; any other value is refused at its pointer. The `panel` is read by its own
* descriptor, so a getter is never called.
*/
const panelRequest = (item, pointer, found) => {
	if (!isPlainRecord(item)) return unreadable(pointer, found);
	const read = readOwn(item, "panel");
	const at = pointerTo(pointer, "panel");
	if (read.kind === "absent") {
		found.push({
			rule: "frame-key-missing",
			pointer: at,
			name: "panel"
		});
		return;
	}
	const word = read.kind === "data" ? read.value : void 0;
	if (typeof word !== "string" || !Object.hasOwn(PANEL_REQUESTS, word)) return unreadable(at, found);
	PANEL_REQUESTS[word](item, pointer, found);
};
const SESSION_ACTIVITIES = Object.freeze({
	active: true,
	idle: true,
	"idle-in-transaction": true,
	waiting: true,
	other: true
});
const METRIC_UNITS = Object.freeze({
	count: true,
	"per-second": true,
	bytes: true,
	percent: true,
	milliseconds: true
});
const METRIC_STATUSES = Object.freeze({
	ok: true,
	warning: true,
	critical: true
});
/**
* A monitoring panel answer, exactly one of its seven forms, each with one key, the panel's own, told apart by it. The
* frame reader reads shapes only: which form answers which panel is the host's answer reader's.
*/
const panelAnswer = oneOfRecords([
	form({ overview: required(record({
		version: required(text),
		uptime: required(text),
		startTime: optional(timestamp),
		activeConnections: optional(number),
		maxConnections: required(number),
		databaseSize: required(text),
		databaseSizeBytes: optional(number),
		tableCount: required(number),
		tableCountSampledFrom: optional(text),
		indexCount: required(number),
		metrics: optional(listOf(record({
			id: required(text),
			label: required(text),
			value: required(textOrNumber),
			unit: optional(vocabulary(METRIC_UNITS)),
			status: optional(vocabulary(METRIC_STATUSES)),
			detail: optional(text)
		})))
	})) }),
	form({ performance: required(record({
		cacheHitRatio: optional(number),
		cacheHitAdvice: optional(text),
		transactionsPerSecond: optional(number),
		queriesPerSecond: optional(number),
		bufferPoolUsage: optional(number),
		deadlocks: optional(number),
		checkpointWriteTime: optional(text)
	})) }),
	form({ slowQueries: required(listOf(record({
		queryId: optional(text),
		query: required(text),
		calls: required(number),
		totalTime: required(number),
		avgTime: required(number),
		minTime: optional(number),
		maxTime: optional(number),
		rows: required(number),
		sharedBlksHit: optional(number),
		sharedBlksRead: optional(number)
	}))) }),
	form({ activeSessions: required(listOf(record({
		pid: required(textOrNumber),
		user: required(text),
		database: required(text),
		applicationName: optional(text),
		clientAddr: optional(text),
		state: required(text),
		activity: optional(vocabulary(SESSION_ACTIVITIES)),
		query: required(text),
		queryStart: optional(timestamp),
		duration: required(text),
		durationMs: required(number),
		waitEventType: optional(text),
		waitEvent: optional(text),
		blocked: optional(boolean),
		terminable: optional(boolean)
	}))) }),
	form({ tables: required(listOf(record({
		schemaName: required(text),
		tableName: required(text),
		rowCount: optional(number),
		liveRowCount: optional(number),
		deadRowCount: optional(number),
		tableSize: optional(text),
		tableSizeBytes: optional(number),
		indexSize: optional(text),
		indexSizeBytes: optional(number),
		totalSize: required(text),
		totalSizeBytes: required(number),
		lastVacuum: optional(timestamp),
		lastAnalyze: optional(timestamp),
		bloatRatio: optional(number)
	}))) }),
	form({ indexes: required(listOf(record({
		schemaName: required(text),
		tableName: required(text),
		indexName: required(text),
		indexType: optional(text),
		columns: required(listOf(text)),
		isUnique: required(boolean),
		isPrimary: required(boolean),
		indexSize: required(text),
		indexSizeBytes: optional(number),
		scans: required(number),
		usageRatio: optional(number)
	}))) }),
	form({ storage: required(listOf(record({
		name: required(text),
		location: optional(text),
		size: required(text),
		sizeBytes: required(number),
		usagePercent: optional(number),
		walSize: optional(text),
		walSizeBytes: optional(number)
	}))) })
]);
const poolStats = record({
	total: required(number),
	idle: required(number),
	active: required(number),
	waiting: required(number),
	max: optional(number)
});
const testConnectionCheck = record({ cautions: required(listOf(record({
	text: required(text),
	id: optional(text)
}))) });
const health = record({
	activeConnections: optional(number),
	databaseSize: required(text),
	cacheHitRatio: required(text),
	slowQueries: required(listOf(record({
		query: required(text),
		calls: required(number),
		avgTime: required(text)
	}))),
	activeSessions: required(listOf(record({
		pid: required(textOrNumber),
		user: required(text),
		database: required(text),
		state: required(text),
		query: required(text),
		duration: required(text)
	}))),
	uptime: optional(text),
	description: optional(text),
	roundTripMs: optional(number)
});
/** One value of a connection field: a string, a number, a boolean or a list of strings. */
const connectionValue = (item, pointer, found) => {
	if (Array.isArray(item)) listOf(text)(item, pointer, found);
	else if (typeof item !== "string" && typeof item !== "number" && typeof item !== "boolean") unreadable(pointer, found);
};
const field = optional(connectionValue);
/**
* A field an engine declares for itself, keyed by a name of the manifest's `declaredFieldName` form, read as a
* connection value beside the contract's fields: the open context carries each one the connection sets.
*/
const DECLARED_CONNECTION_FIELDS = Object.freeze({
	name: /^[a-z][A-Za-z0-9]{0,63}$/,
	reader: connectionValue
});
/** The values of the contract's connection fields, keyed by field name, every one optional. */
const CONNECTION = Object.freeze({
	host: field,
	port: field,
	connectionString: field,
	allowInsecureAuth: field,
	user: field,
	password: field,
	privateKey: field,
	privateKeyPassphrase: field,
	database: field,
	warehouse: field,
	apiPath: field,
	schema: field,
	role: field
});
const callContext = record({
	deadline: required(number),
	studioVersion: optional(text)
});
const openContext = record({
	deadline: required(number),
	studioVersion: optional(text),
	engine: required(text),
	connectionId: required(text),
	seedId: optional(text),
	connection: required(record(CONNECTION, DECLARED_CONNECTION_FIELDS)),
	serverLevel: optional(exactlyTrue),
	tunnelFarEnd: optional(record({
		host: required(text),
		port: required(number)
	})),
	tunnelRoute: optional(text),
	admittedFile: optional(text),
	admittedHostPaths: optional(mapOf(text)),
	agentReadRoots: optional(listOf(text)),
	stateDirectory: optional(text),
	tls: optional(record({
		mode: required(vocabulary(TLS_MODES)),
		caCert: optional(text),
		clientCert: optional(text),
		clientKey: optional(text),
		rejectUnauthorized: optional(boolean)
	})),
	egress: required(record({
		blocksPrivateHosts: required(boolean),
		source: required(vocabulary(EGRESS_SOURCES))
	})),
	trust: required(record({ certificates: required(listOf(text)) })),
	policy: required(record({
		readOnly: required(boolean),
		sendsStatements: required(boolean),
		allowExternalFileAccess: required(boolean),
		refuseWrites: required(boolean),
		managed: required(boolean),
		literalSeedFile: required(boolean)
	})),
	pool: optional(record({
		min: required(number),
		max: required(number),
		idleTimeout: required(number),
		acquireTimeout: required(number)
	})),
	timezone: optional(text),
	statementTimeoutMs: optional(value(isStatementTimeout)),
	operatorQueryTimeoutMs: optional(value(isStatementTimeout))
});
const openAnswer = record({
	serverVersion: optional(text),
	refine: optional(anyValue),
	engineUser: optional(text),
	cautions: optional(anyValue)
});
const executeRequest = record({
	statement: required(text),
	runId: optional(text),
	params: optional(listOf(anyValue)),
	page: required(eitherRecord({
		limit: required(number),
		offset: required(number)
	}, { unlimited: required(exactlyTrue) })),
	scope: optional(text),
	transaction: optional(exactlyTrue),
	readOnly: optional(record({
		budget: required(record({
			maxRows: required(number),
			maxBytes: required(number)
		})),
		mode: optional(vocabulary(READ_ONLY_MODE_WORDS))
	})),
	plan: optional(exactlyTrue)
});
const column = record({
	name: required(text),
	type: optional(text),
	vector: optional(record({
		kind: required(vocabulary(VECTOR_KINDS)),
		dtype: required(vocabulary(VECTOR_DTYPES)),
		dimension: required(nullable(number)),
		sparseEncoding: optional(vocabulary(SPARSE_ENCODINGS))
	}))
});
const warnings = listOf(record({
	message: required(text),
	code: optional(textOrNumber),
	severity: optional(text)
}));
const executeAnswer = record({
	results: required(listOf(record({
		result: required(text),
		columns: required(listOf(column)),
		rowCount: optional(number),
		sparseRows: optional(exactlyTrue),
		runsWhole: optional(exactlyTrue),
		jsonTexts: optional(exactlyTrue)
	}))),
	warnings: required(warnings),
	executionTimeMs: required(number),
	pageApplied: required(boolean),
	boundApplied: optional(exactlyTrue),
	sessionState: optional(vocabulary(SESSION_STATE_WORDS)),
	stats: optional(listOf(record({
		key: required(text),
		label: required(text),
		value: required(textOrNumber),
		unit: optional(text),
		hint: optional(text),
		inline: optional(exactlyTrue)
	})))
});
const sourceEnd = record({
	end: optional(record({
		rowCount: optional(number),
		warnings: optional(warnings),
		laterResults: optional(number),
		boundApplied: optional(exactlyTrue),
		sessionState: optional(vocabulary(SESSION_STATE_WORDS))
	})),
	jsonTexts: optional(listOf(record({
		row: required(number),
		column: required(number),
		text: required(text)
	})))
});
const agentReadingRequest = record({
	reading: required(text),
	input: required(mapOf(text)),
	maxRows: required(number),
	maxBytes: required(number)
});
/** A reader of exactly `word`, the kind of the one form of a union `byMember` chose by it. */
const exactly = (word) => value((item) => item === word);
/**
* An agent reading answer, read as the closed shape of the form its `kind` names: its columns and its rows, each row a
* list of values in the codec's domain; a refusal's code; or the reading's over-ceiling. Whether the rows are one cell
* for each column, at most the request's maxRows, and the code one the reading declares is `checkAgentReadingAnswer`'s.
*/
const agentReadingAnswer = byMember("kind", {
	rows: record({
		kind: required(exactly("rows")),
		columns: required(listOf(column)),
		rows: required(listOf(listOf(anyValue)))
	}),
	refused: record({
		kind: required(exactly("refused")),
		code: required(text)
	}),
	"over-ceiling": record({ kind: required(exactly("over-ceiling")) })
});
/** The reader of each part of each call's frame, typed so every part `FrameShapes` names has one. */
const READERS = Object.freeze({
	open: {
		context: openContext,
		answer: openAnswer
	},
	close: { context: callContext },
	health: {
		context: callContext,
		answer: health
	},
	"console.execute": {
		context: callContext,
		request: executeRequest,
		answer: executeAnswer
	},
	"console.cancel": {
		context: callContext,
		request: record({ runId: required(text) }),
		answer: record({ cancelled: required(boolean) })
	},
	"console.endScope": {
		context: callContext,
		request: record({ scope: required(text) }),
		answer: record({ openTransaction: required(vocabulary(OPEN_TRANSACTIONS)) })
	},
	"console.transaction": {
		context: callContext,
		request: transactionRequest,
		answer: record({
			sessionState: required(vocabulary(SESSION_STATE_WORDS)),
			stateReported: optional(boolean)
		})
	},
	"objects.tree": {
		context: callContext,
		request: treeRequest,
		answer: treeAnswer
	},
	"objects.source": {
		context: callContext,
		request: sourceRequest,
		answer: sourceAnswer
	},
	"objects.keyScan": {
		context: callContext,
		request: keyScanRequest,
		answer: keyScanAnswer
	},
	"objects.edit": {
		context: callContext,
		request: editRequest,
		answer: editAnswer
	},
	"objects.content": {
		context: callContext,
		request: contentRequest,
		answer: contentAnswer
	},
	"objects.upload": {
		context: callContext,
		request: uploadRequest,
		answer: uploadAnswer
	},
	"maintenance.run": {
		context: callContext,
		request: maintenanceRunRequest,
		answer: maintenanceRunAnswer
	},
	"maintenance.preview": {
		context: callContext,
		request: maintenancePreviewRequest,
		answer: maintenancePreview
	},
	"monitoring.panel": {
		context: callContext,
		request: panelRequest,
		answer: panelAnswer
	},
	"monitoring.poolStats": {
		context: callContext,
		answer: poolStats
	},
	"testConnection.check": {
		context: callContext,
		answer: testConnectionCheck
	},
	"agent.reading": {
		context: callContext,
		request: agentReadingRequest,
		answer: agentReadingAnswer
	},
	"result.next": {
		request: record({
			maxRows: required(number),
			maxBytes: required(number),
			readsNextRowBytes: optional(exactlyTrue)
		}),
		answer: record({
			rows: required(listOf(listOf(anyValue))),
			done: required(boolean),
			newColumns: optional(listOf(column)),
			nextRowBytes: optional(number),
			absent: optional(listOf(listOf(number)))
		})
	},
	"result.close": { answer: sourceEnd }
});
/**
* Every way `value`, a decoded part of `call`'s frame, is not the closed shape of its type, each a refusal naming the
* rule, the call, the part and a JSON Pointer into the part, in the order the value is read. A getter is never called,
* and no refusal carries a value of the frame.
*/
function readFrame(call, part, value) {
	const readers = READERS[call];
	const found = [];
	readers[part](value, "", found);
	return found.map(({ rule, pointer, name }) => name === void 0 ? {
		rule,
		call,
		part,
		pointer
	} : {
		rule,
		call,
		part,
		pointer,
		name
	});
}

// src/testing/serve.ts
/** The context members that are host services, never framed. */
const SERVICES = Object.freeze([
	"signal",
	"env",
	"socketEgress",
	"readAllowance",
	"metadataEgress"
]);
/**
* The maintenance each engine of `manifest` declares, by its id: the two maintenance members of its facets, composed
* (`composeMaintenance`).
*/
function engineMaintenance(manifest) {
	return new Map(manifest.engines.map((engine) => [engine.id, composeMaintenance(engine.facets)]));
}
/** The monitoring panels each engine of `manifest` declares, by its id. */
function enginePanels(manifest) {
	return new Map(manifest.engines.map((engine) => [engine.id, engine.facets.monitoring]));
}
/**
* The curated readings each engine of `manifest` states in its statement language data
* (`statementLanguageData.agent.readings`, read from the data `composeStatementLanguageData` composes), by its id, none
* where it states none or leaves the data out. The transport has no grant register:
* these are the manifest's readings, the package author's view, where Studio's host core holds a session to the
* readings the engine's register row grants it.
*/
function engineReadings(manifest) {
	return new Map(manifest.engines.map((engine) => [engine.id, composeStatementLanguageData(engine.statementLanguageData)?.agent?.readings ?? Object.freeze([])]));
}
/** The cautions each engine of `manifest` declares, by its id; an engine that declares none has no entry. */
function engineCautions(manifest) {
	return new Map(manifest.engines.flatMap((engine) => engine.cautions === void 0 ? [] : [[engine.id, engine.cautions]]));
}
/**
* The object model each engine of `manifest` states, by its id, composed with each member it may leave out at its
* absent reading (`composeObjectModel`), as the host core's session holds it; an engine that states none has no entry.
*/
function engineObjectModels(manifest) {
	return new Map(manifest.engines.flatMap((engine) => engine.objects === void 0 ? [] : [[engine.id, composeObjectModel(engine.objects)]]));
}
/**
* The refusals of a tree request on `session`: `objects.tree` not offered, else every way the request names what the
* engine's object model does not state (`checkTreeRequest`).
*
* @throws {Error} When the session offers `objects.tree` and its engine states no object model, which the validator's
* `object-model-missing` refuses in an admitted manifest, so only a manifest no validator read reaches it: the host's
* defect.
*/
function treeRefusals(session, request) {
	const offered = checkObjectsFacet(session.calls, "tree");
	if (offered.length > 0) return offered;
	if (session.objectModel === void 0) throw new Error("The session offers objects.tree and its engine states no object model, a defect of the host's session.");
	return checkTreeRequest(session.objectModel, request);
}
/**
* The refusals of a source request on `session`: `objects.source` not offered, else every way the request names what
* the engine's object model does not state for a source read (`checkSourceRequest`).
*
* @throws {Error} When the session offers `objects.source` and its engine states no object model, which the
* validator's `object-model-missing` refuses in an admitted manifest: the host's defect, as for a tree request.
*/
function sourceRefusals(session, request) {
	const offered = checkObjectsFacet(session.calls, "source");
	if (offered.length > 0) return offered;
	if (session.objectModel === void 0) throw new Error("The session offers objects.source and its engine states no object model, a defect of the host's session.");
	return checkSourceRequest(session.objectModel, request);
}
/**
* The refusals of a key scan request on `session`: `objects.keyScan` not offered, else every way the request leaves the
* key scan shape the engine's object model states (`checkKeyScanRequest`).
*
* @throws {Error} When the session offers `objects.keyScan` and its engine states no key scan shape, which the
* validator's `object-model-missing` and `object-key-scan-missing` refuse in an admitted manifest: the host's defect,
* as for a tree request.
*/
function keyScanRefusals(session, request) {
	const offered = checkObjectsFacet(session.calls, "keyScan");
	if (offered.length > 0) return offered;
	return checkKeyScanRequest(sessionKeyScanShape(session), request);
}
/**
* The refusals of an object edit request on `session`: `objects.edit` not offered, else every way the request names
* what the engine's object model does not state for an edit (`checkEditRequest`).
*
* @throws {Error} When the session offers `objects.edit` and its engine states no object model, which the validator's
* `object-model-missing` refuses in an admitted manifest: the host's defect, as for a tree request.
*/
function editRefusals(session, request) {
	const offered = checkObjectsFacet(session.calls, "edit");
	if (offered.length > 0) return offered;
	if (session.objectModel === void 0) throw new Error("The session offers objects.edit and its engine states no object model, a defect of the host's session.");
	return checkEditRequest(session.objectModel, request);
}
/**
* The refusals of an object content request on `session`: `objects.content` not offered, else every way the request
* names what the engine's object model does not state or holds what its action does not take (`checkContentRequest`).
*
* @throws {Error} When the session offers `objects.content` and its engine states no object model, which the
* validator's `object-model-missing` refuses in an admitted manifest: the host's defect, as for a tree request.
*/
function contentRefusals(session, request) {
	const offered = checkObjectsFacet(session.calls, "content");
	if (offered.length > 0) return offered;
	if (session.objectModel === void 0) throw new Error("The session offers objects.content and its engine states no object model, a defect of the host's session.");
	return checkContentRequest(session.objectModel, request);
}
/**
* The refusals of an object upload request on `session`: `objects.upload` not offered, else every way the request names
* what the engine's object model does not state or holds what its action does not take (`checkUploadRequest`).
*
* @throws {Error} When the session offers `objects.upload` and its engine states no object model, which the validator's
* `object-model-missing` refuses in an admitted manifest: the host's defect, as for a tree request.
*/
function uploadRefusals(session, request) {
	const offered = checkObjectsFacet(session.calls, "upload");
	if (offered.length > 0) return offered;
	if (session.objectModel === void 0) throw new Error("The session offers objects.upload and its engine states no object model, a defect of the host's session.");
	return checkUploadRequest(session.objectModel, request);
}
/**
* The key scan shape of `session`'s engine.
*
* @throws {Error} When its engine states none: the host's defect, since only a session that offers `objects.keyScan`
* is asked for it.
*/
function sessionKeyScanShape(session) {
	const shape = session.objectModel?.keyScan ?? absentReading("engines[].objects.keyScan");
	if (shape === null) throw new Error("The session offers objects.keyScan and its engine states no key scan shape, a defect of the host's session.");
	return shape;
}
/**
* The refusals of an agent reading request on `session`, in the host core's order, the first that refuses alone:
* `agent.reading` not offered (`checkAgentFacet`), a session not opened under the read-only policy to be sent
* statements (`checkAgentReadingSession`), then every way the request leaves the readings the session's engine states
* (`checkAgentReadingRequest`).
*/
function agentReadingRefusals(session, request) {
	for (const check of [
		() => checkAgentFacet(session.calls, "reading"),
		() => checkAgentReadingSession(session.readOnlyStatements),
		() => checkAgentReadingRequest(session.readings, request)
	]) {
		const refusals = check();
		if (refusals.length > 0) return refusals;
	}
	return [];
}
/** The answer `check` read on the host's side, or its refusals thrown as a `CallRefusalError`, as the host core refuses them. */
function checkedAnswer(check) {
	if (check.kind === "refused") throw new CallRefusalError(check.refusals);
	return check.answer;
}
/** The limit's data, the copy the encoder is handed: what it states, without the host's measure. */
function limitData({ maxRows, maxBytes, readsNextRowBytes }) {
	return {
		maxRows,
		maxBytes,
		...readsNextRowBytes === void 0 ? {} : { readsNextRowBytes }
	};
}
/** The context's data, the copy the encoder is handed: its own enumerable string keys but the host services. */
function contextData(ctx) {
	const fields = ctx;
	return Object.fromEntries(Object.keys(ctx).flatMap((key) => SERVICES.includes(key) ? [] : [[key, fields[key]]]));
}
/** `refusals` thrown as one `FrameRefusalError`, when there is any. */
function refuseFrame(refusals) {
	if (refusals.length > 0) throw new FrameRefusalError(refusals);
}
/** One refusal of `call`'s `part` at `pointer`. */
function refused(rule, call, part, pointer) {
	return {
		rule,
		call,
		part,
		pointer
	};
}
/**
* `error`, thrown after every one of `closes` has run: alone when each close succeeded, or in an `AggregateError` with
* every close error after it, so no failure is lost.
*/
async function throwAfterClosing(error, closes) {
	const failures = (await Promise.allSettled(closes.map((close) => close()))).flatMap((result) => result.status === "rejected" ? [result.reason] : []);
	if (failures.length === 0) throw error;
	throw new AggregateError([error, ...failures], "The host refused an answer, and closing what the answer handed over failed too.");
}
/**
* `module` served over the memory test transport: an implementation of the same manifest whose every call crosses as
* frames, its handles and result sources kept in tables the served instance owns. The module is checked first, and
* its declared calls and its implementation's functions are read once, so a later change to the record changes nothing
* served.
*
* @throws {ProviderDefinitionError} With every refusal `checkProviderModule` answers, before anything is served.
*/
function serve(module, options = {}) {
	const definitionRefusals = checkProviderModule(module);
	if (definitionRefusals.length > 0) throw new ProviderDefinitionError(definitionRefusals);
	const manifest = module.manifest;
	const declared = sessionCalls(composeCalls(manifest.calls), void 0);
	const engines = engineMaintenance(manifest);
	const panels = enginePanels(manifest);
	const objectModels = engineObjectModels(manifest);
	const cautions = engineCautions(manifest);
	const readings = engineReadings(manifest);
	const explainFormats = new Map(manifest.engines.map((engine) => [engine.id, declaredExplainFormats(engine.editor)]));
	const impl = module.impl;
	const consoleImpl = impl.console;
	const objectsImpl = impl.objects;
	const maintenanceImpl = impl.maintenance;
	const monitoringImpl = impl.monitoring;
	const testConnectionImpl = impl.testConnection;
	const agentImpl = impl.agent;
	const provider = Object.freeze({
		open: impl.open,
		close: impl.close,
		health: impl.health,
		execute: consoleImpl.execute,
		cancel: consoleImpl.cancel,
		endScope: consoleImpl.endScope,
		transaction: consoleImpl.transaction,
		tree: objectsImpl?.tree,
		source: objectsImpl?.source,
		keyScan: objectsImpl?.keyScan,
		edit: objectsImpl?.edit,
		content: objectsImpl?.content,
		upload: objectsImpl?.upload,
		run: maintenanceImpl?.run,
		preview: maintenanceImpl?.preview,
		panel: monitoringImpl?.panel,
		poolStats: monitoringImpl?.poolStats,
		check: testConnectionImpl?.check,
		reading: agentImpl?.reading
	});
	const observe = options.observe;
	/** The provider's side: each session id to the provider's handle, each result id to the provider's source. */
	const handles = /* @__PURE__ */ new Map();
	const sources = /* @__PURE__ */ new Map();
	/** The host's side: each token to its session. */
	const sessions = /* @__PURE__ */ new Map();
	let sessionCount = 0;
	let resultCount = 0;
	/** `frame` as JSON text, shown to the observer, and parsed as the other side reads it. */
	function cross(call, direction, frame) {
		const text = JSON.stringify(frame);
		observe?.(Object.freeze({
			call,
			direction,
			text
		}));
		return JSON.parse(text);
	}
	/**
	* The decoded `part` of a parsed frame, read as the closed shape of `call`'s part and compared with `sent`.
	*
	* @throws {FrameRefusalError} With every refusal of either.
	*/
	function receive(call, part, wire, sent, skip = []) {
		const decoded = decodeValue(wire);
		refuseFrame([...readFrame(call, part, decoded), ...roundTripRefusals(sent, decoded, {
			call,
			part,
			skip
		})]);
		return decoded;
	}
	/**
	* The provider's copy of a call context the host passed: decoded, frozen, with the host's services attached, the
	* socket egress service, the read allowance service and an open's metadata egress service each only where the
	* host's context has one.
	*/
	function providerContext(decoded, ctx) {
		const metadataEgress = ctx.metadataEgress;
		return freezeContext({
			...decoded,
			signal: ctx.signal,
			env: ctx.env,
			...ctx.socketEgress !== void 0 && { socketEgress: ctx.socketEgress },
			...ctx.readAllowance !== void 0 && { readAllowance: ctx.readAllowance },
			...metadataEgress !== void 0 && { metadataEgress }
		});
	}
	/**
	* The host's session for `handle`.
	*
	* @throws {FrameRefusalError} As `session-not-open` when the served instance holds no open session for it.
	*/
	function hostSession(call, handle) {
		const session = sessions.get(handle);
		if (session === void 0) throw new FrameRefusalError([refused("session-not-open", call, "handle", "")]);
		return session;
	}
	/** Closes the provider's session `id` on the provider's side, taking it out of the table first. */
	async function closeProviderSession(id, ctx) {
		const handle = handles.get(id);
		handles.delete(id);
		await provider.close.call(impl, handle, ctx);
	}
	/** Closes the provider's source `id` on the provider's side, taking it out of the table first. */
	async function closeProviderSource(id) {
		const source = sources.get(id);
		sources.delete(id);
		await source.close();
	}
	/**
	* One facet call on the session `handle` with `request`, held first to the host's session by `check`: the request
	* and context frame, the provider's call `fn` on decoded copies, with `owner` as its `this`, and the answer frame,
	* read and compared, decoded for the host.
	*/
	async function facetCall(call, check, fn, owner, handle, request, ctx) {
		refuseCallStart(ctx);
		const session = hostSession(call, handle);
		const refusals = check(session);
		if (refusals.length > 0) throw new CallRefusalError(refusals);
		const sent = cross(call, "to-provider", {
			call,
			session: session.id,
			context: encodeValue(contextData(ctx)),
			request: encodeValue(request)
		});
		const providerCtx = providerContext(receive(call, "context", sent.context, ctx, SERVICES), ctx);
		const providerRequest = freezeData(receive(call, "request", sent.request, request));
		const answer = await fn.call(owner, handles.get(session.id), providerRequest, providerCtx);
		return receive(call, "answer", cross(call, "to-host", { answer: encodeValue(answer) }).answer, answer);
	}
	/**
	* One call on the session `handle` with no request part, held first to the host's session by `check`: the context
	* frame, the provider's call `fn` on its decoded copy, with `owner` as its `this`, and the answer frame, read and
	* compared, decoded for the host.
	*/
	async function contextCall(call, check, fn, owner, handle, ctx) {
		refuseCallStart(ctx);
		const session = hostSession(call, handle);
		const refusals = check(session);
		if (refusals.length > 0) throw new CallRefusalError(refusals);
		const providerCtx = providerContext(receive(call, "context", cross(call, "to-provider", {
			call,
			session: session.id,
			context: encodeValue(contextData(ctx))
		}).context, ctx, SERVICES), ctx);
		const answer = await fn.call(owner, handles.get(session.id), providerCtx);
		return receive(call, "answer", cross(call, "to-host", { answer: encodeValue(answer) }).answer, answer);
	}
	/** One console facet call: a facet call held to the session's console calls, on the provider's console. */
	function consoleCall(call, facet, handle, request, ctx) {
		const fn = provider[facet];
		const check = (session) => checkConsoleFacet(session.calls, facet);
		return facetCall(call, check, fn, consoleImpl, handle, request, ctx);
	}
	/**
	* One maintenance facet call: a facet call held to the session's maintenance calls and its request to the session's
	* maintenance by `checkRequest`, the facet first, on the provider's maintenance.
	*/
	function maintenanceCall(call, facet, checkRequest, handle, request, ctx) {
		const fn = provider[facet];
		const check = (session) => {
			const offered = checkMaintenanceFacet(session.calls, facet);
			return offered.length > 0 ? offered : checkRequest(session.maintenance);
		};
		return facetCall(call, check, fn, maintenanceImpl, handle, request, ctx);
	}
	/**
	* A served source over the provider's source `id`, with the columns, the row count and the statements, that its rows
	* are sparse and that its statement runs whole, its descriptor carried, and with the JSON texts the answer to its close
	* carried, where its descriptor said it states them. A batch of a source stating sparse rows crosses with its absent
	* cells in their frame form (./absent-cells.ts), and every batch's frame is read back by `sparseBatchOfFrame`.
	*/
	function servedSource(id, descriptor) {
		let open = true;
		const sparse = descriptor.sparseRows === true;
		const statesTexts = descriptor.jsonTexts === true;
		let texts;
		const jsonTexts = { [Symbol.iterator]() {
			if (texts !== void 0) return texts[Symbol.iterator]();
			throw new Error("The JSON texts of a served result were walked before its source was closed, and a host walks them after.");
		} };
		const notOpen = (call) => new FrameRefusalError([refused("result-not-open", call, "handle", "")]);
		return Object.freeze({
			columns: descriptor.columns,
			...descriptor.rowCount === void 0 ? {} : { rowCount: descriptor.rowCount },
			...sparse ? { sparseRows: true } : {},
			...descriptor.runsWhole === true ? { runsWhole: true } : {},
			...statesTexts ? { jsonTexts } : {},
			async next(limit) {
				if (!open) throw notOpen("result.next");
				const decoded = receive("result.next", "request", cross("result.next", "to-provider", {
					call: "result.next",
					result: id,
					request: encodeValue(limitData(limit))
				}).request, limit, ["measure"]);
				const providerLimit = Object.freeze({
					...freezeData(decoded),
					measure: limit.measure
				});
				const batch = await sources.get(id).next(providerLimit);
				const framed = sparse ? sparseFrameOfBatch(batch) : batch;
				const received = cross("result.next", "to-host", { answer: encodeValue(framed) });
				return sparseBatchOfFrame(receive("result.next", "answer", received.answer, framed), sparse);
			},
			async close() {
				if (!open) throw notOpen("result.close");
				open = false;
				cross("result.close", "to-provider", {
					call: "result.close",
					result: id
				});
				const source = sources.get(id);
				sources.delete(id);
				const end = await source.close();
				const answer = {
					...end === void 0 ? {} : { end },
					...statesTexts ? { jsonTexts: [...source.jsonTexts] } : {}
				};
				const read = receive("result.close", "answer", cross("result.close", "to-host", { answer: encodeValue(answer) }).answer, answer);
				texts = read.jsonTexts;
				return read.end;
			}
		});
	}
	/**
	* The descriptors of the sources `results` holds, each registered in the provider's table under a new id pushed to
	* `ids`, in order, before its `columns` and what it states of itself are read, so the caller closes it when a read
	* throws; the walk of `results` stops at the first hole, accessor or item that is not an object, refused at its index,
	* and at the first source whose texts cannot be walked, refused at them.
	*/
	function registerSources(results, ids) {
		const descriptors = [];
		for (let index = 0; index < results.length; index += 1) {
			const read = readOwn(results, String(index));
			if (read.kind !== "data" || typeof read.value !== "object" || read.value === null) return {
				descriptors,
				refusal: refused("frame-value-unreadable", "console.execute", "answer", pointerTo("/results", index))
			};
			const source = read.value;
			resultCount += 1;
			const id = `result-${resultCount}`;
			sources.set(id, source);
			ids.push(id);
			const { rowCount, sparseRows, runsWhole, jsonTexts } = source;
			if (jsonTexts !== void 0 && typeof jsonTexts?.[Symbol.iterator] !== "function") return {
				descriptors,
				refusal: refused("frame-value-unreadable", "console.execute", "answer", `${pointerTo("/results", index)}/jsonTexts`)
			};
			descriptors.push({
				result: id,
				columns: source.columns,
				...rowCount === void 0 ? {} : { rowCount },
				...sparseRows === void 0 ? {} : { sparseRows },
				...runsWhole === void 0 ? {} : { runsWhole },
				...jsonTexts === void 0 ? {} : { jsonTexts: true }
			});
		}
		return { descriptors };
	}
	async function open(ctx) {
		refuseCallStart(ctx);
		const engine = engines.get(ctx.engine);
		if (engine === void 0) throw new Error(`The open context names the engine ${JSON.stringify(ctx.engine)}, which the served module's manifest does not declare, so the provider was not called.`);
		const providerCtx = providerContext(receive("open", "context", cross("open", "to-provider", {
			call: "open",
			context: encodeValue(contextData(ctx))
		}).context, ctx, SERVICES), ctx);
		const answer = await provider.open.call(impl, providerCtx);
		if (!isPlainRecord(answer)) throw new FrameRefusalError([refused("frame-value-unreadable", "open", "answer", "")]);
		const handleRead = readOwn(answer, "handle");
		if (handleRead.kind !== "data") throw new FrameRefusalError([handleRead.kind === "absent" ? {
			rule: "frame-key-missing",
			call: "open",
			part: "answer",
			pointer: "/handle",
			name: "handle"
		} : refused("frame-value-unreadable", "open", "answer", "/handle")]);
		sessionCount += 1;
		const id = `session-${sessionCount}`;
		handles.set(id, handleRead.value);
		const closeSession = () => {
			const cleanup = cleanupContext(ctx.env, ctx.socketEgress, ctx.studioVersion);
			return closeProviderSession(id, providerContext(contextData(cleanup), cleanup));
		};
		try {
			const fields = answer;
			const framed = Object.fromEntries(Object.keys(answer).flatMap((key) => key === "handle" ? [] : [[key, fields[key]]]));
			const decoded = receive("open", "answer", cross("open", "to-host", {
				session: id,
				answer: encodeValue(framed)
			}).answer, answer, ["handle"]);
			const refine = decoded.refine;
			const calls = sessionCalls(declared, refine);
			const maintenance = sessionMaintenance(engine, refine);
			sessionExplainFormat(explainFormats.get(ctx.engine) ?? [], refine);
			const objectModel = sessionObjectModel(objectModels.get(ctx.engine), refine);
			if (Object.hasOwn(decoded, "cautions")) {
				const check = checkOpenCautions(cautions.get(ctx.engine), decoded.cautions);
				if (check.kind === "refused") throw new CallRefusalError(check.refusals);
			}
			const token = Object.freeze({ session: id });
			const readOnlyStatements = ctx.policy.readOnly && ctx.policy.sendsStatements;
			const monitoring = panels.get(ctx.engine);
			sessions.set(token, {
				id,
				calls,
				readOnlyStatements,
				maintenance,
				monitoring,
				readings: readings.get(ctx.engine),
				...objectModel === void 0 ? {} : { objectModel }
			});
			return {
				...decoded,
				handle: token
			};
		} catch (error) {
			return throwAfterClosing(error, [closeSession]);
		}
	}
	async function close(handle, ctx) {
		refuseCallStart(ctx);
		const session = hostSession("close", handle);
		const providerCtx = providerContext(receive("close", "context", cross("close", "to-provider", {
			call: "close",
			session: session.id,
			context: encodeValue(contextData(ctx))
		}).context, ctx, SERVICES), ctx);
		const providerHandle = handles.get(session.id);
		sessions.delete(handle);
		handles.delete(session.id);
		if (await provider.close.call(impl, providerHandle, providerCtx) !== void 0) refuseFrame([refused("frame-value-unreadable", "close", "answer", "")]);
		cross("close", "to-host", {});
	}
	async function execute(handle, request, ctx) {
		const call = "console.execute";
		refuseCallStart(ctx);
		const session = hostSession(call, handle);
		const requestRefusals = checkExecuteRequest(session.calls, request);
		if (requestRefusals.length > 0) throw new CallRefusalError(requestRefusals);
		const policyRefusals = checkReadOnlyRequest(session.readOnlyStatements, request);
		if (policyRefusals.length > 0) throw new CallRefusalError(policyRefusals);
		const sent = cross(call, "to-provider", {
			call,
			session: session.id,
			context: encodeValue(contextData(ctx)),
			request: encodeValue(request)
		});
		const providerCtx = providerContext(receive(call, "context", sent.context, ctx, SERVICES), ctx);
		const providerRequest = freezeData(receive(call, "request", sent.request, request));
		const answer = await provider.execute.call(consoleImpl, handles.get(session.id), providerRequest, providerCtx);
		if (!isPlainRecord(answer)) throw new FrameRefusalError([refused("frame-value-unreadable", call, "answer", "")]);
		const resultsRead = readOwn(answer, "results");
		const results = resultsRead.kind === "data" ? resultsRead.value : void 0;
		const ids = [];
		try {
			const registered = Array.isArray(results) ? registerSources(results, ids) : { descriptors: [] };
			if (registered.refusal !== void 0) throw new FrameRefusalError([registered.refusal]);
			const fields = answer;
			const framed = Object.fromEntries(Object.keys(answer).map((key) => [key, key === "results" && Array.isArray(results) ? registered.descriptors : fields[key]]));
			const received = cross(call, "to-host", { answer: encodeValue(framed) });
			const decoded = decodeValue(received.answer);
			const descriptors = Array.isArray(decoded.results) ? decoded.results : [];
			refuseFrame([
				...readFrame(call, "answer", decoded),
				...roundTripRefusals(answer, decoded, {
					call,
					part: "answer",
					skip: Array.isArray(results) ? ["results"] : []
				}),
				...registered.descriptors.flatMap((descriptor, index) => roundTripRefusals(descriptor, descriptors[index], {
					call,
					part: "answer"
				}).map((item) => refused(item.rule, call, "answer", `${pointerTo("/results", index)}${item.pointer}`)))
			]);
			const crossed = {
				...decoded,
				results: ids.map((id, index) => servedSource(id, descriptors[index]))
			};
			const check = checkExecuteAnswer(crossed);
			if (check.kind === "refused") throw new CallRefusalError(check.refusals);
			return check.answer;
		} catch (error) {
			return throwAfterClosing(error, ids.map((id) => () => closeProviderSource(id)));
		}
	}
	const served = {
		execute,
		...provider.cancel === void 0 ? {} : { cancel: (handle, request, ctx) => consoleCall("console.cancel", "cancel", handle, request, ctx) },
		...provider.endScope === void 0 ? {} : { endScope: (handle, request, ctx) => consoleCall("console.endScope", "endScope", handle, request, ctx) },
		...provider.transaction === void 0 ? {} : { transaction: (handle, request, ctx) => consoleCall("console.transaction", "transaction", handle, request, ctx) }
	};
	const { tree, source, keyScan, edit, content, upload } = provider;
	const servedObjects = {
		...tree === void 0 ? {} : { tree: async (handle, request, ctx) => {
			const answer = await facetCall("objects.tree", (session) => treeRefusals(session, request), tree, objectsImpl, handle, request, ctx);
			const check = checkTreeAnswer(request, answer);
			if (check.kind === "refused") throw new CallRefusalError(check.refusals);
			return check.answer;
		} },
		...source === void 0 ? {} : { source: async (handle, request, ctx) => {
			const answer = await facetCall("objects.source", (session) => sourceRefusals(session, request), source, objectsImpl, handle, request, ctx);
			const check = checkSourceAnswer(request, answer);
			if (check.kind === "refused") throw new CallRefusalError(check.refusals);
			return check.answer;
		} },
		...keyScan === void 0 ? {} : { keyScan: async (handle, request, ctx) => {
			let shape;
			const answer = await facetCall("objects.keyScan", (session) => {
				const refusals = keyScanRefusals(session, request);
				shape = refusals.length === 0 ? sessionKeyScanShape(session) : void 0;
				return refusals;
			}, keyScan, objectsImpl, handle, request, ctx);
			return checkedAnswer(checkKeyScanAnswer(request, shape, answer));
		} },
		...edit === void 0 ? {} : { edit: async (handle, request, ctx) => {
			const answer = await facetCall("objects.edit", (session) => editRefusals(session, request), edit, objectsImpl, handle, request, ctx);
			return checkedAnswer(checkEditAnswer(request, answer));
		} },
		...content === void 0 ? {} : { content: async (handle, request, ctx) => {
			const answer = await facetCall("objects.content", (session) => contentRefusals(session, request), content, objectsImpl, handle, request, ctx);
			return checkedAnswer(checkContentAnswer(request, answer));
		} },
		...upload === void 0 ? {} : { upload: async (handle, request, ctx) => {
			const answer = await facetCall("objects.upload", (session) => uploadRefusals(session, request), upload, objectsImpl, handle, request, ctx);
			return checkedAnswer(checkUploadAnswer(request, answer));
		} }
	};
	const servedMaintenance = {
		...provider.run === void 0 ? {} : { run: async (handle, request, ctx) => checkedAnswer(checkMaintenanceRunAnswer(await maintenanceCall("maintenance.run", "run", (maintenance) => checkMaintenanceRunRequest(maintenance, request), handle, request, ctx))) },
		...provider.preview === void 0 ? {} : { preview: async (handle, request, ctx) => checkedAnswer(checkMaintenancePreviewAnswer(await maintenanceCall("maintenance.preview", "preview", (maintenance) => checkMaintenancePreviewRequest(maintenance, request), handle, request, ctx))) }
	};
	const { panel, poolStats } = provider;
	const servedMonitoring = {
		...panel === void 0 ? {} : { panel: async (handle, request, ctx) => checkedAnswer(checkPanelAnswer(request, await facetCall("monitoring.panel", (session) => {
			const offered = checkMonitoringFacet(session.calls, "panel");
			return offered.length > 0 ? offered : checkMonitoringPanelRequest(session.monitoring, request);
		}, panel, monitoringImpl, handle, request, ctx))) },
		...poolStats === void 0 ? {} : { poolStats: async (handle, ctx) => checkedAnswer(checkPoolStatsAnswer(await contextCall("monitoring.poolStats", (session) => checkMonitoringFacet(session.calls, "poolStats"), poolStats, monitoringImpl, handle, ctx))) }
	};
	const { check } = provider;
	const servedTestConnection = { ...check === void 0 ? {} : { check: async (handle, ctx) => checkedAnswer(checkTestConnectionAnswer(await contextCall("testConnection.check", (session) => checkTestConnectionFacet(session.calls, "check"), check, testConnectionImpl, handle, ctx))) } };
	const { reading } = provider;
	const servedAgent = { ...reading === void 0 ? {} : { reading: async (handle, request, ctx) => {
		let stated;
		const answer = await facetCall("agent.reading", (session) => {
			const refusals = agentReadingRefusals(session, request);
			stated = session.readings.find(({ id }) => id === request.reading);
			return refusals;
		}, reading, agentImpl, handle, request, ctx);
		const read = checkedAnswer(checkAgentReadingAnswer(stated, request, answer));
		return freezeData(packageReadingAnswer(read));
	} } };
	return Object.freeze({
		open,
		close,
		health: async (handle, ctx) => checkedAnswer(checkHealthAnswer(await contextCall("health", () => [], provider.health, impl, handle, ctx))),
		console: Object.freeze(served),
		objects: Object.freeze(servedObjects),
		maintenance: Object.freeze(servedMaintenance),
		monitoring: Object.freeze(servedMonitoring),
		...check !== void 0 && { testConnection: Object.freeze(servedTestConnection) },
		...reading !== void 0 && { agent: Object.freeze(servedAgent) }
	});
}

export { CONFIRMATION_READER_BUDGET_FLOOR_MS, CONFIRMATION_READER_BUDGET_MS_PER_KIB, FRAME_PARTS, FRAME_REFUSAL_RULES, FrameRefusalError, REFUSED_LOOPBACK_PORT, REQUEST_READER_BUDGET_FLOOR_MS, REQUEST_READER_BUDGET_MS_PER_KIB, SERVED_CALLS, checkAgentCard, checkAgentReading, checkConfirmationReader, checkDeclaredCompletions, checkRequestReader, completionCorpus, confirmationReaderCorpus, frameRefusalSentence, memoryByteTransport, readFrame, requestReaderCorpus, roundTripRefusals, runConfirmationReaderCheck, runRequestReaderCheck, serve };