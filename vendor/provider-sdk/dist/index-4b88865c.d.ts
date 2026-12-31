import { CompiledTokenizer } from "./tokenize-297423d8.js";
import { EditorCompletion, EditorCompletionArgument, EditorCompletionColumns, EditorCompletionCommandLine, EditorCompletionGlobalFlag, EditorCompletionItemKind, EditorCompletionLead, EditorCompletionNameList, EditorCompletionPosition, EditorCompletionTyped, EditorCompletionWordList, EditorTokenName, EditorTokenizer, EditorTokenizerName } from "./manifest-types.generated-3e8c6b11.js";
/** A position's typed text with its tokens, texts and open states composed: none where it lists none. */
interface ComposedCompletionTyped extends Omit<EditorCompletionTyped, "tokens" | "texts" | "open"> {
  readonly tokens: readonly EditorTokenName[];
  readonly texts: readonly string[];
  readonly open: readonly EditorTokenizerName[];
}
/** A position with its typed text composed. */
interface ComposedCompletionPosition extends Omit<EditorCompletionPosition, "typed"> {
  readonly typed: ComposedCompletionTyped;
}
/** A global flag with whether it is offered composed: false where it states no offer. */
interface ComposedCompletionGlobalFlag extends Omit<EditorCompletionGlobalFlag, "offered"> {
  readonly offered: boolean;
}
/** A lead with its prompt words composed: none where the line opens with no prompt word. */
interface ComposedCompletionLead extends Omit<EditorCompletionLead, "prompts"> {
  readonly prompts: readonly string[];
}
/** A command line with its lead and its global flags composed. */
interface ComposedCompletionCommandLine extends Omit<EditorCompletionCommandLine, "lead" | "globalFlags"> {
  readonly lead?: ComposedCompletionLead;
  readonly globalFlags: readonly ComposedCompletionGlobalFlag[];
}
/**
 * A declared completion table with each member it may leave out composed: its word lists and its name lists, none
 * where it offers no fixed word or no name; its string arguments, none where it offers nothing there; each position's typed tokens, texts and open states, none where it lists
 * none; its command line's prompt words, none where the line opens with no prompt word; and whether each global flag is
 * offered, false where it states no offer. `positions` and `commandLine` stay exactly as stated, since a table states
 * exactly one of them.
 */
export interface ComposedEditorCompletion extends Omit<EditorCompletion, "wordLists" | "nameLists" | "positions" | "arguments" | "commandLine"> {
  readonly wordLists: readonly EditorCompletionWordList[];
  readonly nameLists: readonly EditorCompletionNameList[];
  readonly positions?: readonly ComposedCompletionPosition[];
  readonly arguments: readonly EditorCompletionArgument[];
  readonly commandLine?: ComposedCompletionCommandLine;
}
/** `data`, a completion table as a manifest states it, composed once. */
export declare function composeCompletionData(data: EditorCompletion): ComposedEditorCompletion;
/** What a position offers, its lists resolved. */
type CompiledOffer = {
  readonly kind: "words";
  readonly list: EditorCompletionWordList;
} | {
  readonly kind: "names";
  readonly list: EditorCompletionNameList;
} | {
  readonly kind: "columns";
  readonly columns: EditorCompletionColumns;
  readonly list: EditorCompletionNameList;
};
/** A position, its states as the tokenizer's indices. */
interface CompiledPosition {
  readonly states: ReadonlySet<number>;
  readonly tokens: ReadonlySet<EditorTokenName>;
  readonly texts: ReadonlySet<string>;
  readonly run: boolean;
  readonly open: ReadonlySet<number>;
  readonly offers: readonly CompiledOffer[];
}
/** A string argument, its lists resolved. */
interface CompiledArgument {
  readonly calls: ReadonlySet<string>;
  readonly argument: number;
  readonly offers: readonly Exclude<CompiledOffer, {
    readonly kind: "columns";
  }>[];
}
/** A completion table compiled for `completionItemsAt`. */
export interface CompiledCompletions {
  /** The characters whose typing asks for completion besides a word's, as the table states them. */
  readonly triggerCharacters: readonly string[];
  readonly reader: {
    readonly kind: "positions";
    readonly tokenizer: CompiledTokenizer;
    readonly positions: readonly CompiledPosition[];
    readonly arguments: readonly CompiledArgument[];
  } | {
    readonly kind: "command-line";
    readonly commandLine: ComposedCompletionCommandLine;
    readonly wordLists: ReadonlyMap<string, EditorCompletionWordList>;
    readonly nameLists: ReadonlyMap<string, EditorCompletionNameList>;
  };
}
/**
 * `authored`, a completion table as a manifest states it, composed once (`composeCompletionData`) and compiled beside
 * `tokenizerData`, the tokenizer its language states.
 *
 * @throws {TokenizerDataError} Where the tokenizer entry refuses the tokenizer.
 * @throws {CompletionDataError} Where `completionRefusals` refuses anything of `authored`, naming every refusal.
 */
