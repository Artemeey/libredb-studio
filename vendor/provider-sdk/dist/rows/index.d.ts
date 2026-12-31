/**
 * The row helpers a provider shapes its answers with: the names a result's columns are keyed under
 * (`uniqueFieldNames`, with `UNNAMED_FIELD`, `numberedRepeatBase`, `unionFields` and `uniquelyKeyedRows`), and rows a
 * driver read positionally keyed by those names (`keyRowsByPosition`).
 * Each is pure and names no engine, and the entry imports nothing outside its own directory but `compactRecord` of the
 * values entry, which is pure too, so it loads in a browser as on a server.
 * Studio computes these answers with the same functions, so a provider package and Studio compute one answer for one
 * SDK version: a package bundles its own copy of the SDK.
 */
import { UNNAMED_FIELD, keyRowsByPosition, numberedRepeatBase, unionFields, uniqueFieldNames, uniquelyKeyedRows } from "../index-d05321a2.js";
export { UNNAMED_FIELD, keyRowsByPosition, numberedRepeatBase, unionFields, uniqueFieldNames, uniquelyKeyedRows };