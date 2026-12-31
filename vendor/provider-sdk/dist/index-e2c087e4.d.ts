import { TaggedJson, TaggedObject } from "./tagged-json-6e687891.js";
/**
 * The console text's size in UTF-8 bytes, the unit every console bound is stated in.
 *
 * Counted from the UTF-16 code units without encoding the text: a code unit below 0x80 is one byte, below 0x800
 * two, a surrogate pair four, and any other unit three, a lone surrogate included, because an encoder writes it
 * as U+FFFD, which is three bytes.
 */
export declare function utf8ByteLength(text: string): number;
/**
 * Whether the text is longer than `limit` UTF-8 bytes. Every code unit is one to three bytes, so a text of more
 * than `limit` units is over and one of at most a third of `limit` units is under, both without counting; only
 * the texts in between are counted.
 */
export declare function exceedsUtf8Bytes(text: string, limit: number): boolean;
/**
 * A console dialect as data: the request grammar every console shares, with every difference between consoles
 * declared here rather than branched on.
 *
 * A console text is one HTTP-shaped request: comment lines, one request line (a method and a route, with an
 * optional query string), and one JSON object as its body. The dialect says which methods, which prefix, which
 * comment markers and which bounds; the route table says which routes, with their parameters, query keys and body
 * rule. A provider holds its own dialect and hands it to these modules, or its manifest states the dialect and
 * routes as data (`editor.language.consoleData`), which Studio's editor reads into these shapes.
 */
/** What a path parameter holds: a name, checked here as non-empty, or a point id, unsigned 64-bit digits or a UUID. */
export type ParamKind = "name" | "point-id";
/** What a route does, which the browser's confirmation gate reads: a read runs, anything else asks first. */
export type RouteClass = "read" | "write" | "destructive" | "admin";
/** One query key a route declares, and the values it takes. */
export interface QueryKeySpec {
  /**
   * `"text"` takes any non-empty value up to the dialect's `maxTextBytes`, counted in bytes, and leaves the rest
   * to the provider's own phase 0. It exists for keys none of the kinds above can carry: a path expression, a count
   * that may be negative, or a sequence number past the safe integer the numeric kinds stop at. A kind of its own
   * for each would put numeric rules in this module that one provider uses; this one keeps the sentence honest
   * ("takes text") and leaves the numbers where they have to be checked anyway, by the provider.
   */
  readonly kind: "positive-int" | "positive-int-or-words" | "word-list" | "text";
  /** The words the key takes: one of them for `positive-int-or-words`, a comma-separated list of them for `word-list`. */
  readonly words?: readonly string[];
}
/** One route of a console's table. */
export interface RouteSpec<Op extends string = string> {
  readonly method: string;
  /**
   * The route after the dialect's prefix, with each path parameter written as `{name}`: `items/search`, or
   * `things/{name}/query` under the prefix `/`. A request writes it after the prefix, or alone where the dialect
   * allows the short form.
   */
  readonly template: string;
  readonly op: Op;
  readonly class: RouteClass;
  readonly params: Readonly<Record<string, ParamKind>>;
  readonly query: Readonly<Record<string, QueryKeySpec>>;
  /** `"optional"`: an absent body is read as `{}`. */
  readonly body: "none" | "optional" | "required";
}
/** A console's dialect: its grammar facts and its bounds. */
export interface ConsoleDialectSpec {
  /** The dialect id, which is also the Monaco language id of its editor. */
  readonly id: string;
  readonly methods: readonly string[];
  readonly pathPrefix: string;
  /** Whether a route may be written without the prefix. */
  readonly shortForm: boolean;
  /** The comment markers a line before the request line may start with; after it, none is a comment marker. */
  readonly commentMarkers: readonly string[];
  /** Whether `//` opens a comment to the end of the line after the request line, outside strings. */
  readonly bodyComments: boolean;
  /** The bound on the whole text, in UTF-8 bytes, checked before the text is read. */
  readonly maxTextBytes: number;
  /** The deepest nesting of objects and arrays the body may hold, the body object counting as one. */
  readonly maxDepth: number;
  /** Objects, arrays that are neither all numbers nor all strings, and every value outside such arrays. */
  readonly maxNodes: number;
  /** The numbers inside arrays whose elements are all numbers. */
  readonly maxNumericLeaves: number;
  /** The strings inside arrays whose elements are all strings. */
  readonly maxScalarLeaves: number;
}
/**
 * When a rule refuses a request: phase 0 reads the text alone and makes no call of any kind, phase 1 reads the
 * schema first, with exactly one bounded, read-only metadata sequence and no execution call.
 */
