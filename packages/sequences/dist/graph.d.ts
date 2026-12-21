/**
 * Pure tree operations on a SequenceGraph — shared by the canvas editor
 * (insert / remove / replace) and the validator (walk / parent lookup).
 * Every function returns a NEW graph; nothing here mutates its input.
 */
import type { BaseCondition, SequenceGraph, SequenceStep, Slot, StepKind } from "./types.js";
type G<C extends BaseCondition> = SequenceGraph<C>;
type S<C extends BaseCondition> = SequenceStep<C>;
/** The child slots a step exposes. */
export declare function slotsOf(step: {
    kind: string;
}): Slot[];
export declare function childAt<C extends BaseCondition>(step: S<C>, slot: Slot): string | null;
/** Depth-first pre-order walk from the root. Cycles are cut (a node is
 *  visited once), so this is safe on an invalid graph. */
export declare function walkOrder<C extends BaseCondition>(graph: G<C>): string[];
/** Who points at `id` — the parent step and the slot. Null for the root. */
export declare function parentOf<C extends BaseCondition>(graph: G<C>, id: string): {
    id: string;
    slot: Slot;
} | null;
/** Short, URL-safe, collision-resistant enough for one graph. The two-letter
 *  prefix is just the kind's own first two characters — em / wa / ta / br. */
export declare function newStepId(kind: StepKind): string;
/**
 * Insert `step` under `parentId`'s `slot` (or at the root when parentId is
 * null). Whatever hung off that slot becomes the new step's subtree — in
 * `next` for email/wait, in `yes` for a branch (its `no` side starts empty).
 */
export declare function insertAfter<C extends BaseCondition>(graph: G<C>, parentId: string | null, slot: Slot, step: S<C>): G<C>;
/** Every node reachable from `id` (inclusive). */
export declare function subtreeIds<C extends BaseCondition>(graph: G<C>, id: string | null): string[];
/**
 * Remove a step. Email/wait splice their child into the parent's slot.
 * A branch keeps ONE side (`keep`) spliced in, or drops both subtrees when
 * `keep` is omitted.
 */
export declare function removeStep<C extends BaseCondition>(graph: G<C>, id: string, opts?: {
    keep?: "yes" | "no";
}): G<C>;
/** Replace a step's own fields, keeping its id and children. */
export declare function replaceStep<C extends BaseCondition>(graph: G<C>, step: S<C>): G<C>;
/**
 * Does any REACHABLE branch use one of these condition kinds? Lets a runner
 * buy an expensive signal only for ticks that need it. Walk order, not
 * Object.values: a disconnected branch can never be reached, so it must not
 * buy the query either.
 */
export declare function graphUsesCondition<C extends BaseCondition>(graph: G<C>, kinds: readonly string[]): boolean;
export declare function countByKind<C extends BaseCondition>(graph: G<C>): Record<StepKind, number>;
/** Sum of a consecutive run of wait steps starting at `id`, and the first
 *  non-wait node after them (or null if the run ends the path). */
export declare function consumeWaits<C extends BaseCondition>(graph: G<C>, id: string | null): {
    ms: number;
    next: string | null;
};
export declare function waitMs(step: {
    days: number;
    hours: number;
}): number;
/** Human label for a node — used by the timeline, enrolled table and canvas. */
export declare function stepLabel<C extends BaseCondition>(graph: G<C>, id: string | null): string;
export {};
