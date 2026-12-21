"use client";

import { createContext, useContext, type ComponentType, type ReactNode } from "react";
import type { AnyConditionRegistry } from "../conditions.js";
import type { MergeFieldSet } from "../merge-fields.js";
import type { BaseCondition, EmailStep } from "../types.js";
import type { SequenceEditor } from "./useSequenceEditor.js";

/**
 * Everything the editor needs from the app. The package draws the canvas, the
 * step panels and the form chrome; the app supplies its vocabulary (branch
 * conditions, merge fields) and the panels that are about ITS world (sequence
 * settings on the Start node, a live preview under an email).
 *
 * Wrap the canvas and inspector in <SequenceEditorProvider value={config}>.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type AnyEditor = SequenceEditor<any, any, any>;

export interface ConditionParamsProps<C extends BaseCondition = BaseCondition> {
  condition: C;
  onChange: (condition: C) => void;
}

export interface SequenceEditorConfig {
  /** The app's branch conditions (see conditions.ts). Picker order = key order. */
  conditions: AnyConditionRegistry;
  /** Kind a new Branch starts with. Defaults to the registry's first key. */
  defaultConditionKind?: string;
  /** Second argument to each condition's `describe` (e.g. deck titles). */
  describeHints?: unknown;
  /** Context for each condition's `validate` (e.g. replies enabled). */
  validateCtx?: unknown;
  mergeFields?: MergeFieldSet;
  /** Offer AI-written email steps. Off: every email is a template and the toggle is hidden. Default true. */
  aiEmails?: boolean;
  /** Why a condition kind can't be picked right now, or null. Shown disabled, never hidden. */
  conditionUnavailable?: (kind: string) => string | null;
  /** Fields for the selected condition, below the kind picker. */
  ConditionParams?: ComponentType<ConditionParamsProps>;
  /** The Start node's panel: sequence settings, triggers, exits. */
  StartPanel?: ComponentType<{ editor: AnyEditor }>;
  /** Under an email's fields — previews, signatures. */
  EmailExtras?: ComponentType<{ editor: AnyEditor; step: EmailStep }>;
  /** First line of the Start node: "Enrols on first view of X · from a@b.c". */
  startSummary?: (args: { trigger: unknown; fromEmail: string | null }) => ReactNode;
  /** Placeholders and copy for the email panel. */
  copy?: {
    subjectPlaceholder?: string;
    aiHint?: string;
    aiPlaceholder?: string;
    /** Where a Task goes: "Posts to your Slack channel and lands on the lead's timeline." */
    taskDelivery?: string;
  };
}

const Ctx = createContext<SequenceEditorConfig | null>(null);

export const SequenceEditorProvider = Ctx.Provider;

export function useEditorConfig(): SequenceEditorConfig {
  const v = useContext(Ctx);
  if (!v) throw new Error("Wrap the sequence editor in <SequenceEditorProvider value={config}>.");
  return v;
}

export function defaultConditionKind(config: SequenceEditorConfig): string {
  return config.defaultConditionKind ?? Object.keys(config.conditions)[0] ?? "random_split";
}
