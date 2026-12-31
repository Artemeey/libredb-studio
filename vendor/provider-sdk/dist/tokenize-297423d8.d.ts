import { EditorTokenName, EditorTokenizer, EditorTokenizerPair, EditorTokenizerRule, EditorTokenizerState, EditorTokenizerWordCase, EditorTokenizerWordList } from "./manifest-types.generated-3e8c6b11.js";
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
/** Why a pattern is outside the subset: each construct the subset refuses has its own reason. */
export type TokenizerPatternReason = "length" | "character" | "anchor" | "lookaround" | "backreference" | "named-group" | "group-modifier" | "lazy-quantifier" | "escape" | "bracket" | "brace" | "empty-class" | "class-range" | "quantifier" | "count" | "depth" | "unbalanced" | "repeated-empty" | "empty-match" | "too-large";
/**
 * What a character set holds outside ASCII: nothing, everything, the white space `\s` reads, everything but that, or
 * everything but the two line terminators `.` does not read. Every set a pattern writes is one of these outside ASCII,
 * and each is closed under case, so ignoreCase never changes it.
 */
type NonAsciiPart = "none" | "all" | "space" | "not-space" | "not-line-terminator";
/** A set compiled for one ignoreCase: its ASCII members by code, folded and negated, and its part outside ASCII. */
interface CompiledSet {
  readonly ascii: Uint8Array;
  readonly nonAscii: NonAsciiPart;
}
/**
 * A pattern's program. Each instruction is an operation and up to two operands: a set's index for a character, the
 * preferred and the other target for a split, the target for a jump.
 */
interface PatternProgram {
  /** The number of instructions, the final match included. */
  readonly length: number;
  /** Whether the pattern is tried only at the start of a line. */
  readonly atLineStart: boolean;
  readonly operations: Uint8Array;
  readonly first: Int32Array;
  readonly second: Int32Array;
  readonly sets: readonly CompiledSet[];
}
/** The steps a line may cost per character, its budget being this times one more than its length. */
export declare const TOKENIZER_STEPS_PER_CHARACTER = 512;
/** A rule the tokenizer entry refuses a declared tokenizer under; the manifest validator refuses it under the same. */
export type TokenizerRefusalRule = "tokenizer-pattern-outside-subset" | "tokenizer-pattern-matches-empty" | "tokenizer-pattern-too-large" | "tokenizer-state-duplicate" | "tokenizer-state-undeclared" | "tokenizer-state-shape" | "tokenizer-transition-twice" | "tokenizer-word-list-duplicate" | "tokenizer-word-list-undeclared" | "tokenizer-word-twice";
/** A refusal of a declared tokenizer: its rule, a JSON Pointer into the tokenizer, and for a pattern the reason. */
export interface TokenizerRefusal {
  readonly rule: TokenizerRefusalRule;
  readonly pointer: string;
  /** For a pattern refused, the construct it is refused by (pattern.ts). */
  readonly reason?: TokenizerPatternReason;
}
/** A declared tokenizer the entry refuses to compile, with every refusal. */
export declare class TokenizerDataError extends Error {
  readonly refusals: readonly TokenizerRefusal[];
  constructor(refusals: readonly TokenizerRefusal[]);
}
/**
 * Where a line starts and ends: the index of its main state among the tokenizer's states, and of the nested state
 * above it, or null for none. Frozen; two are the same state exactly when `tokenizerStatesEqual` says so.
 */