export type ValidationPhase = 0 | 1;
/**
 * A request refused before its execution call, with the phase whose rule refused it. A plain `Error`: a provider
 * catches it inside its own code and raises it at its error edge as the kind it chooses.
 */
export declare class RequestRefusal extends Error {
  readonly phase: ValidationPhase;
  /** The body key the refusal names, when it names one. */
  readonly key: string | null;
  constructor(message: string, phase: ValidationPhase,
  /** The body key the refusal names, when it names one. */
  key?: string | null);
}
/**
 * The console's tokeniser, one physical line at a time.
 *
 * The editor's tokens provider calls it line by line, and the parser and the formatter read a whole text through
 * the same function, so the words the editor draws are the words the request is built from. It is a tokeniser,
 * not a pre-pass: a string is scanned first, to its closing unescaped quote, so a `//` or a `#` inside a string is
 * string text; `//` opens a comment only at a token boundary outside any string, only after the request line and
 * only where the dialect declares body comments, and runs to the end of the line, a CR before the LF included.
 * A comment never opens or closes a string. Nothing here refuses a text: a token the grammar does not allow is
 * `invalid`, and the parser names it.
 */
export type ConsoleTokenKind = "comment" | "method" | "path" | "path-param" | "query" | "key" | "string" | "number" | "keyword" | "punctuation" | "whitespace" | "invalid";
/** One token: its kind, its 1-based line and its 0-based start and end columns on that line. */
export interface ConsoleToken {
  readonly kind: ConsoleTokenKind;
  readonly line: number;
  readonly start: number;
  readonly end: number;
}
/** What one line hands the next. Bounded whatever the text holds. */
export interface ConsoleLineState {
  readonly section: "before-request" | "body" | "after-body";
  /** True when the line ended inside a string, which the next line continues as invalid text up to its quote. */
  readonly inString: boolean;
  /** Open objects and arrays, capped at the dialect's `maxDepth + 1`. */
  readonly depth: number;
}
export declare const INITIAL_CONSOLE_STATE: ConsoleLineState;
/**
 * The tokens of one line, read in the state the line before left, and the state this line leaves.
 *
 * `lineNumber` is the token's `line`; `charge`, when given, sees every token before it joins the line's list, which
 * is where the parser charges its bounds, so an oversize text is refused before its tokens are kept. A charge that
 * returns false stops the line after that token: the rest of the line is not read, and the state returned is the
 * state at the stop.
 */
export declare function tokenizeLine(spec: ConsoleDialectSpec, line: string, state: ConsoleLineState, lineNumber?: number, charge?: (token: ConsoleToken, line: string) => unknown): {
  readonly tokens: readonly ConsoleToken[];
  readonly state: ConsoleLineState;
};
/** Whether two line states are the same, which tells the editor that the lines below need no new reading. */
export declare function consoleLineStatesEqual(a: ConsoleLineState, b: ConsoleLineState): boolean;
/**
 * The console grammar's one reader: a text is comment lines, one request line and one JSON object, read from
 * the lexer's tokens and refused by name at the first rule it breaks.
 *
 * The order is fixed, because a text can break several rules and the refusal names the first: the text bound,
 * then the body bounds while the lexer reads (depth, nodes, numbers in number lists, strings in string lists),
 * then the request line (method, target, route, path parameters, query string), then the body's grammar, then
 * whether the route takes a body. Every refusal is a phase 0 `ConsoleRefusal`, and nothing here makes a call.
 */
