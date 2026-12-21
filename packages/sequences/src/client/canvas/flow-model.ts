/**
 * Graph → React Flow. `layoutGraph` hands back node CENTRES; React Flow wants
 * top-left corners, so every size the canvas draws has to be declared here —
 * this file is the single place where "how big is a Wait pill" is known, and
 * the layout pitch is tuned against it.
 *
 * Empty slots become "ghost" nodes rather than nothing: a flow you can't see
 * the ends of is a flow you can't extend, and a dashed "+" at every open slot
 * is the whole affordance for building one.
 */
import type { Edge, Node } from "@xyflow/react";
import { childAt, slotsOf, stepLabel } from "../../graph.js";
import { layoutGraph, type LayoutOptions } from "../../layout.js";
import type { SequenceNodeStats } from "../../node-stats.js";
import type { Issue } from "../../validate.js";
import type { BaseCondition, SendWindow, SequenceGraph, SequenceStep, Slot } from "../../types.js";

export type IssueLevel = "error" | "warn" | null;

/** Start/email/branch got +14–16px over their base heights to fit the stat
 *  line #2 (node-stats.ts) adds when the sequence isn't a draft — the line is
 *  absent in draft mode, so those nodes carry a little quiet headroom then. */
export const NODE_SIZE: Record<string, { w: number; h: number }> = {
  start: { w: 264, h: 92 },
  email: { w: 264, h: 108 },
  wait: { w: 176, h: 36 },
  /** Shorter than an email: a meta line, the title, and one line of note — no
   *  body preview and no stat line (a task neither sends nor branches). */
  task: { w: 264, h: 76 },
  branch: { w: 264, h: 100 },
  ghost: { w: 36, h: 36 },
};

/** Column pitch clears the widest node (264) with room for the No-path to
 *  breathe; row pitch clears the tallest (108) by the same margin. */
export const CANVAS_LAYOUT: LayoutOptions = { colW: 320, rowH: 148 };

export const START_NODE_ID = "start";

export interface StartNodeData extends Record<string, unknown> {
  fromEmail: string | null;
  sendWindow: SendWindow;
  trigger: unknown;
  /** Undefined for a draft sequence — see node-stats.ts. */
  enrolled?: number;
  active?: number;
  completed?: number;
}

export interface StepNodeData extends Record<string, unknown> {
  step: SequenceStep<BaseCondition>;
  /** "Email 2" / "Wait 3d" / "Branch" — numbered in walk order. */
  label: string;
  level: IssueLevel;
  /** Email steps only; undefined when stats are unavailable (draft) or this
   *  step has never sent. */
  emailStats?: { sent: number; failed: number };
  /** Branch steps only; undefined when stats are unavailable (draft) or this
   *  branch has never been reached. */
  branchStats?: { yes: number; no: number };
}

export interface GhostNodeData extends Record<string, unknown> {
  parentId: string | null;
  slot: Slot;
}

export interface InsertEdgeData extends Record<string, unknown> {
  parentId: string | null;
  slot: Slot;
  /** No "+" on a wire that already ends in a ghost — the ghost IS the "+". */
  toGhost: boolean;
  /** The No path is dashed so the happy path reads as one line down the page. */
  muted: boolean;
}

export type SeqNode =
  | Node<StartNodeData, "start">
  | Node<StepNodeData, "email">
  | Node<StepNodeData, "wait">
  | Node<StepNodeData, "task">
  | Node<StepNodeData, "branch">
  | Node<GhostNodeData, "ghost">;

export type SeqEdge = Edge<InsertEdgeData, "insert">;

export function ghostId(parentId: string | null, slot: Slot): string {
  return `ghost:${parentId ?? "root"}:${slot}`;
}

function topLeft(centre: { x: number; y: number }, kind: string) {
  const { w, h } = NODE_SIZE[kind]!;
  return { x: centre.x - w / 2, y: centre.y - h / 2 };
}

/** Pin the rendered size to the size the layout assumed — otherwise React Flow
 *  measures the DOM and the centres drift as content wraps. */
function sizeStyle(kind: string) {
  const { w, h } = NODE_SIZE[kind]!;
  return { width: w, height: h };
}

/** Worst level reported against each step — an error outranks a warning. */
export function levelsByStep(issues: Issue[]): Record<string, IssueLevel> {
  const out: Record<string, IssueLevel> = {};
  for (const issue of issues) {
    if (!issue.stepId) continue;
    if (issue.level === "error" || !out[issue.stepId]) out[issue.stepId] = issue.level;
  }
  return out;
}

export function buildFlow(args: {
  graph: SequenceGraph<BaseCondition>;
  sendWindow: SendWindow;
  trigger: unknown;
  fromEmail: string | null;
  issues: Issue[];
  selected: string | "start" | null;
  /** Null for a draft sequence — every node gets no stat fields at all. */
  stats: SequenceNodeStats | null;
}): { nodes: SeqNode[]; edges: SeqEdge[] } {
  const { graph, stats } = args;
  const layout = layoutGraph(graph, CANVAS_LAYOUT);
  const levels = levelsByStep(args.issues);

  const nodes: SeqNode[] = [
    {
      id: START_NODE_ID,
      type: "start",
      position: topLeft(layout.start, "start"),
      style: sizeStyle("start"),
      selected: args.selected === START_NODE_ID,
      data: {
        fromEmail: args.fromEmail,
        sendWindow: args.sendWindow,
        trigger: args.trigger,
        enrolled: stats?.enrolled,
        active: stats?.active,
        completed: stats?.completed,
      },
    },
  ];

  for (const [id, centre] of Object.entries(layout.positions)) {
    const step = graph.nodes[id];
    if (!step) continue;
    nodes.push({
      id,
      type: step.kind,
      position: topLeft(centre, step.kind),
      style: sizeStyle(step.kind),
      selected: args.selected === id,
      data: {
        step,
        label: stepLabel(graph, id),
        level: levels[id] ?? null,
        emailStats: step.kind === "email" ? stats?.perEmailStep[id] : undefined,
        branchStats: step.kind === "branch" ? stats?.perBranchStep[id] : undefined,
      },
    } as SeqNode);
  }

  for (const ghost of layout.ghosts) {
    nodes.push({
      id: ghostId(ghost.parentId, ghost.slot),
      type: "ghost",
      position: topLeft({ x: ghost.x, y: ghost.y }, "ghost"),
      style: sizeStyle("ghost"),
      selectable: false,
      data: { parentId: ghost.parentId, slot: ghost.slot },
    });
  }

  const edges: SeqEdge[] = [];
  const wire = (source: string, parentId: string | null, slot: Slot, child: string | null) => {
    const target = child ?? ghostId(parentId, slot);
    edges.push({
      id: `e:${source}:${slot}`,
      source,
      target,
      type: "insert",
      sourceHandle: slot === "next" ? undefined : slot,
      data: { parentId, slot, toGhost: !child, muted: slot === "no" },
    });
  };

  wire(START_NODE_ID, null, "next", graph.root);
  for (const [id, step] of Object.entries(graph.nodes)) {
    if (!layout.positions[id]) continue; // orphan — the validator already said so
    for (const slot of slotsOf(step)) wire(id, id, slot, childAt(step, slot));
  }

  return { nodes, edges };
}
