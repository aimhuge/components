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
import type { BaseCondition, SequenceGraph, Slot } from "./types.js";

export interface LayoutOptions {
  /** Horizontal pitch of one column (node width + gap). */
  colW: number;
  /** Vertical pitch of one row. */
  rowH: number;
}

export const DEFAULT_LAYOUT: LayoutOptions = { colW: 300, rowH: 132 };

export interface GhostSlot {
  /** null = the root slot (the Start node's child). */
  parentId: string | null;
  slot: Slot;
  x: number;
  y: number;
}

export interface GraphLayout {
  /** Center of each real node, keyed by id. */
  positions: Record<string, { x: number; y: number }>;
  /** Center of the synthetic Start node. */
  start: { x: number; y: number };
  ghosts: GhostSlot[];
  /** Overall extent, for fitView fallbacks. */
  width: number;
  height: number;
}

export function layoutGraph<C extends BaseCondition>(graph: SequenceGraph<C>, opts: LayoutOptions = DEFAULT_LAYOUT): GraphLayout {
  const positions: Record<string, { x: number; y: number }> = {};
  const ghosts: GhostSlot[] = [];
  const seen = new Set<string>();
  let maxDepth = 1;

  // Column span of a subtree (1 for a leaf or an empty slot).
  const span = (id: string | null): number => {
    if (!id) return 1;
    const step = graph.nodes[id];
    if (!step || seen.has(id)) return 1;
    seen.add(id);
    const total = slotsOf(step).reduce((acc, slot) => acc + span(childAt(step, slot)), 0);
    seen.delete(id);
    return Math.max(1, total);
  };

  // Place a subtree whose span starts at column `col0`; returns nothing, fills
  // positions/ghosts. `depth` is the row.
  const placed = new Set<string>();
  const place = (id: string | null, parentId: string | null, slot: Slot, col0: number, depth: number) => {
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