/** A request the grammar accepted. */
export interface ConsoleRequest<Op extends string = string> {
  readonly route: RouteSpec<Op>;
  /**
   * The path parameters, percent-decoded: a point id is checked as unsigned 64-bit digits or a UUID, a name only
   * as non-empty, and each provider applies its own name rule.
   */
  readonly params: Readonly<Record<string, string>>;
  /** Only the query keys the route declares. */
  readonly query: Readonly<Record<string, string>>;
  readonly body: TaggedObject;
}
export type ConsoleRefusalCode = "empty" | "too-large" | "too-deep" | "too-many-nodes" | "too-many-numbers" | "too-many-scalars" | "no-request" | "second-request" | "comment-position" | "body-comment" | "unknown-method" | "unknown-route" | "absolute-url" | "header-line" | "fragment" | "query-key" | "query-value" | "path-template" | "path-param" | "body-not-allowed" | "body-required" | "malformed-json" | "unterminated-string" | "ellipsis" | "trailing-comma" | "duplicate-key" | "prototype-key";
/**
 * A console text the grammar refuses, with the rule's code, its sentence and the 1-based line and column it names; the
 * message is the sentence followed by the place.
 *
 * The rule's code is `reason`, not `code`, so a caller that raises the refusal as an error class of its own, which may
 * carry a `code` of its own, keeps both. `sentence` is the refusal's words without the place, which such a caller
 * hands its own class with `line` and `column`. A reader that branches on the grammar's rule reads `reason`.
 */
export declare class ConsoleRefusal extends RequestRefusal {
  readonly reason: ConsoleRefusalCode;
  readonly sentence: string;
  readonly line: number;
  readonly column: number;
  constructor(reason: ConsoleRefusalCode, sentence: string, line: number, column: number, key?: string | null);
}
/** A text the lexer has read within the dialect's bounds, and where its request line is. */
export interface ConsoleText {
  readonly lines: readonly string[];
  /**
   * Each line's tokens, up to the first token the body's grammar cannot take when there is one: the read stops
   * there, and `readConsoleBody` refuses the text at that token. Whitespace is never kept, and a comment only when
   * the caller asks for comments, so a line of either alone costs a request no token.
   */
  readonly tokens: readonly (readonly ConsoleToken[])[];
  readonly request: {
    /** The request line's 0-based index. */
    readonly line: number;
    readonly method: string;
    /** 0-based columns on the request line. */
    readonly methodColumn: number;
    readonly target: string;
    readonly targetColumn: number;
    /** The column the body may start at: the end of the target. */
    readonly bodyColumn: number;
  };
}
/**
 * The text read within the dialect's bounds: the text bound in UTF-8 bytes before anything else, then every line
 * through the lexer with the body bounds charged as it reads, then the request line found. Refuses an empty text,
 * an oversize one, a body past a bound, and a text that holds no request line. `comments` keeps the comment tokens,
 * which only a reader that writes the text back needs.
 */
export declare function consoleTokens(spec: ConsoleDialectSpec, text: string, comments?: boolean): ConsoleText;
/**
 * The body of a text the lexer read: one JSON object after the request line's target, or null when there is none.
 * Refuses a header line, a second request, a comment where the dialect takes none, and every JSON error by name.
 */
export declare function readConsoleBody(spec: ConsoleDialectSpec, text: ConsoleText): TaggedObject | null;
/**
 * One console text read as one request against the route table, or a `ConsoleRefusal` naming the first rule it
 * breaks. Nothing here sends anything; a provider composes this with its own phase 0 rules.
 */
