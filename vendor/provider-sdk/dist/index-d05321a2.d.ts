/**
 * Key each row a driver read positionally by the result's column names, one value per name, in order.
 *
 * `fields` are the names `uniqueFieldNames` gave the declared columns, so a repeated or unnamed column lands under a
 * name of its own instead of overwriting another column's value, which is what reading the rows keyed by the declared
 * names did.
 *
 * Made with `compactRecord` rather than by assignment into a literal, because a column name is arbitrary SQL output:
 * `row["__proto__"] = v` replaces the prototype instead of adding a key, and `row["1000"] = v` takes 12 KB.
 *
 * A row whose value count is not the column count is refused: padding or cutting it would show a value under another
 * column's name, and nothing downstream could tell. The refusal is the caller's own error: `refusal` builds it from the
 * sentence that names the row and both counts, so a provider package raises its own error kind (for example
 * `providerError("query", { message })`) and Studio its own error class, under one rule.
 *
 * It names no engine.
 *
 * @throws The error `refusal` answers, for the first row whose value count is not the column count.
 */
export declare function keyRowsByPosition(fields: readonly string[], valueRows: readonly (readonly unknown[])[], refusal: (message: string) => Error): Record<string, unknown>[];
/** The keys of `rows`, first seen first. */
export declare function unionFields(rows: readonly object[]): string[];
/** The name a column the driver declares with no name is shown and keyed under, as one engine's own tools word it. */
export declare const UNNAMED_FIELD = "(No column name)";
/**
 * The names a result's columns are keyed under, one per declared column, in order: each non-empty and
 * different from every other, which is what `QueryResult.fields` promises.
 *
 * A driver may declare a column with no name (one engine leaves every unaliased expression unnamed) or two
 * columns with one name (a join that projects `id` from both tables). A row keyed by name then loses a value,
 * or carries an empty key no grid column can take. So a column with no name is named `UNNAMED_FIELD`, and a
 * repeat is numbered `name (2)`, `name (3)` (`numberedRepeatBase` reads that form back). A number never
 * produces a name the result itself declares, before or after the repeat, so no column the statement named is
 * shown under another column's value.
 *
 * Read the rows positionally and key them by these names; reading them keyed by the declared names is what
 * loses the value in the first place. Names that differ only in letter case stay apart, as row keys do.
 *
 * It names no engine.
 */
export declare function uniqueFieldNames(declared: readonly string[]): string[];
/**
 * The name a numbered name `name (N)` repeats, or null for a name not of that form: the one reader of the
 * format `uniqueFieldNames` writes, so a change to the format changes its readers with it. Any digits count,
 * and the base is read once (`a (2) (2)` gives `a (2)`). A statement may alias a column in this form itself;
 * the caller decides what that means for it.
 */
export declare function numberedRepeatBase(name: string): string | null;
/**
 * Rows keyed by their own keys (a document store's), with the result's columns named as `QueryResult.fields`
 * promises. The keys of one object are already distinct, so the only name `uniqueFieldNames` changes is an
 * empty key, which a grid column cannot take: every row carrying it is keyed under the new name instead.
 *
 * A result whose names all stay is answered as it is, without a copy; otherwise every row is rebuilt with
 * `compactRecord`, so a `__proto__` key stays a plain key.
 */
export declare function uniquelyKeyedRows(declared: readonly string[], rows: Record<string, unknown>[]): {
  fields: string[];
  rows: Record<string, unknown>[];
};