"use client";
import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { Trash2 } from "lucide-react";
/** The inspector's whole vocabulary of form chrome, in one place so a panel is
 *  just the fields it needs — and so "what does an input look like here" never
 *  gets answered twice. Apps build their own panels (Start, condition params) from these too. */
export const inputClass = "w-full rounded-lg border border-seq-card-border bg-transparent px-3 py-2 text-sm text-seq-foreground outline-none transition-colors placeholder:text-seq-muted/60 focus:border-seq-accent";
export const selectClass = "w-full rounded-lg border border-seq-card-border bg-transparent px-2 py-1.5 text-xs text-seq-foreground outline-none transition-colors focus:border-seq-accent";
export function PanelHeader({ icon: Icon, label, right, }) {
    return (_jsxs("div", { className: "flex items-center gap-2 border-b border-seq-card-border px-4 py-3", children: [_jsx(Icon, { className: "h-3.5 w-3.5 shrink-0 text-seq-accent", strokeWidth: 2 }), _jsx("span", { className: "font-mono text-[10px] uppercase tracking-[0.16em] text-seq-muted", children: label }), _jsx("span", { className: "ml-auto flex items-center gap-2", children: right })] }));
}
export function Field({ label, hint, children, }) {
    return (_jsxs("label", { className: "block", children: [_jsx("span", { className: "mb-1 block text-[11px] font-medium text-seq-muted", children: label }), children, hint && _jsx("span", { className: "mt-1 block text-[11px] leading-snug text-seq-muted/70", children: hint })] }));
}
export function Section({ title, children }) {
    return (_jsxs("section", { className: "space-y-2.5 border-b border-seq-card-border/60 px-4 py-3.5 last:border-b-0", children: [title && (_jsx("h3", { className: "font-mono text-[10px] uppercase tracking-[0.16em] text-seq-muted/70", children: title })), children] }));
}
/** Two-state segmented control (Template | AI). */
export function Segmented({ value, options, onChange, }) {
    return (_jsx("div", { className: "flex rounded-lg border border-seq-card-border p-0.5", children: options.map((o) => (_jsx("button", { type: "button", onClick: () => onChange(o.value), className: `flex-1 rounded-[6px] px-2 py-1 text-[11px] font-medium transition-colors ${value === o.value ? "bg-seq-accent text-seq-accent-ink" : "text-seq-muted hover:text-seq-foreground"}`, children: o.label }, o.value))) }));
}
export function CheckRow({ checked, onChange, label, disabled, disabledHint, }) {
    return (_jsxs("label", { title: disabled ? disabledHint : undefined, className: `flex items-start gap-2 text-[12px] ${disabled ? "cursor-not-allowed opacity-50" : "cursor-pointer"}`, children: [_jsx("input", { type: "checkbox", checked: checked, disabled: disabled, onChange: (e) => onChange(e.target.checked), className: "mt-0.5 h-3.5 w-3.5 shrink-0 accent-[var(--seq-accent)]" }), _jsx("span", { className: "text-seq-foreground/90", children: label })] }));
}
export function DeleteStepButton({ onDelete, label }) {
    return (_jsx("div", { className: "px-4 py-3.5", children: _jsxs("button", { type: "button", onClick: onDelete, className: "inline-flex items-center gap-1.5 rounded-lg border border-seq-card-border px-2.5 py-1.5 text-[11px] text-seq-muted transition-colors hover:border-red-500/40 hover:text-red-400", children: [_jsx(Trash2, { className: "h-3.5 w-3.5" }), label] }) }));
}
/** Validator output for one step, inline where it can be acted on. */
export function StepIssues({ issues }) {
    if (!issues.length)
        return null;
    return (_jsx("ul", { className: "space-y-1", children: issues.map((i, n) => (_jsxs("li", { className: `flex gap-1.5 text-[11px] leading-snug ${i.level === "error" ? "text-red-400" : "text-amber-400/90"}`, children: [_jsx("span", { className: "mt-1.5 h-1 w-1 shrink-0 rounded-full bg-current" }), i.message] }, n))) }));
}
