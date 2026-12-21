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
  [K in C["kind"]]: ConditionDef<Extract<C, { kind: K }>, Sig, Ctx, H>;
};

/**
 * Any registry, for the helpers below. Typed loosely on purpose: the app's
 * registry is checked against its own union where it is DECLARED
 * (`ConditionRegistry<Condition, Signals>`); here we only dispatch on `kind`.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type AnyConditionRegistry = Record<string, ConditionDef<any, any, any, any>>;

function defOf(registry: AnyConditionRegistry, kind: string | undefined) {
  return kind ? registry[kind] : undefined;
}

export function evaluateCondition<Sig, Cond extends BaseCondition = BaseCondition>(
  registry: AnyConditionRegistry,
  cond: Cond | null | undefined,
  signals: Sig,
  rng: () => number = Math.random,
): boolean {
  const def = defOf(registry, cond?.kind);
  return def && cond ? !!def.evaluate(cond, signals, rng) : false;
}

export function describeCondition<Cond extends BaseCondition>(registry: AnyConditionRegistry, cond: Cond | null | undefined, hints?: unknown): string {
  const def = defOf(registry, cond?.kind);
  return def && cond ? def.describe(cond, hints) : "Condition";
}

export function validateCondition(
  registry: AnyConditionRegistry,
  cond: BaseCondition,
  report: ConditionReport,
  ctx: unknown,
): boolean {
  const def = defOf(registry, cond.kind);
  if (!def) return false;
  def.validate?.(cond, report, ctx);
  return true;
}

export function defaultCondition<C extends BaseCondition>(registry: AnyConditionRegistry, kind: C["kind"]): C {
  const def = defOf(registry, kind);
  if (!def) throw new Error(`Unknown condition kind: ${kind}`);
  return def.create() as C;
}

/** Picker rows, in registry order. */
export function conditionKinds(registry: AnyConditionRegistry): { kind: string; label: string; hint: string }[] {
  return Object.entries(registry).map(([kind, d]) => ({ kind, label: d.label, hint: d.hint }));
}

export function isBehavioural(registry: AnyConditionRegistry, cond: BaseCondition | null | undefined): boolean {
  return !!defOf(registry, cond?.kind)?.behavioural;
}

/** Epoch ms the anchor stands for. "last_email" falls back to enrollment before the first send. */
export function anchorTime(signals: Pick<BaseSignals, "enteredAt" | "lastEmail">, since: SinceAnchor): number {
  if (since === "last_email" && signals.lastEmail) return Date.parse(signals.lastEmail.sentAt);
  return Date.parse(signals.enteredAt);
}

export function describeSince(since: SinceAnchor): string {
  return since === "last_email" ? "since last email" : "since enrolment";
}

// ── Built-ins any app can drop into its registry ─────────────────────────

export type RandomSplitCondition = { kind: "random_split"; pct: number };

/** Random A/B split: yes with probability pct/100. */
export const randomSplitCondition: ConditionDef<RandomSplitCondition, unknown> = {
  label: "Random split",
  hint: "A/B test two paths",
  create: () => ({ kind: "random_split", pct: 50 }),
  evaluate: (c, _s, rng) => rng() * 100 < c.pct,
  describe: (c) => `Random split ${c.pct}% / ${100 - c.pct}%`,
  validate: (c, r) => {
    if (!(c.pct >= 1 && c.pct <= 99)) r.error("Split % must be between 1 and 99.");
  },
};

export type OpenedLastEmailCondition = { kind: "opened_last_email" };

/** The last sequence email has an open-pixel hit. Unreliable under Apple MPP. */
export const openedLastEmailCondition: ConditionDef<OpenedLastEmailCondition, BaseSignals> = {
  label: "Opened last email",
  hint: "Unreliable — Apple Mail pre-loads images",
  behavioural: true,
  create: () => ({ kind: "opened_last_email" }),
  evaluate: (_c, s) => !!s.lastEmail?.openedAt,
  describe: () => "Opened last email?",
  validate: (_c, r) => r.warn("Open tracking is unreliable (Apple Mail pre-loads images)."),
};

export type HasTagCondition = { kind: "has_tag"; tag: string };

/** Contact carries a tag (case-insensitive). Signals must expose `tags`. */
export const hasTagCondition: ConditionDef<HasTagCondition, { tags: string[] }> = {
  label: "Has tag",
  hint: "Contact tag",
  create: () => ({ kind: "has_tag", tag: "" }),
  evaluate: (c, s) => {
    const want = c.tag.trim().toLowerCase();
    return !!want && s.tags.some((t) => t.trim().toLowerCase() === want);
  },
  describe: (c) => `Tagged "${c.tag}"?`,
  validate: (c, r) => {
    if (!c.tag?.trim()) r.error("Tag can't be empty.");
  },
};
