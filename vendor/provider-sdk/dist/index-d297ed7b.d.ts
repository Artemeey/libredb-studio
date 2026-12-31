import "./manifest-types.generated-3e8c6b11.js";
/**
 * A byte count as display text: `1536` is `1.5 KB`.
 *
 * A negative or non-finite input is not a magnitude, so it is refused as "N/A"
 * rather than drawn as a figure. All five of -1, -1536, NaN, Infinity and
 * -Infinity measured as the literal "NaN undefined" before this guard, by two
 * different routes: `Math.log` is NaN for a negative and for NaN, so the unit
 * index is NaN, while `Math.log(Infinity)` is Infinity, so the index is Infinity
 * - either way it lands outside the array and the division reduces to NaN. "N/A"
 * is the string a panel shows for a size it does not have. A real 0 stays "0 B"
 * because zero bytes IS a measurement, and `-0` reaches that arm first
 * (`-0 === 0` is true), so it never sees the refusal below.
 *
 * The ladder gains PB and EB, and the index is CLAMPED to its end. Two rungs is
 * a judgement, the clamp is the guarantee: a byte count stops being an exact
 * integer in a double at 2^53, which is 8 PB, so rungs past EB would spell
 * magnitudes the input can no longer carry - and a double stays finite up to
 * 1024^102 (measured), so no ladder length can outrun the input range. Without
 * the clamp a petabyte read as "1 undefined" - a number wearing a missing unit,
 * which scans as a figure rather than as garbage - and so did every larger
 * input. A size summed over every part of a large database reaches PB scale.
 */
export declare function formatBytes(bytes: number): string;
/**
 * Studio's value codec: the one form a value takes when it crosses a JSON boundary.
 *
 * JSON carries null, booleans, strings, finite numbers, arrays and objects. Every other
 * value Studio reads from a database is written as a TAGGED VALUE: an object whose own
 * keys are exactly `$` (the tag) and `v` (its payload, always a string or an object).
 *
 * | tag     | JavaScript value                                   | payload                                   |
 * |---------|----------------------------------------------------|-------------------------------------------|
 * | `i64`   | a `bigint` from -2^63 to 2^64 - 1                  | its decimal digits, no sign but `-`, no leading zero |
 * | `bytes` | a `Uint8Array` (a `Buffer` is one)                 | standard base64 with padding, canonical   |
 * | `ts`    | a valid `Date`                                     | exactly what `toISOString` writes         |
 * | `nf`    | `NaN`, `Infinity`, `-Infinity`                     | `"NaN"`, `"Infinity"`, `"-Infinity"`      |
 * | `obj`   | a data object whose own keys are exactly `$`, `v`  | that object with its two values encoded   |
 *
 * The tags are the manifest schema's `$defs/valueTag`, typed `ValueTag`, and
 * `sdk/tests/values/tags.test.ts` holds this table to that list.
 *
 * `obj` is the escape: without it a row with columns named `$` and `v` would be read
 * back as a tag. With it, an object with exactly those two keys is ALWAYS a tag on the
 * wire, and nothing a database hands back is ever mistaken for one.
 *
 * The domain is closed. `encodeValue` accepts the values above, the JSON values, arrays
 * without holes and objects whose prototype is `Object.prototype` or `null` (read by
 * their own enumerable string keys; no `toJSON` is called), and writes `-0` as `0`, as
 * JSON does. An object member whose value is `undefined` is left out, as JSON leaves it
 * out, and the `obj` escape is decided on the members written. Anything else (`undefined`
 * at the root or in an array, a function, a symbol, an invalid `Date`, a typed array other
 * than `Uint8Array`, an `ArrayBuffer`, a `Map`, a `Set`, an `Error`, a boxed primitive, a
 * class instance, an array hole, a wider `bigint`, an array or object nested inside
 * `MAX_VALUE_DEPTH` others, which a cycle always is) is refused with a `ValueCodecError`
 * naming the kind and the JSON Pointer of the place, never the value.
 *
 * One measure reads a row beside the codec's domain: `encodedSparseRowLengthWithin` sizes the row of a result that
 * states sparse rows, where a row's own top-level `undefined` cell is a member the row lacks, as if that cell were
 * `null`. It encodes nothing, and `encodeValue` still refuses such a row.
 *
 * `decodeValue` is strict and canonical: an unknown tag, a payload of the wrong type or
 * in a non-canonical spelling, any value `JSON.parse` cannot produce (meeting one means
 * a value skipped the encoder) and nesting past `MAX_VALUE_DEPTH` are refused the same
 * way. Decoded bytes are a plain `Uint8Array`; decoded objects have `Object.prototype` and own data properties, so a
 * `__proto__` key stays a key. A refusal's path points into the VALUE: a tagged value
 * counts as the one value it carries, so `/0/k` names the same place on both sides.
 *
 * No Node-only global is used (base64 is written and read through lookup tables), so the module
 * loads in the browser and the VS Code webview as well as on the server.
 *
 * A package whose worker child runs from `node -e` cannot import this module there, so the
 * child's bootstrap carries a plain-JavaScript copy restricted to what the child binds and
 * reads, and the package holds that copy's agreement with this module by round trips through
 * its real child in its own tests.
 */
