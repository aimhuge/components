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
import { type LayoutOptions } from "../../layout.js";
import type { SequenceNodeStats } from "../../node-stats.js";
import type { Issue } from "../../validate.js";
import type { BaseCondition, SendWindow, SequenceGraph, SequenceStep, Slot } from "../../types.js";
export type IssueLevel = "error" | "warn" | null;
/** Start/email/branch got +14–16px over their base heights to fit the stat
 *  line #2 (node-stats.ts) adds when the sequence isn't a draft — the line is
 *  absent in draft mode, so those nodes carry a little quiet headroom then. */
export declare const NODE_SIZE: Record<string, {
    w: number;
    h: number;
}>;
/** Column pitch clears the widest node (264) with room for the No-path to
 *  breathe; row pitch clears the tallest (108) by the same margin. */
export declare const CANVAS_LAYOUT: LayoutOptions;
export declare const START_NODE_ID = "start";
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
    emailStats?: {
        sent: number;
        failed: number;
    };
    /** Branch steps only; undefined when stats are unavailable (draft) or this
     *  branch has never been reached. */
    branchStats?: {
        yes: number;
        no: number;
    };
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
export type SeqNode = Node<StartNodeData, "start"> | Node<StepNodeData, "email"> | Node<StepNodeData, "wait"> | Node<StepNodeData, "task"> | Node<StepNodeData, "branch"> | Node<GhostNodeData, "ghost">;
export type SeqEdge = Edge<InsertEdgeData, "insert">;
export declare function ghostId(parentId: string | null, slot: Slot): string;
/** Worst level reported against each step — an error outranks a warning. */
export declare function levelsByStep(issues: Issue[]): Record<string, IssueLevel>;
export declare function buildFlow(args: {
    graph: SequenceGraph<BaseCondition>;
    sendWindow: SendWindow;
    trigger: unknown;
    fromEmail: string | null;
    issues: Issue[];
    selected: string | "start" | null;
    /** Null for a draft sequence — every node gets no stat fields at all. */
    stats: SequenceNodeStats | null;
}): {
    nodes: SeqNode[];
    edges: SeqEdge[];
};
