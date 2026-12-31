import { CountKind, ScoreSemantics, SparseEncoding, VectorDType, VectorFieldInfo, Warning } from "./functions-f802fd36.js";
import { TaggedJson, TaggedObject } from "./tagged-json-6e687891.js";
/**
 * The `columnTypes` text of a count column (vector-family spec 3.3). A count is labelled exact only when the engine
 * computed it exactly; a floor or an estimate is never reported as exact.
 */
export declare function countLabel(kind: CountKind): "Int64, exact count" | "Int64, estimate";
/**
 * Dense and multivector element checks (vector-family spec 3.3), run on what reaches the wire: a float element is
 * checked after `Math.fround`, because a float32, float16 or bfloat16 field receives the value rounded to float32
 * first. An underflow, a tiny value that flushes to zero or to a subnormal, is accepted.
 */
/** The facts of a field a vector is aimed at. */
export type VectorTarget = Pick<VectorFieldInfo, "name" | "kind" | "dtype" | "dimension">;
export type DTypeRange = {
  readonly kind: "float";
  readonly maxAbs: number;
} | {
  readonly kind: "integer";
  readonly min: number;
  readonly max: number;
};
/**
 * Each element type's accepted range. bfloat16's bound is the largest bfloat16 that every rounding mode keeps
 * finite (bits 0x7f7f0000), so the verdict does not depend on how the server rounds; float64 accepts every finite
 * double.
 */
export declare const DTYPE_RANGES: Readonly<Record<VectorDType, DTypeRange>>;
/** Why a vector is refused, naming the field, the element type, the position and the bound. */
export interface VectorRefusal {
  readonly field: string;
  readonly dtype: VectorDType;
  /** The element's position, or null for a length or shape refusal. */
  readonly index: number | null;
  readonly sentence: string;
}
/**
 * The numbers of a vector typed in the console: a float literal as its double, an integer literal as its double
 * once it is inside the safe integer range, and a number Studio produced as itself. A literal outside the safe
 * range, and anything that is not a number, is refused naming its position.
 */
export declare function vectorNumbers(target: VectorTarget, values: readonly TaggedJson[]): readonly number[] | VectorRefusal;
/** The length against the field's dimension (bytes for a binary field), then every element against its range. */
export declare function checkDenseElements(target: VectorTarget, values: readonly number[]): VectorRefusal | null;
/** A multivector: at least one row, every row checked as a dense vector, and rows times size at most `maxElements`. */
export declare function checkMultiVector(target: VectorTarget, rows: readonly (readonly number[])[], maxElements: number): VectorRefusal | null;
/**
 * Whether a number survives as a finite float32 (vector-family spec 3.3): `1e39` is finite as a double and
 * infinite once rounded to the float32 that reaches the wire.
 */
export declare function isFiniteFloat32(value: number): boolean;
/**
 * Sparse vectors (vector-family spec 3.3): one in-memory form, `{indices, values}` in ascending index order, read
 * from either written form. Indices are distinct non-negative integers below a bound the provider gives, because
 * the bound is engine data; values are finite float32. The two readers take the field first, so every refusal
 * names it and its element type, and check the entries as written before sorting them, so a refusal's `index` is
 * the position the element was written at.
 */
export interface SparseVector {
  readonly indices: readonly number[];
  readonly values: readonly number[];
}
/** An index map, `{"17": 0.5}`: each key a canonical decimal index, each value a number. */
export declare function sparseFromIndexMap(target: VectorTarget, map: TaggedObject, indexBoundExclusive: number): SparseVector | VectorRefusal;
/** Two parallel lists, `indices` of integer literals and `values` of numbers. */
export declare function sparseFromIndicesValues(target: VectorTarget, indices: readonly TaggedJson[], values: readonly TaggedJson[], indexBoundExclusive: number): SparseVector | VectorRefusal;
/**
 * A result cell read as a sparse vector, for a renderer that counts its entries; null when the cell is not of the
 * declared encoding. Never refuses: a cell is what the engine answered.
 */
export declare function sparseFromCell(cell: unknown, encoding: SparseEncoding): SparseVector | null;
/** Equal lengths, distinct integer indices from 0 to below the bound, and finite float32 values. */
export declare function checkSparse(target: VectorTarget, vector: SparseVector, indexBoundExclusive: number): VectorRefusal | null;
/**
 * A probe vector for a field (vector-family spec 3.3), which Generate Command writes into a search template: every
 * element of a float vector `Math.fround(1 / Math.sqrt(dimension))`, a unit vector; an int8 or uint8 element 1;
 * every byte of a binary vector 0x55, because an all-zero probe is degenerate under the set and angle metrics; a
 * sparse probe index 0 with value 1; a multivector one row of the dense probe. Null where the dimension is unknown
 * or is one no vector can have (not a positive integer, or a binary dimension that is not whole bytes), and the
 * provider then writes a template of comments only.
 */
export type ProbeVector = {
  readonly kind: "dense";
  readonly values: readonly number[];
} | {
  readonly kind: "sparse";
  readonly vector: SparseVector;
} | {
  readonly kind: "multi";
  readonly rows: readonly (readonly number[])[];
};
export declare function probeVector(target: VectorTarget): ProbeVector | null;
/**
 * The score column's text and cells (vector-family spec 3.3), one wording for every engine.
 *
 * The text names the engine's own score name and its direction. A squared Euclidean distance says so, because
 * another engine's Euclidean distance is not squared and the two numbers differ for the same pair of vectors. No
 * text states a bound on a similarity: quantised and reduced-precision vectors give cosine scores above 1.
 */
export declare function scoreColumnType(semantics: ScoreSemantics): string;
/** A score as a JSON cell can carry it: a finite number, or the word for a value that is not finite. */
export type ScoreCell = number | "Infinity" | "-Infinity" | "NaN" | "not finite";
/**
 * A finite score is the number. Infinity, -Infinity and NaN are written as those words, and a `null`, which is how
 * an engine prints a score that is not finite, as `"not finite"`, because JSON cannot carry a non-finite number
 * and a bare `null` reads as "no score".
 */
export declare function scoreCell(raw: number | null): ScoreCell;
/** The one warning a result carries when any of its scores is not finite, counting the rows. */
export declare function nonFiniteScoreWarning(rows: number): Warning;