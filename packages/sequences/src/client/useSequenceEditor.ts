"use client";

import { useCallback, useEffect, useMemo, useReducer, useRef, useState } from "react";
import { newStepId } from "../graph.js";
import { validateGraph, type Issue } from "../validate.js";
import type { BaseCondition, SequenceGraph, SequenceSettings, SequenceStatus, SequenceStep, Slot, StepKind } from "../types.js";
import { defaultCondition } from "../conditions.js";
import { defaultConditionKind, useEditorConfig } from "./config.js";
import { editorReducer, initialEditorState, type EditorState, type Selection } from "./editor-reducer.js";

export type SaveState = "saved" | "saving" | "dirty" | "error";

/** Long enough that a sentence typed at speed is one write, short enough that
 *  "did that save?" is never a real question. */
const AUTOSAVE_MS = 800;

// eslint-disable-next-line @typescript-eslint/no-empty-object-type
export interface SequenceDraft<C extends BaseCondition = BaseCondition, X extends object = {}, T = unknown> {
  name: string;
  fromEmail: string | null;
  settings: SequenceSettings<X>;
  trigger: T | null;
  graph: SequenceGraph<C>;
}

// eslint-disable-next-line @typescript-eslint/no-empty-object-type
export interface SequenceEditorInit<C extends BaseCondition = BaseCondition, X extends object = {}, T = unknown>
  extends SequenceDraft<C, X, T> {
  status: SequenceStatus;
  /** Persist the draft (a server action). Resolve `{ error }` to show it in the header. */
  save: (draft: SequenceDraft<C, X, T>) => Promise<{ error?: string | null }>;
}

// eslint-disable-next-line @typescript-eslint/no-empty-object-type
export interface SequenceEditor<C extends BaseCondition = BaseCondition, X extends object = {}, T = unknown>
  extends EditorState<C, X, T> {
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
// eslint-disable-next-line @typescript-eslint/no-empty-object-type
export function useSequenceEditor<C extends BaseCondition, X extends object = {}, T = unknown>(
  init: SequenceEditorInit<C, X, T>,
): SequenceEditor<C, X, T> {
  const config = useEditorConfig();
  const saveRef = useRef(init.save);
  useEffect(() => {
    saveRef.current = init.save;
  }, [init.save]);
  const [state, dispatch] = useReducer(
    editorReducer<C, X, T>,
    {
      name: init.name,
      fromEmail: init.fromEmail,
      settings: init.settings,
      trigger: init.trigger,
      graph: init.graph,
      status: init.status,
    },
    initialEditorState<C, X, T>,
  );

  // The save indicator is DERIVED from "which revision has landed on the
  // server", never assigned from an effect: the alternative — an effect that
  // sets "dirty" the moment state changes — is a cascading render on every
  // keystroke, and React's lint rules rightly refuse it.
  const [savedRevision, setSavedRevision] = useState(0);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  // Latest state for the debounced writer, which fires outside render and must
  // not close over a stale snapshot.
  const latest = useRef(state);
  useEffect(() => {
    latest.current = state;
  }, [state]);

  // Mirror of savedRevision for callbacks (flush, unmount) that must not
  // capture a stale render's value.
  const savedRef = useRef(0);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const save = useCallback(async () => {
    const snapshot = latest.current;
    setSaving(true);
    try {
      const res = await saveRef.current({
        name: snapshot.name,
        fromEmail: snapshot.fromEmail,
        settings: snapshot.settings,
        trigger: snapshot.trigger,
        graph: snapshot.graph,
      });
      if (res.error) {
        setSaveError(res.error);
        return;
      }
      setSaveError(null);
      savedRef.current = snapshot.revision;
      setSavedRevision(snapshot.revision);
    } catch (e) {
      setSaveError(e instanceof Error ? e.message : "Could not save");
    } finally {
      setSaving(false);
    }
  }, []);

  useEffect(() => {
    if (state.revision === 0 || state.revision === savedRevision) return;
    const t = setTimeout(() => {
      timer.current = null;
      void save();
    }, AUTOSAVE_MS);
    timer.current = t;
    return () => clearTimeout(t);
  }, [state.revision, savedRevision, save]);

  // Navigating away with a debounce still pending would drop the last edit —
  // fire it (unawaited; the action completes on the server regardless).
  useEffect(() => {
    return () => {
      if (timer.current) {
        clearTimeout(timer.current);
        timer.current = null;
        if (latest.current.revision !== savedRef.current) void save();
      }
    };
  }, [save]);

  const flush = useCallback(async () => {
    if (timer.current) {
      clearTimeout(timer.current);
      timer.current = null;
    }
    if (latest.current.revision !== savedRef.current) await save();
  }, [save]);

  const saveState: SaveState = saveError
    ? "error"
    : saving
      ? "saving"
      : state.revision === savedRevision
        ? "saved"
        : "dirty";

  // Validation is pure and cheap, so the editor runs it locally on every edit
  // rather than waiting for the autosave round trip to report problems.
  const issues = useMemo(
    () =>
      validateGraph(state.graph, {
        conditions: config.conditions,
        ctx: config.validateCtx,
        mergeFields: config.mergeFields,
      }),
    [state.graph, config.conditions, config.validateCtx, config.mergeFields],
  );

  const select = useCallback((id: Selection) => dispatch({ type: "select", id }), []);
  const setName = useCallback((name: string) => dispatch({ type: "setName", name }), []);
  const setFromEmail = useCallback((fromEmail: string | null) => dispatch({ type: "setFromEmail", fromEmail }), []);
  const setSettings = useCallback((settings: SequenceSettings<X>) => dispatch({ type: "setSettings", settings }), []);
  const setTrigger = useCallback((trigger: T | null) => dispatch({ type: "setTrigger", trigger }), []);
  const setStatus = useCallback((status: SequenceStatus) => dispatch({ type: "setStatus", status }), []);
  const insertStep = useCallback(
    (parentId: string | null, slot: Slot, kind: StepKind) =>
      dispatch({
        type: "insertStep",
        parentId,
        slot,
        kind,
        id: newStepId(kind),
        condition: defaultCondition<C>(config.conditions, defaultConditionKind(config)),
      }),
    [config],
  );
  const updateStep = useCallback((step: SequenceStep<C>) => dispatch({ type: "updateStep", step }), []);
  const removeStep = useCallback(
    (id: string, keep?: "yes" | "no") => dispatch({ type: "removeStep", id, keep }),
    [],
  );
  const undo = useCallback(() => dispatch({ type: "undo" }), []);

  return {
    ...state,
    issues,
    saveState,
    saveError,
    canUndo: state.undoStack.length > 0,
    select,
    setName,
    setFromEmail,
    setSettings,
    setTrigger,
    setStatus,
    insertStep,
    updateStep,
    removeStep,
    undo,
    flush,
  };
}
