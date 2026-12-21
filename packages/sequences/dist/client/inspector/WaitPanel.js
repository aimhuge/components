"use client";
import { jsx as _jsx, jsxs as _jsxs, Fragment as _Fragment } from "react/jsx-runtime";
import { Clock } from "lucide-react";
import { DeleteStepButton, Field, PanelHeader, Section, StepIssues, inputClass } from "./panel-kit.js";
const PRESETS = [
    { label: "1d", days: 1, hours: 0 },
    { label: "2d", days: 2, hours: 0 },
    { label: "3d", days: 3, hours: 0 },
    { label: "1w", days: 7, hours: 0 },
];
export function WaitPanel({ editor, issues, step }) {
    const set = (patch) => editor.updateStep({ ...step, ...patch });
    return (_jsxs(_Fragment, { children: [_jsx(PanelHeader, { icon: Clock, label: "Wait" }), _jsxs(Section, { children: [_jsx("div", { className: "flex gap-1.5", children: PRESETS.map((p) => {
                            const on = step.days === p.days && step.hours === p.hours;
                            return (_jsx("button", { type: "button", onClick: () => set({ days: p.days, hours: p.hours }), className: `flex-1 rounded-lg border px-2 py-1.5 font-mono text-[11px] uppercase tracking-wider transition-colors ${on
                                    ? "border-seq-accent bg-seq-accent/10 text-seq-accent"
                                    : "border-seq-card-border text-seq-muted hover:border-seq-muted/50 hover:text-seq-foreground"}`, children: p.label }, p.label));
                        }) }), _jsxs("div", { className: "grid grid-cols-2 gap-2", children: [_jsx(Field, { label: "Days", children: _jsx("input", { type: "number", min: 0, value: step.days, onChange: (e) => set({ days: Math.max(0, Number(e.target.value) || 0) }), className: inputClass }) }), _jsx(Field, { label: "Hours", children: _jsx("input", { type: "number", min: 0, max: 23, value: step.hours, onChange: (e) => set({ hours: Math.max(0, Math.min(23, Number(e.target.value) || 0)) }), className: inputClass }) })] }), _jsx("p", { className: "text-[11px] leading-snug text-seq-muted/70", children: "The clock runs continuously; the next email still waits for the send window to open." }), _jsx(StepIssues, { issues: issues })] }), _jsx(DeleteStepButton, { onDelete: () => editor.removeStep(step.id), label: "Delete wait" })] }));
}
