import type { BaseCondition, SequenceGraph, Slot } from "./types.js";
export interface LayoutOptions {
    /** Horizontal pitch of one column (node width + gap). */
    colW: number;
    /** Vertical pitch of one row. */
    rowH: number;
}
export declare const DEFAULT_LAYOUT: LayoutOptions;
export interface GhostSlot {
    /** null = the root slot (the Start node's child). */
    parentId: string | null;
    slot: Slot;
    x: number;
    y: number;
}
export interface GraphLayout {
    /** Center of each real node, keyed by id. */
    positions: Record<string, {
        x: number;
        y: number;
    }>;
    /** Center of the synthetic Start node. */
    start: {
        x: number;
        y: number;
    };
    ghosts: GhostSlot[];
    /** Overall extent, for fitView fallbacks. */
    width: number;
    height: number;
}
export declare function layoutGraph<C extends BaseCondition>(graph: SequenceGraph<C>, opts?: LayoutOptions): GraphLayout;