export declare function parseConsole<Op extends string>(spec: ConsoleDialectSpec, routes: readonly RouteSpec<Op>[], text: string): ConsoleRequest<Op>;
/**
 * What the grammar read of one console text: the request, or the refusal naming the first rule it breaks. `ok` tells
 * the arms apart, so no caller narrows by class, which several copies of the SDK in one process would not share.
 */
export type ConsoleReading<Op extends string = string> = {
  readonly ok: true;
  readonly request: ConsoleRequest<Op>;
} | {
  readonly ok: false;
  readonly refusal: ConsoleRefusal;
};
/**
 * One console text read as `parseConsole` reads it, its refusal answered as a value instead of thrown: the refusal
 * is the same `ConsoleRefusal` `parseConsole` throws, so a provider can still raise it. Anything else thrown, which is
 * no refusal of the grammar's, passes as itself.
 */
export declare function readConsoleRequest<Op extends string>(spec: ConsoleDialectSpec, routes: readonly RouteSpec<Op>[], text: string): ConsoleReading<Op>;
/**
 * A console's refused routes as data, and the sentence a refused request line reads.
 *
 * A pattern is the path after the console's prefix, split on `/`: a fixed segment matches itself, `*` stands for any
 * one segment, and a trailing `**` for one segment or more. The first row that matches names the route, so a table
 * writes its narrower rows first, and a row with methods matches those methods only.
 */
/** One kind of route a console does not run: what it is, its patterns, and the methods it covers, every one if none. */
export interface RefusedRouteClass {
  readonly what: string;
  readonly patterns: readonly string[];
  readonly methods?: readonly string[];
}
/** What a refusal sentence reads from a console: its prefix, the methods it sends, its rows and what it runs. */
interface RefusedRouteTable {
  readonly pathPrefix: string;
  readonly methods: readonly string[];
  readonly rows: readonly RefusedRouteClass[];
  /** The sentence that closes every refusal, naming what the console runs. */
  readonly runs: string;
}
/** Whether a pattern matches a path's segments. */
export declare function routePatternMatches(pattern: string, segments: readonly string[]): boolean;
/**
 * The sentence for a request line the console does not run: what the route is, where a row names it, and what the
 * console runs. `relative` is the path after the prefix, without its query string.
 */
export declare function refusedRouteSentenceFor(table: RefusedRouteTable, method: string, relative: string): string;
/**
 * One command line, read as words by the POSIX shell's quoting rules.
 *
 * Pure, and shipped to the browser: a console's parser, its confirmation gate and its editor's tokens provider all
 * read the text through this module, so a word the editor draws as one word is the word that runs. It imports
 * nothing and names no engine.
 *
 * A console that takes a command written for a shell runs no shell, so text a shell would expand or reject is
 * refused here rather than taken literally, which would read another word than the one the user meant. What a
 * shell does was measured against bash 5.2.21, dash and zsh 5.9: a `$` before anything but a blank, the end of the
 * word or a closing double quote, a backquote, a `~` that begins a word or follows the `=` or a `:` of an unquoted
 * `NAME=` word, an unquoted `=` that begins a word holding more than it, braces holding an unquoted comma or a `..`
 * quoted or not, a backslash that ends the text, and `;`, `&`, `|`, `<`, `>`, `(` and `)`. Glob characters stay
 * data, as a shell passes them when nothing matches.
 *
 * The text holds one command line: blank and comment lines may stand before and after it, a backslash-newline joins
 * two lines, and a quote may run across lines. `tokenizeShellLine` reads one physical line from a state, which is
 * what a tokens provider calls; `readShellCommand` applies the same reading to every line in turn, which is what a
 * parser calls, so the two cannot disagree. The state is five small values whatever the text holds. Lines end at
 * CRLF, CR or LF, as the editor's model ends them.
 */
