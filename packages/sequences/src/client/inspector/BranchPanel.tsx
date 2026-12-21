"use client";

import { Split } from "lucide-react";
import { conditionKinds, defaultCondition } from "../../conditions.js";
import type { BaseCondition, BranchStep } from "../../types.js";
import { defaultConditionKind, useEditorConfig } from "../config.js";
import { DeleteStepButton, Field, PanelHeader, Section, StepIssues, selectClass } from "./panel-kit.js";
import type { PanelProps } from "./types.js";

export function BranchPanel({ editor, issues, step }: PanelProps & { step: BranchStep }) {
  const config = useEditorConfig();
  const { ConditionParams } = config;
  const kinds = conditionKinds(config.conditions);
  const kind = step.condition?.kind ?? defaultConditionKind(config);
  const meta = kinds.find((k) => k.kind === kind);
  const unavailable = config.conditionUnavailable?.(kind) ?? null;
  const setCondition = (condition: BaseCondition) => editor.updateStep({ ...step, condition });

  return (
    <>
      <PanelHeader icon={Split} label="Branch" />

      <Section>
        <Field
          label="Condition"
          hint={unavailable ? <span className="text-red-400">{unavailable}</span> : meta?.hint}
        >
          <select
            value={kind}
            onChange={(e) => setCondition(defaultCondition(config.conditions, e.target.value))}
            className={selectClass}
          >
            {kinds.map((k) => {
              // Showing an unavailable kind disabled explains the gap better
              // than hiding the capability entirely.
              const off = !!config.conditionUnavailable?.(k.kind);
              return (
                <option key={k.kind} value={k.kind} disabled={off && k.kind !== kind}>
                  {k.label}
                  {off ? " — unavailable" : ""}
                </option>
              );
            })}
          </select>
        </Field>

        {ConditionParams && step.condition && <ConditionParams condition={step.condition} onChange={setCondition} />}

        <p className="text-[11px] leading-snug text-seq-muted/70">
          Evaluated the moment the branch is reached, against what&rsquo;s true then. To ask about a
          window of time, put a Wait in front of it.
        </p>
        <StepIssues issues={issues} />
      </Section>

      <DeleteStepButton onDelete={() => editor.removeStep(step.id)} label="Delete branch" />
    </>
  );
}
