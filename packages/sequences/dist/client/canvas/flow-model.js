import { childAt, slotsOf, stepLabel } from "../../graph.js";
import { layoutGraph } from "../../layout.js";
/** Start/email/branch got +14–16px over their base heights to fit the stat
 *  line #2 (node-stats.ts) adds when the sequence isn't a draft — the line is
 *  absent in draft mode, so those nodes carry a little quiet headroom then. */
export const NODE_SIZE = {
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
export const CANVAS_LAYOUT = { colW: 320, rowH: 148 };
export const START_NODE_ID = "start";
export function ghostId(parentId, slot) {
    return `ghost:${parentId ?? "root"}:${slot}`;
}
function topLeft(centre, kind) {
    const { w, h } = NODE_SIZE[kind];
    return { x: centre.x - w / 2, y: centre.y - h / 2 };
}
/** Pin the rendered size to the size the layout assumed — otherwise React Flow
 *  measures the DOM and the centres drift as content wraps. */
function sizeStyle(kind) {
    const { w, h } = NODE_SIZE[kind];
    return { width: w, height: h };
}
/** Worst level reported against each step — an error outranks a warning. */
export function levelsByStep(issues) {
    const out = {};
    for (const issue of issues) {
        if (!issue.stepId)
            continue;
        if (issue.level === "error" || !out[issue.stepId])
            out[issue.stepId] = issue.level;
    }
    return out;
}
export function buildFlow(args) {
    const { graph, stats } = args;
    const layout = layoutGraph(graph, CANVAS_LAYOUT);
    const levels = levelsByStep(args.issues);
    const nodes = [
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
        if (!step)
            continue;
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
        });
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
    const edges = [];
    const wire = (source, parentId, slot, child) => {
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
        if (!layout.positions[id])
            continue; // orphan — the validator already said so
        for (const slot of slotsOf(step))
            wire(id, id, slot, childAt(step, slot));
    }
    return { nodes, edges };
}
