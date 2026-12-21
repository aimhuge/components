"use client";

import { useRef } from "react";
import { Mail } from "lucide-react";
import type { AiTone, EmailStep } from "../../types.js";
import { MergeFieldChips, insertAtCaret } from "../MergeFieldChips.js";
import {
  DeleteStepButton,
  Field,
  PanelHeader,
  Section,
  Segmented,
  StepIssues,
  inputClass,
  selectClass,
} from "./panel-kit.js";
import { useEditorConfig } from "../config.js";
import type { PanelProps } from "./types.js";

const TONES: { value: AiTone; label: string }[] = [
  { value: "warm", label: "Warm" },
  { value: "direct", label: "Direct" },
  { value: "casual", label: "Casual" },
  { value: "formal", label: "Formal" },
];

export function EmailPanel({ editor, issues, step }: PanelProps & { step: EmailStep }) {
  const { mergeFields, EmailExtras, copy, aiEmails = true } = useEditorConfig();
  const subjectRef = useRef<HTMLInputElement>(null);
  const bodyRef = useRef<HTMLTextAreaElement>(null);
  const set = (patch: Partial<EmailStep>) => editor.updateStep({ ...step, ...patch });

  /** Insert into whichever field the caret last sat in — body if neither. */
  const insertMergeField = (token: string) => {
    const el = document.activeElement === subjectRef.current ? subjectRef.current : bodyRef.current;
    if (!el) return;
    const { value, caret } = insertAtCaret(el, token);
    set(el === subjectRef.current ? { subject: value } : { body: value });
    // The controlled value lands on the next paint; move the caret after it.
    requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(caret, caret);
    });
  };

  return (
    <>
      <PanelHeader icon={Mail} label="Email" />

      {aiEmails && (
      <Section>
        <Segmented
          value={step.mode}
          onChange={(mode) => set({ mode })}
          options={[
            { value: "template", label: "Template" },
            { value: "ai", label: "AI" },
          ]}
        />
      </Section>
      )}

      {step.mode === "template" || !aiEmails ? (
        <Section>
          <Field label="Subject">
            <input
              ref={subjectRef}
              value={step.subject ?? ""}
              onChange={(e) => set({ subject: e.target.value })}
              placeholder={copy?.subjectPlaceholder ?? "Following up"}
              className={inputClass}
            />
          </Field>
          <Field label="Body">
            <textarea
              ref={bodyRef}
              rows={8}
              value={step.body ?? ""}
              onChange={(e) => set({ body: e.target.value })}
              placeholder={"Hi {{first_name|there}},\n\n…"}
              className={`${inputClass} resize-y`}
            />
          </Field>
          {mergeFields && <MergeFieldChips fields={mergeFields.fields} onInsert={insertMergeField} />}
          <StepIssues issues={issues} />
        </Section>
      ) : (
        <Section>
          <Field
            label="What this touch should do"
            hint={copy?.aiHint ?? "Written per contact at send time."}
          >
            <textarea
              rows={6}
              value={step.aiInstructions ?? ""}
              onChange={(e) => set({ aiInstructions: e.target.value })}
              placeholder={copy?.aiPlaceholder ?? "Nudge them toward the next step."}
              className={`${inputClass} resize-y`}
            />
          </Field>
          <Field label="Tone">
            <select
              value={step.aiTone ?? "warm"}
              onChange={(e) => set({ aiTone: e.target.value as AiTone })}
              className={selectClass}
            >
              {TONES.map((t) => (
                <option key={t.value} value={t.value}>
                  {t.label}
                </option>
              ))}
            </select>
          </Field>
          <StepIssues issues={issues} />
        </Section>
      )}

      {EmailExtras && <EmailExtras editor={editor} step={step} />}

      <DeleteStepButton onDelete={() => editor.removeStep(step.id)} label="Delete email" />
    </>
  );
}
