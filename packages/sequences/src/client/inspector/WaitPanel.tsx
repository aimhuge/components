"use client";

import { Clock } from "lucide-react";
import type { WaitStep } from "../../types.js";
import { DeleteStepButton, Field, PanelHeader, Section, StepIssues, inputClass } from "./panel-kit.js";
import type { PanelProps } from "./types.js";

const PRESETS: { label: string; days: number; hours: number }[] = [
  { label: "1d", days: 1, hours: 0 },
  { label: "2d", days: 2, hours: 0 },
  { label: "3d", days: 3, hours: 0 },
  { label: "1w", days: 7, hours: 0 },
];

export function WaitPanel({ editor, issues, step }: PanelProps & { step: WaitStep }) {
  const set = (patch: Partial<WaitStep>) => editor.updateStep({ ...step, ...patch });

  return (
    <>
      <PanelHeader icon={Clock} label="Wait" />
      <Section>
        <div className="flex gap-1.5">
          {PRESETS.map((p) => {
            const on = step.days === p.days && step.hours === p.hours;
            return (
              <button
                key={p.label}
                type="button"
                onClick={() => set({ days: p.days, hours: p.hours })}
                className={`flex-1 rounded-lg border px-2 py-1.5 font-mono text-[11px] uppercase tracking-wider transition-colors ${
                  on
                    ? "border-seq-accent bg-seq-accent/10 text-seq-accent"
                    : "border-seq-card-border text-seq-muted hover:border-seq-muted/50 hover:text-seq-foreground"
                }`}
              >
                {p.label}
              </button>
            );
          })}
        </div>
        <div className="grid grid-cols-2 gap-2">
          <Field label="Days">
            <input
              type="number"
              min={0}
              value={step.days}
              onChange={(e) => set({ days: Math.max(0, Number(e.target.value) || 0) })}
              className={inputClass}
            />
          </Field>
          <Field label="Hours">
            <input
              type="number"
              min={0}
              max={23}
              value={step.hours}
              onChange={(e) => set({ hours: Math.max(0, Math.min(23, Number(e.target.value) || 0)) })}
              className={inputClass}
            />
          </Field>
        </div>
        <p className="text-[11px] leading-snug text-seq-muted/70">
          The clock runs continuously; the next email still waits for the send window to open.
        </p>
        <StepIssues issues={issues} />
      </Section>
      <DeleteStepButton onDelete={() => editor.removeStep(step.id)} label="Delete wait" />
    </>
  );
}
