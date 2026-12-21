"use client";

import type { MergeFieldDef } from "../merge-fields.js";

/**
 * Click-to-insert merge fields. Inserting at the CARET (not appending) is the
 * whole point — "Hi |" is where you want `{{first_name}}`, and a chip row that
 * dumps it at the end of the body is a chip row nobody uses twice.
 */
export function MergeFieldChips({
  fields,
  onInsert,
}: {
  fields: readonly MergeFieldDef[];
  onInsert: (token: string) => void;
}) {
  return (
    <div className="flex flex-wrap gap-1">
      {fields.map((f) => (
        <button
          key={f.key}
          type="button"
          title={`${f.label} — e.g. ${f.example}`}
          onClick={() => onInsert(`{{${f.key}}}`)}
          className="rounded border border-seq-card-border px-1.5 py-0.5 font-mono text-[10px] text-seq-muted transition-colors hover:border-seq-accent/50 hover:bg-seq-accent/10 hover:text-seq-accent"
        >
          {f.key}
        </button>
      ))}
    </div>
  );
}

/**
 * Splice `token` in at the field's selection and hand back the new value plus
 * where the caret should land, so the caller can restore it after React
 * re-renders the controlled input.
 */
export function insertAtCaret(
  el: HTMLInputElement | HTMLTextAreaElement,
  token: string,
): { value: string; caret: number } {
  const start = el.selectionStart ?? el.value.length;
  const end = el.selectionEnd ?? start;
  const value = el.value.slice(0, start) + token + el.value.slice(end);
  return { value, caret: start + token.length };
}