/** A value as it stands on the wire: plain JSON. */
export type WireValue = null | boolean | number | string | WireValue[] | {
  [key: string]: WireValue;
};
/** A value the codec refuses, with the JSON Pointer of the place it stood. */
export declare class ValueCodecError extends Error {
  readonly path: string;
  constructor(message: string, path: string);
}
/**
 * The most arrays and objects a value may be nested inside (CONTRACT.md, "8. Values"). An array or a data object inside this
 * many others is refused on encode and on decode, so a deep or cyclic value is refused by name and never overflows the
 * stack. A tagged value counts as the one value it carries: the wire's tag wrapper adds no level. 256 clears every
 * engine's own JSON nesting limit (the engines that state one nest at most 100 or 128 levels) with room for the
 * rows around a document, and sits ten times below the shallowest stack overflow measured (2721 objects, encoding on
 * Node 24).
 */
export declare const MAX_VALUE_DEPTH = 256;
/** Encode one value into its wire form; refuses a value outside the domain with `ValueCodecError`. */
export declare function encodeValue(value: unknown): WireValue;
/** Decode one wire value; refuses a malformed tag or a value JSON cannot produce with `ValueCodecError`. */
export declare function decodeValue(wire: unknown): unknown;
/** A number as the literal it was sent as. `JSON.stringify` writes it back unchanged. */
export interface RawNumber {
  readonly rawJSON: string;
}
/** Whether `value` is a number of a parsed text that is kept as its literal (`parseExact`). */
export declare const isRawNumber: (value: unknown) => value is RawNumber;
/** The most a text may hold to be parsed. */
export interface JsonBounds {
  /** The most values, members and lists together. */
  readonly parts: number;
  /** The deepest nesting. */
  readonly depth: number;
  /**
   * The most lists and objects together, for an answer that may also hold millions of numbers in few lists, as vectors
   * do: a list or an object takes several times what a number in a list does. Without it `parts` alone bounds them.
   */
  readonly containers?: number;
}
export interface JsonSize {
  /** The text's values, members and lists together, up to the bound. */
  readonly parts: number;
  /** The lists and objects among them, up to the bound. */
  readonly containers: number;
  /** Which bound it is past, or undefined where it may be parsed. */
  readonly over: "parts" | "containers" | "depth" | undefined;
}
/**
 * What the JSON `text` holds, read no further than it takes to say that it is past `most`: what a parse of it takes goes
 * by how many parts it has rather than by how long it is, and one nested too deep cannot be parsed.
 */
