/**
 * The canvas editor's state machine, as a PURE reducer — so insert/remove/undo
 * can be tested without React, a canvas, or a network round trip.
 *
 * Two deliberate choices:
 *
 * - `insertStep` carries the new step's id. `newStepId()` is random, and a
 *   reducer that reaches for randomness can't be asserted on; the hook mints
 *   the id and hands it in.
 * - The undo stack only records STRUCTURAL edits (insert / remove). Typing a
 *   subject line fires `updateStep` on every keystroke, and an undo stack of
 *   twenty keystrokes is an undo stack that can't rescue the delete you didn't
 *   mean — which is the only thing anyone reaches for undo on a flow canvas.
 */
import { insertAfter, removeStep as removeFromGraph, replaceStep } from "../graph.js";
import { DEFAULT_WAIT, } from "../types.js";
export const UNDO_LIMIT = 20;
/** A brand-new step of each kind, in the shape the inspector expects to edit. */
export function defaultStep(kind, id, condition) {
    if (kind === "email")
        return { id, kind: "email", mode: "template", subject: "", body: "", next: null };
    if (kind === "wait")
        return { id, kind: "wait", ...DEFAULT_WAIT, next: null };
    if (kind === "task")
        return { id, kind: "task", title: "", note: "", next: null };
    return { id, kind: "branch", condition, yes: null, no: null };
}
// eslint-disable-next-line @typescript-eslint/no-empty-object-type
export function initialEditorState(init) {
    return { ...init, selected: null, undoStack: [], revision: 0 };
}
function pushUndo(state) {
    return [...state.undoStack, state.graph].slice(-UNDO_LIMIT);
}
export function editorReducer(state, action) {
    switch (action.type) {
        case "select":
            return state.selected === action.id ? state : { ...state, selected: action.id };
        case "setName":
            return { ...state, name: action.name, revision: state.revision + 1 };
        case "setFromEmail":
            return { ...state, fromEmail: action.fromEmail, revision: state.revision + 1 };
        case "setSettings":
            return { ...state, settings: action.settings, revision: state.revision + 1 };
        case "setTrigger":
            return { ...state, trigger: action.trigger, revision: state.revision + 1 };
        // Status is owned by setSequenceStatus on the server; this only mirrors the
        // result so the header re-renders without a full page reload.
        case "setStatus":
            return { ...state, status: action.status };
        case "insertStep": {
            const step = defaultStep(action.kind, action.id, action.condition);
            const graph = insertAfter(state.graph, action.parentId, action.slot, step);
            // Select what you just made — the inspector is where you finish it.
            return {
                ...state,
                graph,
                undoStack: pushUndo(state),
                selected: action.id,
                revision: state.revision + 1,
            };
        }
        case "updateStep": {
            const graph = replaceStep(state.graph, action.step);
            if (graph === state.graph)
                return state;
            return { ...state, graph, revision: state.revision + 1 };
        }
        case "removeStep": {
            if (!state.graph.nodes[action.id])
                return state;
            const graph = removeFromGraph(state.graph, action.id, action.keep ? { keep: action.keep } : {});
            return {
                ...state,
                graph,
                undoStack: pushUndo(state),
                selected: state.selected === action.id ? null : state.selected,
                revision: state.revision + 1,
            };
        }
        case "undo": {
            const prev = state.undoStack[state.undoStack.length - 1];
            if (!prev)
                return state;
            return {
                ...state,
                graph: prev,
                undoStack: state.undoStack.slice(0, -1),
                // The selected step may not exist in the restored graph.
                selected: state.selected && state.selected !== "start" && !prev.nodes[state.selected] ? null : state.selected,
                revision: state.revision + 1,
            };
        }
        default:
            return state;
    }
}
