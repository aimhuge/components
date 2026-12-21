"use client";

import { Trash2 } from "lucide-react";
import type { LucideIcon } from "lucide-react";

/** The inspector's whole vocabulary of form chrome, in one place so a panel is
 *  just the fields it needs — and so "what does an input look like here" never
 *  gets answered twice. Apps build their own panels (Start, condition params) from these too. */

export const inputClass =
  "w-full rounded-lg border border-seq-card-border bg-transparent px-3 py-2 text-sm text-seq-foreground outline-none transition-colors placeholder:text-seq-muted/60 focus:border-seq-accent";

export const selectClass =
  "w-full rounded-lg border border-seq-card-border bg-transparent px-2 py-1.5 text-xs text-seq-foreground outline-none transition-colors focus:border-seq-accent";

export function PanelHeader({
  icon: Icon,
  label,
  right,
}: {
  icon: LucideIcon;
  label: string;
  right?: React.ReactNode;
}) {
  return (
    <div className="flex items-center gap-2 border-b border-seq-card-border px-4 py-3">
      <Icon className="h-3.5 w-3.5 shrink-0 text-seq-accent" strokeWidth={2} />
      <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-seq-muted">{label}</span>
      <span className="ml-auto flex items-center gap-2">{right}</span>
    </div>
  );
}

export function Field({
  label,
  hint,
  children,
}: {
  label: string;
  hint?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <label className="block">
      <span className="mb-1 block text-[11px] font-medium text-seq-muted">{label}</span>
      {children}
      {hint && <span className="mt-1 block text-[11px] leading-snug text-seq-muted/70">{hint}</span>}
    </label>
  );
}

export function Section({ title, children }: { title?: string; children: React.ReactNode }) {
  return (
    <section className="space-y-2.5 border-b border-seq-card-border/60 px-4 py-3.5 last:border-b-0">
      {title && (
        <h3 className="font-mono text-[10px] uppercase tracking-[0.16em] text-seq-muted/70">{title}</h3>
      )}
      {children}
    </section>
  );
}

/** Two-state segmented control (Template | AI). */
export function Segmented<T extends string>({
  value,
  options,
  onChange,
}: {
  value: T;
  options: { value: T; label: string }[];
  onChange: (v: T) => void;
}) {
  return (
    <div className="flex rounded-lg border border-seq-card-border p-0.5">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          onClick={() => onChange(o.value)}
          className={`flex-1 rounded-[6px] px-2 py-1 text-[11px] font-medium transition-colors ${
            value === o.value ? "bg-seq-accent text-seq-accent-ink" : "text-seq-muted hover:text-seq-foreground"
          }`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function CheckRow({
  checked,
  onChange,
  label,
  disabled,
  disabledHint,
}: {
  checked: boolean;
  onChange: (v: boolean) => void;
  label: React.ReactNode;
  disabled?: boolean;
  disabledHint?: string;
}) {
  return (
    <label
      title={disabled ? disabledHint : undefined}
      className={`flex items-start gap-2 text-[12px] ${disabled ? "cursor-not-allowed opacity-50" : "cursor-pointer"}`}
    >
      <input
        type="checkbox"
        checked={checked}
        disabled={disabled}
        onChange={(e) => onChange(e.target.checked)}
        className="mt-0.5 h-3.5 w-3.5 shrink-0 accent-[var(--seq-accent)]"
      />
      <span className="text-seq-foreground/90">{label}</span>
    </label>
  );
}

export function DeleteStepButton({ onDelete, label }: { onDelete: () => void; label: string }) {
  return (
    <div className="px-4 py-3.5">
      <button
        type="button"
        onClick={onDelete}
        className="inline-flex items-center gap-1.5 rounded-lg border border-seq-card-border px-2.5 py-1.5 text-[11px] text-seq-muted transition-colors hover:border-red-500/40 hover:text-red-400"
      >
        <Trash2 className="h-3.5 w-3.5" />
        {label}
      </button>
    </div>
  );
}

/** Validator output for one step, inline where it can be acted on. */
export function StepIssues({ issues }: { issues: { level: "error" | "warn"; message: string }[] }) {
  if (!issues.length) return null;
  return (
    <ul className="space-y-1">
      {issues.map((i, n) => (
        <li
          key={n}
          className={`flex gap-1.5 text-[11px] leading-snug ${i.level === "error" ? "text-red-400" : "text-amber-400/90"}`}
        >
          <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-current" />
          {i.message}
        </li>
      ))}
    </ul>
  );
}
