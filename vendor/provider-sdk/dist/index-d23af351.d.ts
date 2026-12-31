import "./functions-f802fd36.js";
/**
 * The cell readers a catalog read's rows are read back with, each tolerating what a driver answers for a column: a
 * number or a boolean where text was meant, a numeric column as text. Pure and engine-neutral.
 */
/** A row value as text. Engine drivers return numbers and booleans for some columns. */
export declare function text(value: unknown): string;
/** A boolean as drivers answer one: `true`, `"t"`, `"true"` or `1`. */
export declare function truthy(value: unknown): boolean;
/** `<schema>.<table>`, each read as text. */
export declare const qualified: (schema: unknown, table: unknown) => string;
/**
 * A number an engine reported, or `null` when it reported nothing readable. Drivers disagree about the JavaScript type
 * of a numeric column, some answering text, so the text form is accepted, and anything that does not read as a finite
 * number becomes absence rather than a `NaN` that would later print as a row count.
 */
export declare function numeric(value: unknown): number | null;