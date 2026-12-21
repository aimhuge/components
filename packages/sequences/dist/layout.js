/**
 * Auto-layout for the canvas: a top→bottom tree where every subtree gets a
 * column span equal to the sum of its children's spans (a branch's yes-side
 * sits left of its no-side), and each node is centered over its span. Empty
 * slots — a missing `next`, an empty `yes`/`no` — get a "ghost" position where
 * the editor draws a "+" target. Pure and synchronous, so the canvas can
 * re-layout on every keystroke without a layout library.
 *
 * Coordinates are the CENTER of each node in px; the canvas converts to
 * React Flow's top-left positions using its own node sizes.
 */
import { childAt, slotsOf } from "./graph.js";
export const DEFAULT_LAYOUT = { colW: 300, rowH: 132 };
export function layoutGraph(graph, opts = DEFAULT_LAYOUT) {
    const positions = {};
    const ghosts = [];
    const seen = new Set();
    let maxDepth = 1;
    // Column span of a subtree (1 for a leaf or an empty slot).
    const span = (id) => {
        if (!id)
            return 1;
        const step = graph.nodes[id];
        if (!step || seen.has(id))
            return 1;
        seen.add(id);
        const total = slotsOf(step).reduce((acc, slot) => acc + span(childAt(step, slot)), 0);
        seen.delete(id);
        return Math.max(1, total);
    };
    // Place a subtree whose span starts at column `col0`; returns nothing, fills
    // positions/ghosts. `depth` is the row.
    const placed = new Set();
    const place = (id, parentId, slot, col0, depth) => {
        maxDepth = Math.max(maxDepth, depth);
        const step = id ? graph.nodes[id] : undefined;
        if (!id || !step || placed.has(id)) {
            ghosts.push({ parentId, slot, x: (col0 + 0.5) * opts.colW, y: depth * opts.rowH });
            return;
        }
        placed.add(id);
        const total = span(id);
        positions[id] = { x: (col0 + total / 2) * opts.colW, y: depth * opts.rowH };
        let c = col0;
        for (const s of slotsOf(step)) {
            const child = childAt(step, s);
            const w = span(child);
            place(child, id, s, c, depth + 1);
            c += w;
        }
    };
    const rootSpan = span(graph.root);
    const start = { x: (rootSpan / 2) * opts.colW, y: 0 };
    place(graph.root, null, "next", 0, 1);
    return {
        positions,
        start,
        ghosts,
        width: rootSpan * opts.colW,
        height: (maxDepth + 1) * opts.rowH,
    };
}