export declare function compileCompletions(authored: EditorCompletion, tokenizerData: EditorTokenizer): CompiledCompletions;
/** One object of the editor's schema context, as the completion reads it. */
export interface CompletionSchemaObject {
  readonly name: string;
  /** The declared object kind it was listed under; an object with none is in no name list. */
  readonly kind?: string;
  /** Its segments; an object with no path, or an empty one, is written from its name. */
  readonly path?: readonly string[];
  readonly columns?: readonly {
    readonly name: string;
    readonly type: string;
  }[];
}
/** One item a completion offers. */
export interface CompletionItem {
  readonly label: string;
  readonly insertText: string;
  readonly kind: EditorCompletionItemKind;
  readonly detail?: string;
  /** The text the editor filters the item on, stated only for a name written between delimiters. */
  readonly filterText?: string;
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
export declare function spelledName(list: EditorCompletionNameList, segments: readonly string[]): string | undefined;
/** The longest text before the cursor, in UTF-16 code units, a completion reads; past it nothing is offered. */
export declare const COMPLETION_MAX_TEXT = 262144;
/**
 * What a completion answers at a cursor: the items, and `start`, the offset in the text from which the text up to the
 * cursor is replaced by an item's insert text. Where nothing is read at the cursor (no position or command matches, or
 * the cursor is past COMPLETION_MAX_TEXT) the items are empty and `start` is the cursor; a match whose offers yield no
 * item answers its own `start` with no items.
 */
export interface CompletionAnswer {
  readonly start: number;
  readonly items: readonly CompletionItem[];
}
/**
 * The items `compiled` offers at `offset` of `text`, with the editor's schema `objects`, as the completion entry's
 * docblock states. Only the text before the cursor is read.
 *
 * @throws {RangeError} Where `offset` is not an integer from 0 to the text's length.
 */
export declare function completionItemsAt(compiled: CompiledCompletions, text: string, offset: number, objects: readonly CompletionSchemaObject[]): CompletionAnswer;
/** The most UTF-8 bytes a completion table's canonical JSON text may hold. */
export declare const COMPLETION_MAX_BYTES = 32768;
/** A rule the completion entry refuses a table under; the manifest validator refuses it under the same. */
export type CompletionRefusalRule = "completion-reader-count" | "completion-arguments-reader" | "completion-list-duplicate" | "completion-list-undeclared" | "completion-state-undeclared" | "completion-state-shape" | "completion-join-shape" | "completion-escape-twice" | "completion-command-duplicate" | "completion-flag-value-shape" | "completion-too-large";
/** A refusal of a completion table: its rule and a JSON Pointer into the table, the empty string for the table. */
export interface CompletionRefusal {
  readonly rule: CompletionRefusalRule;
  readonly pointer: string;
}
/** A completion table the entry refuses to compile, with every refusal. */
export declare class CompletionDataError extends Error {
  readonly refusals: readonly CompletionRefusal[];
  constructor(refusals: readonly CompletionRefusal[]);
}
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
export declare function completionRefusals(authored: EditorCompletion, tokenizer: EditorTokenizer): readonly CompletionRefusal[];
export {};