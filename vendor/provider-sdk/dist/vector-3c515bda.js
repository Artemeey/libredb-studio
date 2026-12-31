import { checkIntRange, isTaggedFloat, isTaggedInt } from "./tagged-json-894bb22f.js";

// src/vector/count.ts
/**
* The `columnTypes` text of a count column (vector-family spec 3.3). A count is labelled exact only when the engine
* computed it exactly; a floor or an estimate is never reported as exact.
*/
function countLabel(kind) {
	return kind === "exact" ? "Int64, exact count" : "Int64, estimate";
}

// src/vector/dense.ts
/**
* Each element type's accepted range. bfloat16's bound is the largest bfloat16 that every rounding mode keeps
* finite (bits 0x7f7f0000), so the verdict does not depend on how the server rounds; float64 accepts every finite
* double.
*/
const DTYPE_RANGES = Object.freeze({
	float32: Object.freeze({
		kind: "float",
		maxAbs: 34028234663852886e22
	}),
	float64: Object.freeze({
		kind: "float",
		maxAbs: Number.MAX_VALUE
	}),
	float16: Object.freeze({
		kind: "float",
		maxAbs: 65504
	}),
	bfloat16: Object.freeze({
		kind: "float",
		maxAbs: 33895313892515355e22
	}),
	int8: Object.freeze({
		kind: "integer",
		min: -128,
		max: 127
	}),
	uint8: Object.freeze({
		kind: "integer",
		min: 0,
		max: 255
	}),
	binary: Object.freeze({
		kind: "integer",
		min: 0,
		max: 255
	})
});
/** Whether a field of each element type receives a float element rounded to float32 first. */
const ROUNDED_TO_FLOAT32 = Object.freeze({
	float32: true,
	float64: false,
	float16: true,
	bfloat16: true,
	int8: false,
	uint8: false,
	binary: false
});
function fieldName(target) {
	return target.name === "" ? "The unnamed vector" : `Vector field ${JSON.stringify(target.name)}`;
}
function refusal$1(target, index, detail) {
	return {
		field: target.name,
		dtype: target.dtype,
		index,
		sentence: `${fieldName(target)} (${target.dtype}): ${detail}`
	};
}
function kindOf(value) {
	if (value === null) return "null";
	if (typeof value === "string") return "a string";
	if (typeof value === "boolean") return "a boolean";
	if (Array.isArray(value)) return "a list";
	return "an object";
}
function boundText(range, dtype) {
	if (range.kind === "integer") return `an integer from ${range.min} to ${range.max}`;
	return dtype === "float64" ? "a finite number" : `a finite number of absolute value at most ${range.maxAbs}`;
}
/**
* The numbers of a vector typed in the console: a float literal as its double, an integer literal as its double
* once it is inside the safe integer range, and a number Studio produced as itself. A literal outside the safe
* range, and anything that is not a number, is refused naming its position.
*/
function vectorNumbers(target, values) {
	const numbers = [];
	for (let index = 0; index < values.length; index++) {
		const value = values[index];
		if (typeof value === "number") numbers.push(value);
		else if (isTaggedFloat(value)) numbers.push(Number(value.text));
		else if (isTaggedInt(value)) {
			if (!checkIntRange(value, "safe")) return refusal$1(target, index, `element ${index} is ${value.digits}, outside the range a double holds exactly.`);
			numbers.push(Number(value.digits));
		} else return refusal$1(target, index, `element ${index} is ${kindOf(value)}, not a number.`);
	}
	return numbers;
}
/** The element at `index` against the field's element type, or the refusal naming it. */
function elementRefusal(target, index, value, label) {
	const range = DTYPE_RANGES[target.dtype];
	if (range.kind === "integer") {
		if (Number.isInteger(value) && value >= range.min && value <= range.max) return null;
	} else {
		const wire = ROUNDED_TO_FLOAT32[target.dtype] ? Math.fround(value) : value;
		if (Number.isFinite(wire) && Math.abs(wire) <= range.maxAbs) return null;
	}
	return refusal$1(target, index, `${label} is ${value}, not ${boundText(range, target.dtype)}.`);
}
/** The length against the field's dimension (bytes for a binary field), then every element against its range. */
function checkDenseElements(target, values) {
	if (target.dimension !== null) {
		if (target.dtype === "binary" && target.dimension % 8 !== 0) return refusal$1(target, null, `the field's dimension is ${target.dimension} bits, which is not a whole number of bytes, so no byte vector fits it.`);
		const expected = target.dtype === "binary" ? target.dimension / 8 : target.dimension;
		if (values.length !== expected) {
			const unit = target.dtype === "binary" ? "bytes" : "elements";
			const field = target.dtype === "binary" ? `a ${target.dimension}-bit binary vector takes exactly ${expected}` : `the field's dimension is ${expected}`;
			return refusal$1(target, null, `${values.length} ${unit} given, ${field}.`);
		}
	}
	for (let index = 0; index < values.length; index++) {
		const refused = elementRefusal(target, index, values[index], `element ${index}`);
		if (refused !== null) return refused;
	}
	return null;
}
/** A multivector: at least one row, every row checked as a dense vector, and rows times size at most `maxElements`. */
function checkMultiVector(target, rows, maxElements) {
	if (rows.length === 0) return refusal$1(target, null, "a multivector holds at least one row.");
	const total = rows.reduce((sum, row) => sum + row.length, 0);
	if (total > maxElements) return refusal$1(target, null, `${rows.length} rows hold ${total} elements, above the bound of ${maxElements}.`);
	let position = 0;
	for (let row = 0; row < rows.length; row++) {
		const values = rows[row];
		if (target.dimension !== null && values.length !== target.dimension) return refusal$1(target, null, `row ${row} holds ${values.length} elements, the field's dimension is ${target.dimension}.`);
		for (let index = 0; index < values.length; index++) {
			const refused = elementRefusal(target, position + index, values[index], `row ${row}, element ${index}`);
			if (refused !== null) return refused;
		}
		position += values.length;
	}
	return null;
}

