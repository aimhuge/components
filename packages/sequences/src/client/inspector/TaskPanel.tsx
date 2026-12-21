"use client";

import { CheckSquare } from "lucide-react";
import type { TaskStep } from "../../types.js";
import { DeleteStepButton, Field, PanelHeader, Section, StepIssues, inputClass } from "./panel-kit.js";
import type { PanelProps } from "./types.js";
import { useEditorConfig } from "../config.js";

/** A task is the one step the lead never sees, so the panel spends its words on
 *  saying so — both what it does (Slack) and, just as importantly, what it
 *  does NOT do (stop the clock). */
export function TaskPanel({ editor, issues, step }: PanelProps & { step: TaskStep }) {
  const { copy } = useEditorConfig();
  const set = (patch: Partial<TaskStep>) => editor.updateStep({ ...step, ...patch });

  return (
    <>
      <PanelHeader icon={CheckSquare} label="Task" />
      <Section>
        <Field label="What to do" hint="Written for you, not the lead — it's never emailed to them.">
          <input
            value={step.title}
            onChange={(e) => set({ title: e.target.value })}
            placeholder="Call them about pricing"
            className={inputClass}
          />
        </Field>
        <Field label="Note" hint="Optional context for whoever picks this up.">
          <textarea
            rows={3}
            value={step.note ?? ""}
            onChange={(e) => set({ note: e.target.value })}
            placeholder="They asked twice about the enterprise tier."
            className={`${inputClass} resize-y`}
          />
        </Field>
        <StepIssues issues={issues} />
      </Section>
      <Section>
        <p className="text-[11px] leading-snug text-seq-muted/70">
          {copy?.taskDelivery ?? "Notifies your team and lands on the contact\u2019s timeline."} It does <span className="text-seq-foreground/80">not</span> pause the sequence — the next
          step runs in the same moment, whether or not anyone has done it.
        </p>
      </Section>
      <DeleteStepButton onDelete={() => editor.removeStep(step.id)} label="Delete task" />
    </>
  );
}
