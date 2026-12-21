import { type Issue } from "../validate.js";
import type { BaseCondition, SequenceGraph, SequenceSettings, SequenceStatus, SequenceStep, Slot, StepKind } from "../types.js";
import { type EditorState, type Selection } from "./editor-reducer.js";
export type SaveState = "saved" | "saving" | "dirty" | "error";
export interface SequenceDraft<C extends BaseCondition = BaseCondition, X extends object = {}, T = unknown> {
    name: string;
    fromEmail: string | null;
    settings: SequenceSettings<X>;
    trigger: T | null;
    graph: SequenceGraph<C>;
}
export interface SequenceEditorInit<C extends BaseCondition = BaseCondition, X extends object = {}, T = unknown> extends SequenceDraft<C, X, T> {
    status: SequenceStatus;
    /** Persist the draft (a server action). Resolve `{ error }` to show it in the header. */
    save: (draft: SequenceDraft<C, X, T>) => Promise<{
        error?: string | null;
    }>;
}
export interface SequenceEditor<C extends BaseCondition = BaseCondition, X extends object = {}, T = unknown> extends EditorState<C, X, T> {
    issues: Issue[];
    saveState: SaveState;
    saveError: string | null;
    canUndo: boolean;
    select: (id: Selection) => void;
    setName: (name: string) => void;
    setFromEmail: (email: string | null) => void;
    setSettings: (settings: SequenceSettings<X>) => void;
    setTrigger: (trigger: T | null) => void;
    setStatus: (status: SequenceStatus) => void;
    insertStep: (parentId: string | null, slot: Slot, kind: StepKind) => void;
    updateStep: (step: SequenceStep<C>) => void;
    removeStep: (id: string, keep?: "yes" | "no") => void;
    undo: () => void;
    /** Write pending edits NOW. Activation and preview both read the stored row,
     *  so they must not race the debounce. */
    flush: () => Promise<void>;
}
/** Must render inside <SequenceEditorProvider>. */
export declare function useSequenceEditor<C extends BaseCondition, X extends object = {}, T = unknown>(init: SequenceEditorInit<C, X, T>): SequenceEditor<C, X, T>;