// src/vector/float32.ts
/**
* Whether a number survives as a finite float32 (vector-family spec 3.3): `1e39` is finite as a double and
* infinite once rounded to the float32 that reaches the wire.
*/
function isFiniteFloat32(value) {
	return Number.isFinite(Math.fround(value));
}

// src/vector/probe.ts
function denseProbe(target, dimension) {
	if (target.dtype === "binary") return new Array(dimension / 8).fill(85);
	if (target.dtype === "int8" || target.dtype === "uint8") return new Array(dimension).fill(1);
	return new Array(dimension).fill(Math.fround(1 / Math.sqrt(dimension)));
}
function probeVector(target) {
	if (target.kind === "sparse") return {
		kind: "sparse",
		vector: {
			indices: [0],
			values: [1]
		}
	};
	const { dimension } = target;
	if (dimension === null || !Number.isInteger(dimension) || dimension < 1) return null;
	if (target.dtype === "binary" && dimension % 8 !== 0) return null;
	const values = denseProbe(target, dimension);
	return target.kind === "multi" ? {
		kind: "multi",
		rows: [values]
	} : {
		kind: "dense",
		values
	};
}

// src/vector/score.ts
/**
* The score column's text and cells (vector-family spec 3.3), one wording for every engine.
*
* The text names the engine's own score name and its direction. A squared Euclidean distance says so, because
* another engine's Euclidean distance is not squared and the two numbers differ for the same pair of vectors. No
* text states a bound on a similarity: quantised and reduced-precision vectors give cosine scores above 1.
*/
function scoreColumnType(semantics) {
	if (semantics.kind === "unranked") return "Float, not a similarity (constant 1.0)";
	const name = semantics.nativeName ?? semantics.metric;
	if (name === null) throw new Error(`A ${semantics.kind} score needs a native name or a metric to be labelled`);
	const order = semantics.better === null ? "rows are in rank order" : `${semantics.better} ranks first`;
	if (semantics.kind === "fused") return `Float, ${name} fusion, ${order}`;
	if (semantics.kind === "computed") return `Float, ${name} score, ${order}`;
	if (semantics.better === null) return `Float, ${name}, rows are in rank order`;
	return `Float, ${name}${semantics.metric === "euclidean_squared" ? " (squared Euclidean)" : ""}, ${semantics.better} is closer`;
}
/**
* A finite score is the number. Infinity, -Infinity and NaN are written as those words, and a `null`, which is how
* an engine prints a score that is not finite, as `"not finite"`, because JSON cannot carry a non-finite number
* and a bare `null` reads as "no score".
*/
function scoreCell(raw) {
	if (raw === null) return "not finite";
	if (Number.isNaN(raw)) return "NaN";
	if (raw === Number.POSITIVE_INFINITY) return "Infinity";
	if (raw === Number.NEGATIVE_INFINITY) return "-Infinity";
	return raw;
}
/** The one warning a result carries when any of its scores is not finite, counting the rows. */
function nonFiniteScoreWarning(rows) {
	return { message: rows === 1 ? "1 row has a score that is not a finite number; it is shown as a word, because JSON cannot carry it." : `${rows} rows have scores that are not finite numbers; they are shown as words, because JSON cannot carry them.` };
}

