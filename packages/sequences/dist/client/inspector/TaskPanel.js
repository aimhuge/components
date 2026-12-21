"use client";
import { jsx as _jsx, jsxs as _jsxs, Fragment as _Fragment } from "react/jsx-runtime";
import { CheckSquare } from "lucide-react";
import { DeleteStepButton, Field, PanelHeader, Section, StepIssues, inputClass } from "./panel-kit.js";
import { useEditorConfig } from "../config.js";
/** A task is the one step the lead never sees, so the panel spends its words on
 *  saying so — both what it does (Slack) and, just as importantly, what it
 *  does NOT do (stop the clock). */
export function TaskPanel({ editor, issues, step }) {
    const { copy } = useEditorConfig();
    const set = (patch) => editor.updateStep({ ...step, ...patch });
    return (_jsxs(_Fragment, { children: [_jsx(PanelHeader, { icon: CheckSquare, label: "Task" }), _jsxs(Section, { children: [_jsx(Field, { label: "What to do", hint: "Written for you, not the lead \u2014 it's never emailed to them.", children: _jsx("input", { value: step.title, onChange: (e) => set({ title: e.target.value }), placeholder: "Call them about pricing", className: inputClass }) }), _jsx(Field, { label: "Note", hint: "Optional context for whoever picks this up.", children: _jsx("textarea", { rows: 3, value: step.note ?? "", onChange: (e) => set({ note: e.target.value }), placeholder: "They asked twice about the enterprise tier.", className: `${inputClass} resize-y` }) }), _jsx(StepIssues, { issues: issues })] }), _jsx(Section, { children: _jsxs("p", { className: "text-[11px] leading-snug text-seq-muted/70", children: [copy?.taskDelivery ?? "Notifies your team and lands on the contact\u2019s timeline.", " It does ", _jsx("span", { className: "text-seq-foreground/80", children: "not" }), " pause the sequence \u2014 the next step runs in the same moment, whether or not anyone has done it."] }) }), _jsx(DeleteStepButton, { onDelete: () => editor.removeStep(step.id), label: "Delete task" })] }));
}