export type ShellQuote = "none" | "single" | "double";
/** "before" up to the command line (blank and comment lines), "command" inside it, "after" past it. */
export type ShellSection = "before" | "command" | "after";
export interface ShellLineState {
  readonly section: ShellSection;
  readonly quote: ShellQuote;
  /** The line just read ended with a backslash-newline outside single quotes. */
  readonly continued: boolean;
  /** A word runs on past the end of the line just read. */
  readonly inWord: boolean;
  /** How many words of the command line were finished before this line; capped at 8, which no lead needs past. */
  readonly wordsBefore: number;
}
export declare const INITIAL_SHELL_LINE_STATE: ShellLineState;
export declare function shellLineStatesEqual(a: ShellLineState, b: ShellLineState): boolean;
export type ShellTokenKind = "word" | "flag" | "string" | "comment" | "whitespace" | "invalid";
export interface ShellToken {
  readonly kind: ShellTokenKind;
  /** 0-based offsets in the physical line. */
  readonly start: number;
  readonly end: number;
  /** For a word token: the index of the word it belongs to among the command line's words, when known. */
  readonly wordIndex?: number;
}
export interface ShellWord {
  readonly text: string;
  /** Whether any character of the word was quoted or escaped: a quoted "--" or "-x" is never a flag. */
  readonly quoted: boolean;
  /** 1-based line and 0-based column of the first source character; end is exclusive. */
  readonly line: number;
  readonly column: number;
  readonly endLine: number;
  readonly endColumn: number;
}
export type ShellRefusalCode = "unclosed-quote" | "trailing-backslash" | "shell-expansion" | "shell-operator" | "not-text" | "second-command";
export interface ShellRefusal {
  readonly code: ShellRefusalCode;
  /** The whole sentence; names a place in the text and never quotes a value. */
  readonly message: string;
  readonly line: number;
  readonly column: number;
}
/** The text's one command line as words; `words` is empty when the text holds only blank and comment lines. */
export type ShellReading = {
  readonly ok: true;
  readonly words: readonly ShellWord[];
} | {
  readonly ok: false;
  readonly refusal: ShellRefusal;
};
/** One physical line, from the state the line before left; what the editor's tokens provider calls. */
export declare function tokenizeShellLine(line: string, state: ShellLineState): {
  readonly tokens: readonly ShellToken[];
  readonly state: ShellLineState;
};
/**
 * The text's one command line as words. A lone surrogate anywhere refuses the text first; otherwise the earliest
 * refusal in the text is the one reported.
 */
export declare function readShellCommand(text: string): ShellReading;
/**
 * A word that reads back as itself in this reader and in bash, dash and zsh: bare when it is safe text, else
 * between single quotes with `'\''` for each single quote. A word that begins with `-` is left as it is; the caller
 * writes it after `--`. Throws for a CR, a U+0000 or a lone surrogate, none of which has a spelling here.
 */
export declare function quoteShellWord(text: string): string;
/** A text as a refusal quotes it, cut after 80 characters. */
export declare function shownText(text: string): string;
/** The JSON kind of a value, as a refusal names it, never the value itself. */
export declare function kindOf(value: TaggedJson | undefined): string;
export declare const isTaggedObject: (value: TaggedJson | undefined) => value is TaggedObject;
/** Whether the object holds the key with a value: a key written as null is a key left out. */
export declare const hasValue: (object: TaggedObject, key: string) => boolean;
/** The readers over one language's refusal function, which never returns. */
export declare function taggedReaders(refuse: (message: string, key: string) => never): {
  objectAt(value: TaggedJson | undefined, where: string): TaggedObject;
  listAt(value: TaggedJson | undefined, where: string): readonly TaggedJson[];
  stringAt(value: TaggedJson | undefined, where: string): string;
  booleanAt(value: TaggedJson | undefined, where: string): boolean;
  /** A whole number written as an integer literal, from `min` to `max`. */
  integerAt(value: TaggedJson | undefined, where: string, min: number, max: number): number;
  numberAt(value: TaggedJson | undefined, where: string): number;
  wordAt(value: TaggedJson | undefined, where: string, words: readonly string[]): string;
};
export {};