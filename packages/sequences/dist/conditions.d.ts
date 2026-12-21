/**
 * Branch conditions are the app's vocabulary — "viewed the deck", "practised
 * this week" — so the package never names one. An app hands the engine a
 * REGISTRY: one `ConditionDef` per kind, saying how to evaluate it against the
 * app's signals, how to describe it, how to validate it, and its default.
 *
 * Time windows are expressed by the flow itself (Wait N → Branch), so a
 * condition only ever needs an anchor — enrollment time or the last sequence
 * email — not a duration. `anchorTime` is that rule, shared.
 */
import type { BaseCondition, BaseSignals, SinceAnchor } from "./types.js";
export interface ConditionReport {
    error(message: string): void;
    warn(message: string): void;
}
export interface ConditionDef<C extends BaseCondition, Sig, Ctx = unknown, H = unknown> {
    label: string;
    hint: string;
    /** A fresh condition of this kind, for the picker. May start invalid on purpose. */
    create(): C;
    /** Yes/no as of now. Must never throw on a half-authored condition — answer No. */
    evaluate(cond: C, signals: Sig, rng: () => number): boolean;
    /** Short human question for the canvas and timeline: "Viewed the deck since last email?" */
    describe(cond: C, hints?: H): string;
    /** Errors block activation; warnings show in the editor. */
    validate?(cond: C, report: ConditionReport, ctx: Ctx): void;
    /**
     * Reads behaviour that happens AFTER an email (views, replies, opens). The
     * validator warns when such a branch sits right after an Email with no Wait —
     * it would evaluate a second after the send.
     */
    behavioural?: boolean;
}
/** One def per kind of the app's condition union, in picker order. */
export type ConditionRegistry<C extends BaseCondition, Sig, Ctx = unknown, H = unknown> = {
    [K in C["kind"]]: ConditionDef<Extract<C, {
        kind: K;
    }>, Sig, Ctx, H>;
};
/**
 * Any registry, for the helpers below. Typed loosely on purpose: the app's
 * registry is checked against its own union where it is DECLARED
 * (`ConditionRegistry<Condition, Signals>`); here we only dispatch on `kind`.
 */
export type AnyConditionRegistry = Record<string, ConditionDef<any, any, any, any>>;
export declare function evaluateCondition<Sig, Cond extends BaseCondition = BaseCondition>(registry: AnyConditionRegistry, cond: Cond | null | undefined, signals: Sig, rng?: () => number): boolean;
export declare function describeCondition<Cond extends BaseCondition>(registry: AnyConditionRegistry, cond: Cond | null | undefined, hints?: unknown): string;
export declare function validateCondition(registry: AnyConditionRegistry, cond: BaseCondition, report: ConditionReport, ctx: unknown): boolean;
export declare function defaultCondition<C extends BaseCondition>(registry: AnyConditionRegistry, kind: C["kind"]): C;
/** Picker rows, in registry order. */
export declare function conditionKinds(registry: AnyConditionRegistry): {
    kind: string;
    label: string;
    hint: string;
}[];
export declare function isBehavioural(registry: AnyConditionRegistry, cond: BaseCondition | null | undefined): boolean;
/** Epoch ms the anchor stands for. "last_email" falls back to enrollment before the first send. */
export declare function anchorTime(signals: Pick<BaseSignals, "enteredAt" | "lastEmail">, since: SinceAnchor): number;
export declare function describeSince(since: SinceAnchor): string;
export type RandomSplitCondition = {
    kind: "random_split";
    pct: number;
};
/** Random A/B split: yes with probability pct/100. */
export declare const randomSplitCondition: ConditionDef<RandomSplitCondition, unknown>;
export type OpenedLastEmailCondition = {
    kind: "opened_last_email";
};
/** The last sequence email has an open-pixel hit. Unreliable under Apple MPP. */
export declare const openedLastEmailCondition: ConditionDef<OpenedLastEmailCondition, BaseSignals>;
export type HasTagCondition = {
    kind: "has_tag";
    tag: string;
};
/** Contact carries a tag (case-insensitive). Signals must expose `tags`. */
export declare const hasTagCondition: ConditionDef<HasTagCondition, {
    tags: string[];
}>;
