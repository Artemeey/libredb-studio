// src/plan/format.ts
/**
* How a plan's amounts read: the plan view's figures and the sentences a plan's findings say, written once so the two
* cannot word the same amount differently.
*/
/** A count or a cost, shortened past a thousand (`1.5K`) and a million (`2.0M`), whole below. */
function formatPlanNumber(num) {
	if (num >= 1e6) return `${(num / 1e6).toFixed(1)}M`;
	if (num >= 1e3) return `${(num / 1e3).toFixed(1)}K`;
	return num.toFixed(0);
}
/** A time in milliseconds, as seconds from one second, milliseconds from one millisecond, microseconds below. */
function formatPlanTime(ms) {
	if (ms >= 1e3) return `${(ms / 1e3).toFixed(2)}s`;
	if (ms >= 1) return `${ms.toFixed(2)}ms`;
	return `${(ms * 1e3).toFixed(0)}μs`;
}

// src/plan/text-plan.ts
/**
* What every engine that answers EXPLAIN as text has in common: indentation is the nesting, and the tree glyphs drawn
* in front of a line are decoration on top of it.
*
* A reader of a text plan, whether its engine answers one row per plan line or the whole plan in a single cell, cuts
* each line's indent with `PLAN_INDENT`, builds the tree with `buildPlanTree` and answers one root with
* `withPlanRoot`. None of them needs to know which engine it is talking to: each reads the shape of what came back,
* which is what keeps one reader per format from becoming one branch per engine.
*/
/**
* The leading run that means "deeper", not "content": whitespace and the box glyphs these engines draw their trees
* with. Engines draw a branch two glyphs wide (`└─`, `├─`, `│`) or three (`└──`, `├──`, `│`), which is why the class
* covers both widths: its length is the indent, and what follows it is the label, so `└──•scan` reads as `•scan` at
* indent 4.
*/
const PLAN_INDENT = /^[\s│├└─]*/u;
/** Whether `value` is a plain record: an object, not null and not a list. */
function isPlanRecord(value) {
	return typeof value === "object" && value !== null && !Array.isArray(value);
}
/** Absent and null cells render as nothing rather than as the words "null"/"undefined". */
function planCellText(value) {
	return value === null || value === void 0 ? "" : String(value);
}
/**
* Indentation is the only nesting these engines publish, so a stack turns it into a tree: a line is a child of the
* nearest line above it that is less indented.
*/
function buildPlanTree(lines) {
	const roots = [];
	const stack = [];
	for (const line of lines) {
		while (stack.length > 0 && stack[stack.length - 1].indent >= line.indent) stack.pop();
		const parent = stack[stack.length - 1];
		if (parent === void 0) roots.push(line.node);
		else parent.node.children.push(line.node);
		stack.push(line);
	}
	return roots;
}
/**
* One tree to render.
*
* Several engines print more than one fragment at indent 0 and none of them is the parent of the others: plan
* fragments side by side, a line above the plan that says where it runs, sections below it that name its source and
* its target. A synthetic root is the only honest way to show all of them.
*/
function withPlanRoot(roots) {
	return roots.length === 1 ? roots[0] : {
		label: "EXPLAIN",
		children: [...roots]
	};
}

export { PLAN_INDENT, buildPlanTree, formatPlanNumber, formatPlanTime, isPlanRecord, planCellText, withPlanRoot };