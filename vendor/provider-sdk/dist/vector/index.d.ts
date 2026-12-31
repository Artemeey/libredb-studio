/**
 * The vector entry: the vector family's pure layer, in words no engine owns. What a vector field is, what a score
 * means and what a count claims (./types); the element checks of a dense vector and a multivector and the reader of
 * the numbers a console body types (./dense); the sparse vector's one form, its check and its readers of either cell
 * encoding (./sparse); a probe vector for a search template (./probe); a score column's text and cells (./score); a
 * count column's text (./count); and the float32 finiteness test (./float32). A result column's vector shape is the
 * calls' `VectorColumnShape`. Each export is pure and names no engine, and the entry imports nothing outside its own
 * directory but the tagged JSON values (`@libredb/provider-sdk/console`, whose module the readers share by identity)
 * and the calls' types, so it loads in a browser as on a server. Studio's vector engines and its results grid read the
 * same functions, so a provider package and Studio compute one answer for one SDK version.
 */
import { CountKind, ScoreKind, ScoreSemantics, SparseEncoding, VECTOR_DTYPES, VectorDType, VectorFieldInfo, VectorIndexKind, VectorKind, VectorMetric } from "../functions-f802fd36.js";
import { DTYPE_RANGES, DTypeRange, ProbeVector, ScoreCell, SparseVector, VectorRefusal, VectorTarget, checkDenseElements, checkMultiVector, checkSparse, countLabel, isFiniteFloat32, nonFiniteScoreWarning, probeVector, scoreCell, scoreColumnType, sparseFromCell, sparseFromIndexMap, sparseFromIndicesValues, vectorNumbers } from "../index-ab7de99c.js";
export { type CountKind, DTYPE_RANGES, type DTypeRange, type ProbeVector, type ScoreCell, type ScoreKind, type ScoreSemantics, type SparseEncoding, type SparseVector, VECTOR_DTYPES, type VectorDType, type VectorFieldInfo, type VectorIndexKind, type VectorKind, type VectorMetric, type VectorRefusal, type VectorTarget, checkDenseElements, checkMultiVector, checkSparse, countLabel, isFiniteFloat32, nonFiniteScoreWarning, probeVector, scoreCell, scoreColumnType, sparseFromCell, sparseFromIndexMap, sparseFromIndicesValues, vectorNumbers };