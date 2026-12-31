import "./composed-sql-d79fc56a.js";

// src/agent/catalog-cells.ts
/**
* The cell readers a catalog read's rows are read back with, each tolerating what a driver answers for a column: a
* number or a boolean where text was meant, a numeric column as text. Pure and engine-neutral.
*/
/** A row value as text. Engine drivers return numbers and booleans for some columns. */
function text(value) {
	return typeof value === "string" ? value : value === null || value === void 0 ? "" : String(value);
}
/** A boolean as drivers answer one: `true`, `"t"`, `"true"` or `1`. */
function truthy(value) {
	return value === true || value === "t" || value === "true" || value === 1;
}
/** `<schema>.<table>`, each read as text. */
const qualified = (schema, table) => `${text(schema)}.${text(table)}`;
/**
* A number an engine reported, or `null` when it reported nothing readable. Drivers disagree about the JavaScript type
* of a numeric column, some answering text, so the text form is accepted, and anything that does not read as a finite
* number becomes absence rather than a `NaN` that would later print as a row count.
*/
function numeric(value) {
	if (typeof value === "number") return Number.isFinite(value) ? value : null;
	if (typeof value !== "string" || value.trim() === "") return null;
	const parsed = Number(value);
	return Number.isFinite(parsed) ? parsed : null;
}

// src/agent/catalog-rows.ts
/** Applies `change` to a known table, and drops the row when there is no such table. */
function attach(tables, name, change) {
	const table = tables.get(name);
	if (table !== void 0) change(table);
}
/** Marks the column named `columnName` of `table` as part of its primary key. */
function markPrimary(table, columnName) {
	for (const column of table.columns) if (column.name === columnName) column.isPrimary = true;
}
/** A table named `name` with no column, index or foreign key, and no kind. */
function emptyTable(name) {
	return {
		name,
		columns: [],
		indexes: [],
		foreignKeys: []
	};
}

// src/agent/plan-reading.ts
/** The access a tally of a plan's steps reads as: a scan and an index mixed, either alone itself, neither unknown. */
function planAccessOf(tally) {
	if (tally.scanned && tally.indexed) return "mixed";
	if (tally.indexed) return "index";
	return tally.scanned ? "full-scan" : "unknown";
}
/** A number the engine reported, or nothing. `Number.isFinite` excludes NaN and Infinity alike. */
function reportedPlanNumber(value) {
	return typeof value === "number" && Number.isFinite(value) ? value : void 0;
}

export { attach, emptyTable, markPrimary, numeric, planAccessOf, qualified, reportedPlanNumber, text, truthy };