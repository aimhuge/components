import { type AnyConditionRegistry } from "./conditions.js";
import type { MergeFieldSet } from "./merge-fields.js";
import type { BaseCondition, SequenceGraph, SequenceStep } from "./types.js";
export interface Issue {
    level: "error" | "warn";
    stepId?: string;
    message: string;
}
export interface ValidateOptions<Ctx = unknown> {
    conditions: AnyConditionRegistry;
    /** Passed to each condition's `validate` — e.g. "can this org detect replies". */
    ctx?: Ctx;
    /** Template steps are checked for unknown {{fields}} when given. */
    mergeFields?: Pick<MergeFieldSet, "findMergeFields">;
}
/** Structural checks only — no registry needed. */
export declare function structuralIssues<C extends BaseCondition>(graph: SequenceGraph<C>): Issue[];
export declare function validateGraph<C extends BaseCondition, Ctx = unknown>(graph: SequenceGraph<C>, opts: ValidateOptions<Ctx>): Issue[];
/** Cheap structural guard the runner can call before trusting a cursor. */
export declare function isStructurallyValid<C extends BaseCondition>(graph: SequenceGraph<C>): boolean;
export declare function stepOf<C extends BaseCondition>(graph: SequenceGraph<C>, id: string | null): SequenceStep<C> | null;