export interface TokenizerLineState {
  readonly main: number;
  readonly nested: number | null;
}
/** The state a text starts in: the first state, with nothing above it. */
export declare const INITIAL_TOKENIZER_STATE: TokenizerLineState;
export declare function tokenizerStatesEqual(left: TokenizerLineState, right: TokenizerLineState): boolean;
/** Where a token starts in its line, and how it is drawn; it runs to the next token's start or the line's end. */
export interface TokenizerToken {
  readonly start: number;
  readonly token: EditorTokenName;
}
/** One line read: its tokens, adjacent equal tokens merged and the first at 0 on a non-empty line; and its cost. */
export interface TokenizedLine {
  readonly tokens: readonly TokenizerToken[];
  /** The state the next line starts in. */
  readonly state: TokenizerLineState;
  /** The matcher steps the line cost. */
  readonly steps: number;
  /** Whether the line's budget ran out, so its rest is one plain token. */
  readonly exhausted: boolean;
}
type Transition = {
  readonly kind: "none";
} | {
  readonly kind: "push";
  readonly state: number;
} | {
  readonly kind: "pop";
} | {
  readonly kind: "switch";
  readonly state: number;
};
interface CompiledRule {
  readonly program: PatternProgram;
  readonly token: EditorTokenName;
  readonly words: readonly {
    readonly list: ReadonlySet<string>;
    readonly token: EditorTokenName;
  }[];
  readonly transition: Transition;
}
interface CompiledState {
  readonly nested: boolean;
  readonly rules: readonly CompiledRule[];
  /** The main state the next line starts in, for a main state that names one. */
  readonly lineEnd: number | null;
}
/** A declared tokenizer compiled; made only by `compileTokenizer`, from a tokenizer it refuses nothing of. */
export interface CompiledTokenizer {
  readonly ignoreCase: boolean;
  readonly states: readonly CompiledState[];
  /** The length of the longest program of its rules, which sizes a line's scratch. */
  readonly longestProgram: number;
}
/** A declared tokenizer rule with the word cases it may leave out composed: none where it reads no word list. */
interface ComposedTokenizerRule extends Omit<EditorTokenizerRule, "words"> {
  readonly words: readonly EditorTokenizerWordCase[];
}
/** A declared tokenizer state with its rules composed. */
interface ComposedTokenizerState extends Omit<EditorTokenizerState, "rules"> {
  readonly rules: readonly ComposedTokenizerRule[];
}
/**
 * A declared tokenizer with each member it may leave out composed (`composeTokenizerData`): its word lists, none where
 * no rule reads one; its comment marker, null where the editor's comment command writes none; its closing pairs, none
 * where the editor closes none; and each rule's word cases, none where the rule reads no word list.
 */
export interface ComposedEditorTokenizer {
  readonly ignoreCase: boolean;
  readonly wordLists: readonly EditorTokenizerWordList[];
  readonly states: readonly ComposedTokenizerState[];
  readonly lineComment: string | null;
  readonly autoClosingPairs: readonly EditorTokenizerPair[];
}
/**
 * `data` composed once: each member it leaves out read at its absent reading (`absentReading`), every member it states
 * kept as stated. Every reader of a declared tokenizer, the refusals and the compiler here and Studio's registration of
 * the language, reads this form, so no reader reads an authored member it may leave out.
 */
export declare function composeTokenizerData(data: EditorTokenizer): ComposedEditorTokenizer;
/**
 * Every refusal of `data`, its pointers relative to the tokenizer: each pattern outside the subset; a state or a word
 * list named twice; a push, a switch, a line end or a word case naming no declared state or list; a rule stating more
 * than one of push, pop and switchTo; a shape the stack of two refuses (a first state some rule pushes, a pop from a
 * main state, a push or a switch from a nested state, a switch to a nested state, a line end on a nested state or
 * naming one); and a word in two places, compared lower-cased under ignoreCase. The bounds on counts and lengths are
 * the manifest schema's, which a caller validates the tokenizer against first.
 */
export declare function tokenizerRefusals(data: EditorTokenizer): readonly TokenizerRefusal[];
/**
 * `authored`, a tokenizer as a manifest states it, composed once (`composeTokenizerData`) and compiled for
 * `tokenizeEditorLine`.
 *
 * @throws {TokenizerDataError} Where `tokenizerRefusals` refuses anything of `authored`, naming every refusal.
 */
export declare function compileTokenizer(authored: EditorTokenizer): CompiledTokenizer;
/** One match of a line read: where it starts and ends, how it is drawn, and the states before and after it. */
export interface TokenizerMatch {
  readonly start: number;
  readonly end: number;
  readonly token: EditorTokenName;
  readonly before: TokenizerLineState;
  /** The state after the match, before the line end is applied. */
  readonly after: TokenizerLineState;
}
/**
 * One line read match by match: every match in order, unmerged, covering the line from 0 to its end; and the state the
 * next line starts in, its steps and its budget, as `tokenizeEditorLine` answers them.
 */
export interface TracedLine {
  readonly matches: readonly TokenizerMatch[];
  readonly state: TokenizerLineState;
  readonly steps: number;
  readonly exhausted: boolean;
}
/**
 * One line of text read from `state`: its tokens and the state the next line starts in, within the line's step
 * budget, as the entry's docblock states.
 *
 * @throws {TypeError} Where `state` is not one of the tokenizer's states.
 */
export declare function tokenizeEditorLine(tokenizer: CompiledTokenizer, line: string, state: TokenizerLineState): TokenizedLine;
/**
 * One line of text read from `state` match by match, as `tokenizeEditorLine` reads it: merging adjacent matches drawn
 * alike gives its tokens. The completion entry reads where the cursor stands from it: the state after the last match
 * is the state at the line's end before the line end applies.
 *
 * @throws {TypeError} Where `state` is not one of the tokenizer's states.
 */
export declare function traceEditorLine(tokenizer: CompiledTokenizer, line: string, state: TokenizerLineState): TracedLine;
export {};