// src/vector/sparse.ts
const CANONICAL_INDEX = /^(?:0|[1-9][0-9]*)$/;
function refusal(target, index, detail) {
	const field = target.name === "" ? "The unnamed vector" : `Vector field ${JSON.stringify(target.name)}`;
	return {
		field: target.name,
		dtype: target.dtype,
		index,
		sentence: `${field} (${target.dtype}, sparse): ${detail}`
	};
}
/** A typed value as a number, or undefined when it is not one. */
function numberOf(value) {
	if (typeof value === "number") return value;
	if (isTaggedFloat(value)) return Number(value.text);
	if (isTaggedInt(value)) return Number(value.digits);
}
function sorted(indices, values) {
	const order = indices.map((index, position) => ({
		index,
		value: values[position]
	}));
	order.sort((a, b) => a.index - b.index);
	return Object.freeze({
		indices: Object.freeze(order.map((entry) => entry.index)),
		values: Object.freeze(order.map((entry) => entry.value))
	});
}
/** An index map, `{"17": 0.5}`: each key a canonical decimal index, each value a number. */
function sparseFromIndexMap(target, map, indexBoundExclusive) {
	const indices = [];
	const values = [];
	for (const key of Object.keys(map)) {
		if (!CANONICAL_INDEX.test(key)) return refusal(target, null, `the key ${JSON.stringify(key)} is not an index written as plain decimal digits.`);
		const value = numberOf(map[key]);
		if (value === void 0) return refusal(target, indices.length, `the value at index ${key} is not a number.`);
		indices.push(Number(key));
		values.push(value);
	}
	return checkSparse(target, {
		indices,
		values
	}, indexBoundExclusive) ?? sorted(indices, values);
}
/** Two parallel lists, `indices` of integer literals and `values` of numbers. */
function sparseFromIndicesValues(target, indices, values, indexBoundExclusive) {
	if (indices.length !== values.length) return refusal(target, null, `${indices.length} indices and ${values.length} values given; the two lists pair up.`);
	const indexNumbers = [];
	const valueNumbers = [];
	for (let position = 0; position < indices.length; position++) {
		const index = indices[position];
		if (!isTaggedInt(index) && !(typeof index === "number" && Number.isInteger(index))) return refusal(target, position, `index ${position} is not an integer.`);
		const value = numberOf(values[position]);
		if (value === void 0) return refusal(target, position, `value ${position} is not a number.`);
		indexNumbers.push(isTaggedInt(index) ? Number(index.digits) : index);
		valueNumbers.push(value);
	}
	return checkSparse(target, {
		indices: indexNumbers,
		values: valueNumbers
	}, indexBoundExclusive) ?? sorted(indexNumbers, valueNumbers);
}
/**
* A result cell read as a sparse vector, for a renderer that counts its entries; null when the cell is not of the
* declared encoding. Never refuses: a cell is what the engine answered.
*/
function sparseFromCell(cell, encoding) {
	if (cell === null || typeof cell !== "object" || Array.isArray(cell)) return null;
	if (encoding === "index-map") {
		const entries = Object.entries(cell);
		if (!entries.every(([key, value]) => CANONICAL_INDEX.test(key) && typeof value === "number")) return null;
		return sorted(entries.map(([key]) => Number(key)), entries.map(([, value]) => value));
	}
	const { indices, values } = cell;
	if (!Array.isArray(indices) || !Array.isArray(values) || indices.length !== values.length) return null;
	if (!indices.every((index) => Number.isInteger(index)) || !values.every((value) => typeof value === "number")) return null;
	return sorted(indices, values);
}
/** Equal lengths, distinct integer indices from 0 to below the bound, and finite float32 values. */
function checkSparse(target, vector, indexBoundExclusive) {
	if (vector.indices.length !== vector.values.length) return refusal(target, null, `${vector.indices.length} indices and ${vector.values.length} values; the two lists pair up.`);
	const seen = /* @__PURE__ */ new Set();
	for (let position = 0; position < vector.indices.length; position++) {
		const index = vector.indices[position];
		if (!Number.isInteger(index) || index < 0 || index >= indexBoundExclusive) return refusal(target, position, `index ${index} is not an integer from 0 to below ${indexBoundExclusive}.`);
		if (seen.has(index)) return refusal(target, position, `index ${index} is given twice.`);
		seen.add(index);
		const value = vector.values[position];
		if (!isFiniteFloat32(value)) return refusal(target, position, `the value at index ${index} is ${value}, not a finite float32.`);
	}
	return null;
}

// src/vector/types.ts
/** Every member of `VectorDType` once, in this order, for exhaustive tables. */
const VECTOR_DTYPES = Object.freeze([
	"float32",
	"float64",
	"float16",
	"bfloat16",
	"int8",
	"uint8",
	"binary"
]);

export { DTYPE_RANGES, VECTOR_DTYPES, checkDenseElements, checkMultiVector, checkSparse, countLabel, isFiniteFloat32, nonFiniteScoreWarning, probeVector, scoreCell, scoreColumnType, sparseFromCell, sparseFromIndexMap, sparseFromIndicesValues, vectorNumbers };