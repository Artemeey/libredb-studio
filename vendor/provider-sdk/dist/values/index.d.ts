/**
 * The value codec: the one form a value takes when it crosses a JSON boundary (CONTRACT.md, "8. Values").
 * `ValueTag` is the schema's `$defs/valueTag`, the type generated from it, so the tag list is stated once.
 *
 * Beside the codec, readers of a value's text: `quoteUnsafeIntegers` and `carriesLossyNumber` find the 64-bit integers
 * and other number literals in a JSON text that `JSON.parse` would round, `parseChangesNumber` tells whether the parse
 * of the quoted text changes a number of it and `doubleKeepsDigits` whether a double holds one decimal,
 * `repeatsAKey` finds a key written twice in one JSON object's text, and `formatBytes` writes a byte count as display
 * text. `jsonSize` counts what a JSON text holds before it is parsed, `parseExact` parses it with every digit of its
 * numbers, and `numbersAsTexts` shows what came of that. `compactRecord` makes an object of the keys a database has, in the memory a parsed one takes.
 *
 * The graph value forms (`graph.ts`) are the tagged plain objects a graph engine's provider writes for a node, a
 * relationship and a path, which Studio's graph view draws.
 */
import { ValueTag } from "../manifest-types.generated-3e8c6b11.js";
import { GRAPH_TAG, GraphNodeJson, GraphPathJson, GraphRelationshipJson, GraphValueJson, JsonBounds, JsonSize, MAX_VALUE_DEPTH, RawNumber, ValueCodecError, WireValue, carriesLossyNumber, compactRecord, decodeValue, doubleKeepsDigits, encodeValue, formatBytes, graphColumnType, isGraphValueJson, isRawNumber, jsonSize, numbersAsTexts, parseChangesNumber, parseExact, quoteUnsafeIntegers, repeatsAKey } from "../index-d297ed7b.js";
export { GRAPH_TAG, type GraphNodeJson, type GraphPathJson, type GraphRelationshipJson, type GraphValueJson, type JsonBounds, type JsonSize, MAX_VALUE_DEPTH, type RawNumber, ValueCodecError, type ValueTag, type WireValue, carriesLossyNumber, compactRecord, decodeValue, doubleKeepsDigits, encodeValue, formatBytes, graphColumnType, isGraphValueJson, isRawNumber, jsonSize, numbersAsTexts, parseChangesNumber, parseExact, quoteUnsafeIntegers, repeatsAKey };