export declare function jsonSize(text: string, most: JsonBounds): JsonSize;
/**
 * The parse of `text`, each integer past 2^53 and each other number a double would change as a `RawNumber`. It throws a
 * SyntaxError where `JSON.parse` does, and a RangeError for a text with such a number that is nested some thousand levels
 * deep, which `jsonSize` says before.
 */
export declare function parseExact(text: string): unknown;
/**
 * `value` as a cell shows it, each number kept as its literal (`RawNumber`) as the text of that, or `value` itself where
 * it holds none.
 */
export declare function numbersAsTexts(value: unknown): unknown;
/**
 * Graph values as tagged JSON
 *
 * A graph engine's result carries nodes, relationships and paths, which have no JSON form of their own.
 * A provider writes each one as a plain object tagged with `"~graph"`, in one of the three forms below, so a row is
 * JSON-safe before it leaves the server and Studio's graph view can still tell a node from a map that happens to hold
 * the same keys.
 * The view draws every tagged value it finds in a result's cells, and a provider names a result column after the one
 * form its values share with `graphColumnType`.
 *
 * This module holds only the forms and two pure helpers: recognising a tagged value, and naming a result column
 * after the one graph form its values share.
 * It is browser-safe: no driver import, no I/O.
 */
/** The key every graph form carries; its value names the form. */
export declare const GRAPH_TAG = "~graph";
export interface GraphNodeJson {
  readonly "~graph": "node";
  readonly elementId: string;
  readonly labels: readonly string[];
  readonly properties: Record<string, unknown>;
}
export interface GraphRelationshipJson {
  readonly "~graph": "relationship";
  readonly elementId: string;
  readonly type: string;
  readonly startNodeElementId: string;
  readonly endNodeElementId: string;
  readonly properties: Record<string, unknown>;
}
/** A path; a zero-length path is its start node and no relationship. */
export interface GraphPathJson {
  readonly "~graph": "path";
  readonly nodes: readonly GraphNodeJson[];
  readonly relationships: readonly GraphRelationshipJson[];
}
export type GraphValueJson = GraphNodeJson | GraphRelationshipJson | GraphPathJson;
/**
 * True for a plain object tagged as one of the three forms with every required
 * field of the right primitive type. A user's map with a `~graph` key of any
 * other value, or with a missing field, is data and stays false.
 */
export declare function isGraphValueJson(value: unknown): value is GraphValueJson;
/**
 * "Node", "Relationship", "Path" when every non-null value has that form;
 * "Mixed" when graph values of several forms or graph and non-graph values mix;
 * undefined when no value is a graph value, which includes an empty or all-null
 * column.
 */
export declare function graphColumnType(values: readonly unknown[]): "Node" | "Relationship" | "Path" | "Mixed" | undefined;
/**
 * 64-bit integers in JSON text.
 *
 * `JSON.parse` has no exact form for an integer wider than 2^53: it rounds one
 * silently, with no error at all. A server that sends a 64-bit column as an
 * UNQUOTED JSON number therefore cannot be parsed by the runtime alone, and the
 * only place left to fix it is the raw text, before it is parsed.
 *
 * A caller runs `quoteUnsafeIntegers` over an answer body before parsing it, and
 * again over any JSON text a string value of that body carries (a query plan
 * column, for example): the outer pass rightly leaves digits inside a string
 * alone, so the inner parse is a second, independent chance to round the same
 * value.
 *
 * Nothing here belongs to an engine: it is a property of JSON text and of
 * `JSON.parse`.
 */
