function defOf(registry, kind) {
    return kind ? registry[kind] : undefined;
}
export function evaluateCondition(registry, cond, signals, rng = Math.random) {
    const def = defOf(registry, cond?.kind);
    return def && cond ? !!def.evaluate(cond, signals, rng) : false;
}
export function describeCondition(registry, cond, hints) {
    const def = defOf(registry, cond?.kind);
    return def && cond ? def.describe(cond, hints) : "Condition";
}
export function validateCondition(registry, cond, report, ctx) {
    const def = defOf(registry, cond.kind);
    if (!def)
        return false;
    def.validate?.(cond, report, ctx);
    return true;
}
export function defaultCondition(registry, kind) {
    const def = defOf(registry, kind);
    if (!def)
        throw new Error(`Unknown condition kind: ${kind}`);
    return def.create();
}
/** Picker rows, in registry order. */
export function conditionKinds(registry) {
    return Object.entries(registry).map(([kind, d]) => ({ kind, label: d.label, hint: d.hint }));
}
export function isBehavioural(registry, cond) {
    return !!defOf(registry, cond?.kind)?.behavioural;
}
/** Epoch ms the anchor stands for. "last_email" falls back to enrollment before the first send. */
export function anchorTime(signals, since) {
    if (since === "last_email" && signals.lastEmail)
        return Date.parse(signals.lastEmail.sentAt);
    return Date.parse(signals.enteredAt);
}
export function describeSince(since) {
    return since === "last_email" ? "since last email" : "since enrolment";
}
/** Random A/B split: yes with probability pct/100. */
export const randomSplitCondition = {
    label: "Random split",
    hint: "A/B test two paths",
    create: () => ({ kind: "random_split", pct: 50 }),
    evaluate: (c, _s, rng) => rng() * 100 < c.pct,
    describe: (c) => `Random split ${c.pct}% / ${100 - c.pct}%`,
    validate: (c, r) => {
        if (!(c.pct >= 1 && c.pct <= 99))
            r.error("Split % must be between 1 and 99.");
    },
};
/** The last sequence email has an open-pixel hit. Unreliable under Apple MPP. */
export const openedLastEmailCondition = {
    label: "Opened last email",
    hint: "Unreliable — Apple Mail pre-loads images",
    behavioural: true,
    create: () => ({ kind: "opened_last_email" }),
    evaluate: (_c, s) => !!s.lastEmail?.openedAt,
    describe: () => "Opened last email?",
    validate: (_c, r) => r.warn("Open tracking is unreliable (Apple Mail pre-loads images)."),
};
/** Contact carries a tag (case-insensitive). Signals must expose `tags`. */
export const hasTagCondition = {
    label: "Has tag",
    hint: "Contact tag",
    create: () => ({ kind: "has_tag", tag: "" }),
    evaluate: (c, s) => {
        const want = c.tag.trim().toLowerCase();
        return !!want && s.tags.some((t) => t.trim().toLowerCase() === want);
    },
    describe: (c) => `Tagged "${c.tag}"?`,
    validate: (c, r) => {
        if (!c.tag?.trim())
            r.error("Tag can't be empty.");
    },
};
