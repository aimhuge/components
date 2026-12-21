/** The child slots a step exposes. */
export function slotsOf(step) {
    return step.kind === "branch" ? ["yes", "no"] : ["next"];
}
export function childAt(step, slot) {
    if (step.kind === "branch")
        return slot === "yes" ? step.yes : slot === "no" ? step.no : null;
    return slot === "next" ? step.next : null;
}
function withChild(step, slot, id) {
    if (step.kind === "branch") {
        if (slot === "yes")
            return { ...step, yes: id };
        if (slot === "no")
            return { ...step, no: id };
        return step;
    }
    return slot === "next" ? { ...step, next: id } : step;
}
/** Depth-first pre-order walk from the root. Cycles are cut (a node is
 *  visited once), so this is safe on an invalid graph. */
export function walkOrder(graph) {
    const out = [];
    const seen = new Set();
    const visit = (id) => {
        if (!id || seen.has(id))
            return;
        const step = graph.nodes[id];
        if (!step)
            return;
        seen.add(id);
        out.push(id);
        for (const slot of slotsOf(step))
            visit(childAt(step, slot));
    };
    visit(graph.root);
    return out;
}
/** Who points at `id` — the parent step and the slot. Null for the root. */
export function parentOf(graph, id) {
    for (const [pid, step] of Object.entries(graph.nodes)) {
        for (const slot of slotsOf(step)) {
            if (childAt(step, slot) === id)
                return { id: pid, slot };
        }
    }
    return null;
}
/** Short, URL-safe, collision-resistant enough for one graph. The two-letter
 *  prefix is just the kind's own first two characters — em / wa / ta / br. */
export function newStepId(kind) {
    const rand = Math.random().toString(36).slice(2, 8);
    return `${kind.slice(0, 2)}_${rand}`;
}
/**
 * Insert `step` under `parentId`'s `slot` (or at the root when parentId is
 * null). Whatever hung off that slot becomes the new step's subtree — in
 * `next` for email/wait, in `yes` for a branch (its `no` side starts empty).
 */
export function insertAfter(graph, parentId, slot, step) {
    const parent = parentId ? graph.nodes[parentId] : undefined;
    if (parentId && !parent)
        return graph;
    const displaced = parent ? childAt(parent, slot) : graph.root;
    const inserted = step.kind === "branch"
        ? { ...step, yes: displaced, no: step.no ?? null }
        : { ...step, next: displaced };
    const nodes = { ...graph.nodes, [step.id]: inserted };
    if (!parentId || !parent)
        return { root: step.id, nodes };
    nodes[parentId] = withChild(parent, slot, step.id);
    return { root: graph.root, nodes };
}
/** Every node reachable from `id` (inclusive). */
export function subtreeIds(graph, id) {
    return walkOrder({ root: id, nodes: graph.nodes });
}
/**
 * Remove a step. Email/wait splice their child into the parent's slot.
 * A branch keeps ONE side (`keep`) spliced in, or drops both subtrees when
 * `keep` is omitted.
 */
export function removeStep(graph, id, opts = {}) {
    const step = graph.nodes[id];
    if (!step)
        return graph;
    const parent = parentOf(graph, id);
    let survivor;
    let dropped;
    if (step.kind === "branch") {
        const keepId = opts.keep ? step[opts.keep] : null;
        const dropId = opts.keep === "yes" ? step.no : opts.keep === "no" ? step.yes : null;
        survivor = keepId;
        dropped = opts.keep
            ? subtreeIds(graph, dropId)
            : [...subtreeIds(graph, step.yes), ...subtreeIds(graph, step.no)];
    }
    else {
        survivor = step.next;
        dropped = [];
    }
    const nodes = { ...graph.nodes };
    delete nodes[id];
    for (const d of dropped)
        delete nodes[d];
    const parentStep = parent ? nodes[parent.id] : undefined;
    if (parent && parentStep) {
        nodes[parent.id] = withChild(parentStep, parent.slot, survivor);
        return { root: graph.root, nodes };
    }
    return { root: graph.root === id ? survivor : graph.root, nodes };
}
/** Replace a step's own fields, keeping its id and children. */
export function replaceStep(graph, step) {
    const prev = graph.nodes[step.id];
    if (!prev)
        return graph;
    let merged;
    if (step.kind === "branch" && prev.kind === "branch") {
        merged = { ...step, yes: prev.yes, no: prev.no };
    }
    else if (step.kind !== "branch" && prev.kind !== "branch") {
        merged = { ...step, next: prev.next };
    }
    else {
        // Kind changed across the branch boundary — the caller must remove and
        // re-insert instead; refuse to guess which subtree survives.
        return graph;
    }
    return { root: graph.root, nodes: { ...graph.nodes, [step.id]: merged } };
}
/**
 * Does any REACHABLE branch use one of these condition kinds? Lets a runner
 * buy an expensive signal only for ticks that need it. Walk order, not
 * Object.values: a disconnected branch can never be reached, so it must not
 * buy the query either.
 */
export function graphUsesCondition(graph, kinds) {
    return walkOrder(graph).some((id) => {
        const step = graph.nodes[id];
        return step?.kind === "branch" && kinds.includes(step.condition?.kind);
    });
}
export function countByKind(graph) {
    const counts = { email: 0, wait: 0, task: 0, branch: 0 };
    for (const id of walkOrder(graph))
        counts[graph.nodes[id].kind]++;
    return counts;
}
/** Sum of a consecutive run of wait steps starting at `id`, and the first
 *  non-wait node after them (or null if the run ends the path). */
export function consumeWaits(graph, id) {
    let ms = 0;
    let cur = id;
    const seen = new Set();
    while (cur) {
        const step = graph.nodes[cur];
        if (!step || step.kind !== "wait" || seen.has(cur))
            break;
        seen.add(cur);
        ms += waitMs(step);
        cur = step.next;
    }
    return { ms, next: cur };
}
export function waitMs(step) {
    return (step.days * 24 + step.hours) * 60 * 60 * 1000;
}
/** How much of a task's title survives into its label. Long enough to be a
 *  sentence, short enough for a rail row and a canvas pill. */
const TASK_LABEL_CHARS = 32;
function clip(s, max) {
    return s.length <= max ? s : `${s.slice(0, max - 1).trimEnd()}…`;
}
/** Human label for a node — used by the timeline, enrolled table and canvas. */
export function stepLabel(graph, id) {
    if (!id)
        return "End";
    const step = graph.nodes[id];
    if (!step)
        return "Missing step";
    if (step.kind === "wait") {
        const parts = [];
        if (step.days)
            parts.push(`${step.days}d`);
        if (step.hours)
            parts.push(`${step.hours}h`);
        return `Wait ${parts.join(" ") || "0h"}`;
    }
    if (step.kind === "branch")
        return "Branch";
    if (step.kind === "task") {
        // The title IS the label — "Task 2" would tell a reader nothing about what
        // they're being asked to do.
        const title = step.title?.trim();
        return title ? `Task: ${clip(title, TASK_LABEL_CHARS)}` : "Task";
    }
    // Number emails in walk order so "Email 2" is stable across the UI.
    let n = 0;
    for (const wid of walkOrder(graph)) {
        if (graph.nodes[wid]?.kind === "email")
            n++;
        if (wid === id)
            break;
    }
    return `Email ${n}`;
}
