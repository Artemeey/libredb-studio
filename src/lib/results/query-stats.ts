/**
 * The figures an engine reported about a statement's run (`QueryResult.stats`), written for the results strip.
 *
 * The provider owns what each figure means: it hands over a list of `QueryStat` items — a key, a label, a value,
 * an optional unit and an optional hint — and this module only formats numbers and lays the items out. Studio
 * knows no engine's counters: whatever an engine reports (ClickHouse's rows and bytes read, memory usage and rows
 * before a LIMIT, or any other engine's own figures) is drawn the same way.
 *
 * The readout lives in the stats strip under the tabs, LibreDB's own place for the facts of a result (rows,
 * columns, warnings, duration): the compact form shows the provider's first figures as values alone, in the
 * manner of Tabix's footer, and the hover title names each figure and carries its hint.
 *
 * The module imports only types, so a client component can bundle it.
 */
import type { QueryStat } from "@/lib/types";

/** How many figures the compact readout shows inline; every further figure stays in the hover title. */
const INLINE_STATS = 3;

/** A figure's value as text: a number with its thousands separated, text as the provider gave it. */
export function statValueText(stat: QueryStat): string {
  return typeof stat.value === "number" ? stat.value.toLocaleString("en-US") : stat.value;
}

/** A figure's value with its unit after it, for the compact readout (`2 rows`, `1.16 MB`). */
export function statCompactText(stat: QueryStat): string {
  const value = statValueText(stat);
  return stat.unit === undefined || stat.unit === "" ? value : `${value} ${stat.unit}`;
}

/**
 * The compact readout of the strip: the provider's first figures as their values alone (`2 rows · 2 B · 1.16 MB
 * mem`), the way Tabix writes its footer, with the labels left to the hover title. Empty when the engine reported
 * none, so a caller renders nothing from its length alone.
 */
export function queryStatsParts(stats: readonly QueryStat[] | undefined): string[] {
  if (stats === undefined) return [];
  return stats.slice(0, INLINE_STATS).map(statCompactText);
}

/**
 * Every figure the provider reported, one per line, for the hover title of the readout: its label, its value and,
 * where the provider gave one, its hint in parentheses. Empty when there are none.
 */
export function queryStatsDetail(stats: readonly QueryStat[] | undefined): string {
  if (stats === undefined) return "";
  return stats
    .map((stat) => {
      const line = `${stat.label}: ${statValueText(stat)}`;
      return stat.hint === undefined || stat.hint === "" ? line : `${line} (${stat.hint})`;
    })
    .join("\n");
}
