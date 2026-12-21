import { type BaseCondition, type SequenceGraph, type SequenceSettings, type SequenceStatus, type SequenceStep, type Slot, type StepKind } from "../types.js";
/** The Start node is selectable but isn't a step — it edits sequence settings. */
export type Selection = string | "start" | null;
export interface EditorState<C extends BaseCondition = BaseCondition, X extends object = {}, T = unknown> {
    name: string;
    fromEmail: string | null;
    settings: SequenceSettings<X>;
    /** Auto-enrol rule; null = manual only. */
    trigger: T | null;
    graph: SequenceGraph<C>;
    status: SequenceStatus;
    selected: Selection;
    /** Previous graphs, newest last, capped at UNDO_LIMIT. */
    undoStack: SequenceGraph<C>[];
    /**
     * Bumps on every change that needs saving (not on selection). The autosave
     * effect keys off this instead of deep-comparing the graph.
     */
    revision: number;
}
export type EditorAction<C extends BaseCondition = BaseCondition, X extends object = {}, T = unknown> = {
    type: "select";
    id: Selection;
} | {
    type: "setName";
    name: string;
} | {
    type: "setFromEmail";
    fromEmail: string | null;
} | {
    type: "setSettings";
    settings: SequenceSettings<X>;
} | {
    type: "setTrigger";
    trigger: T | null;
} | {
    type: "setStatus";
    status: SequenceStatus;
}
/** `condition` is what a new Branch starts with — the app's default kind. */
 | {
    type: "insertStep";
    parentId: string | null;
    slot: Slot;
    kind: StepKind;
    id: string;
    condition: C;
} | {
    type: "updateStep";
    step: SequenceStep<C>;
} | {
    type: "removeStep";
    id: string;
    keep?: "yes" | "no";
} | {
    type: "undo";
};
export declare const UNDO_LIMIT = 20;
/** A brand-new step of each kind, in the shape the inspector expects to edit. */
export declare function defaultStep<C extends BaseCondition>(kind: StepKind, id: string, condition: C): SequenceStep<C>;
export declare function initialEditorState<C extends BaseCondition, X extends object = {}, T = unknown>(init: {
    name: string;
    fromEmail: string | null;
    settings: SequenceSettings<X>;
    trigger: T | null;
    graph: SequenceGraph<C>;
    status: SequenceStatus;
}): EditorState<C, X, T>;
export declare function editorReducer<C extends BaseCondition, X extends object, T>(state: EditorState<C, X, T>, action: EditorAction<C, X, T>): EditorState<C, X, T>;
