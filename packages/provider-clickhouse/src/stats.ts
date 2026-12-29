/**
 * The statement's figures as LibreDB Studio's results panel shows them: the provider owns the labels, the order and
 * the formatting, since only it knows what its engine's counters mean. Studio draws the list it is handed and knows
 * no ClickHouse counter (`QueryStat` in `@libredb/provider-sdk/calls`).
 *
 * Every counter the server reported is described here, in the order the panel shows them: first the two the Tabix
 * footer carries beside the elapsed time — the rows and bytes the statement read — and the memory it used (ClickHouse
 * 25.11), the three the strip reads inline; then the result's own rows and bytes, what the statement wrote, the rows it
 * expected to read and, where it carries a LIMIT, the rows the server counted before cutting the result — all of them
 * named on hover. A counter the server did not report is left out rather than shown as zero. Elapsed time travels as
 * the answer's own `executionTimeMs`, which Studio already draws beside the row count, so it is not repeated here.
 */
import type { QueryStat } from "@libredb/provider-sdk/calls";
import { formatBytes } from "@libredb/provider-sdk/values";
import type { ClickHouseStatementStats } from "./transport";

/** A count as text with its thousands separated, the way the results panel writes numbers. */
function count(value: number): string {
  return value.toLocaleString("en-US");
}

/** The figures of one statement, in the order the results panel shows them: empty where the server reported none. */
export function statementStats(stats: ClickHouseStatementStats): QueryStat[] {
  const items: QueryStat[] = [];
  if (stats.readRows !== undefined) {
    items.push({ key: "rowsRead", label: "Rows read", value: stats.readRows, unit: "rows" });
  }
  if (stats.readBytes !== undefined) {
    items.push({ key: "bytesRead", label: "Bytes read", value: formatBytes(stats.readBytes) });
  }
  if (stats.memoryUsageBytes !== undefined) {
    items.push({ key: "memoryUsage", label: "Memory usage", value: formatBytes(stats.memoryUsageBytes) });
  }
  if (stats.resultRows !== undefined) {
    items.push({ key: "resultRows", label: "Result rows", value: stats.resultRows, unit: "rows" });
  }
  if (stats.resultBytes !== undefined) {
    items.push({ key: "resultBytes", label: "Result bytes", value: formatBytes(stats.resultBytes) });
  }
  if (stats.writtenRows !== undefined) {
    items.push({ key: "writtenRows", label: "Written rows", value: stats.writtenRows, unit: "rows" });
  }
  if (stats.writtenBytes !== undefined) {
    items.push({ key: "writtenBytes", label: "Written bytes", value: formatBytes(stats.writtenBytes) });
  }
  if (stats.totalRowsToRead !== undefined) {
    items.push({
      key: "totalRowsToRead",
      label: "Rows to read",
      value: stats.totalRowsToRead,
      unit: "rows",
      hint: "The rows the server expects the statement to read",
    });
  }
  if (stats.rowsBeforeLimitAtLeast !== undefined) {
    items.push({
      key: "rowsBeforeLimit",
      label: "Rows before limit",
      value: stats.rowsBeforeLimitAtLeast,
      hint: `At least ${count(stats.rowsBeforeLimitAtLeast)} rows were counted before the LIMIT cut the result (an estimate)`,
    });
  }
  return items;
}