/**
 * Quote every integer literal `JSON.parse` would round, leaving everything else
 * byte-for-byte alone.
 *
 * Live-verified on real ingested data: a BIGINT column holding 9007199254740993
 * (2^53 + 1) comes back from a SQL engine's HTTP answer as the UNQUOTED JSON
 * number 9007199254740993, and `JSON.parse` turns it into 9007199254740992 with
 * no error whatsoever. The quoted value then reaches the caller as an exact
 * string.
 *
 * A single pass, and STRING-AWARE, which is the whole difficulty: a digit run
 * inside `"id: 9007199254740993"` is a value the user is reading and must not be
 * touched. Only integers are rewritten - a float is a double on both sides, so
 * quoting one would turn a number the grid can sort into a string it cannot.
 */
export declare function quoteUnsafeIntegers(jsonText: string): string;
/**
 * True when some number literal in the text would come back different from a
 * `JSON.stringify(JSON.parse(text))` round trip.
 *
 * `quoteUnsafeIntegers` answers this for integers only, which is enough where the
 * value goes on to a grid cell. A caller that shows the JSON TEXT itself needs the
 * wider question, because a fraction or an exponent is rounded just as silently:
 * measured on a stored JSON document, a stored `12345678901234567890.12` came back as
 * 12345678901234567000, `0.1234567890123456789` as 0.12345678901234568 and `1e400`
 * as null. Each literal is compared with its own round trip, so a spelling the trip
 * would merely change (`1.0`) counts too: the stored text is the only one that is
 * certainly what was written. Digits inside a string value are skipped, the same
 * string-aware walk as above.
 */
export declare function carriesLossyNumber(jsonText: string): boolean;
/**
 * Whether a double keeps every digit of `decimal`: JavaScript prints the double of it with the same digits, though
 * not always in the same spelling (`19.90` as `19.9`, `1e2` as `100`).
 */
export declare function doubleKeepsDigits(decimal: string): boolean;
/**
 * True when `JSON.parse(quoteUnsafeIntegers(text))` holds some number of the text as anything but that number: an
 * integer past the safe range, which is its digits in a string there, or a number whose digits a double does not keep.
 *
 * Where `carriesLossyNumber` asks whether the parse prints the text again, this asks whether it holds the same
 * numbers, so a spelling alone (`19.90`, `1.0`, `1e2`) does not count. A caller that hands the parsed document on asks
 * it to tell whether the text has to go with it.
 */
export declare function parseChangesNumber(jsonText: string): boolean;
/**
 * Whether a key is written twice in the one JSON object a request holds.
 *
 * `JSON.parse` keeps the last of two equal keys without a word, so a reader that admitted a request by its parsed
 * value would read `{"read": "window", "read": "topic"}` as a topic read the model may not have meant. A request
 * reader refuses such a request instead, and this scan is how it finds one: `text` is one object JSON.parse
 * has already accepted, the scan tells keys from values by the object they sit in, and it decodes each key's spelling
 * as JSON does, so `"t\u006fpic"` is `topic`.
 *
 * Nothing here belongs to an engine: it is a property of JSON text and of `JSON.parse`.
 */
export declare function repeatsAKey(text: string): boolean;
/**
 * Objects whose keys are a database's own.
 *
 * JavaScript takes a key that is a number for a place in a list, and V8 keeps the values of such keys in one from 0 on. An
 * object that is given such a key after it was made gets room for half as many places again as the key names: made key by
 * key, by `Object.fromEntries` or a spread too, `{"1000":1}` takes 12 KB, and 200 bytes where `JSON.parse` makes it, which
 * knows all of its keys before (MEASURED 2026-12-30 under Node.js 24.24: every key up to 1,023 past the last one is so,
 * while the list has at most 5,000 places).
 *
 * On Bun 1.5 an object takes the same however it was made, up to 8 KB for a key below 1,000.
 */
/**
 * The object `Object.fromEntries` makes of `entries`, which a key `__proto__` is a key of too, but where one of the keys is
 * a number in the memory that `JSON.parse` takes for it. A package makes the objects of its rows with it where their keys
 * come from the database: a map, a document, a record.
 */
export declare function compactRecord<Value>(entries: readonly (readonly [key: string, value: Value])[]): Record<string, Value>;