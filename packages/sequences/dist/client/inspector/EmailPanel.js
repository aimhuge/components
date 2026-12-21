"use client";
import { jsx as _jsx, jsxs as _jsxs, Fragment as _Fragment } from "react/jsx-runtime";
import { useRef } from "react";
import { Mail } from "lucide-react";
import { MergeFieldChips, insertAtCaret } from "../MergeFieldChips.js";
import { DeleteStepButton, Field, PanelHeader, Section, Segmented, StepIssues, inputClass, selectClass, } from "./panel-kit.js";
import { useEditorConfig } from "../config.js";
const TONES = [
    { value: "warm", label: "Warm" },
    { value: "direct", label: "Direct" },
    { value: "casual", label: "Casual" },
    { value: "formal", label: "Formal" },
];
export function EmailPanel({ editor, issues, step }) {
    const { mergeFields, EmailExtras, copy, aiEmails = true } = useEditorConfig();
    const subjectRef = useRef(null);
    const bodyRef = useRef(null);
    const set = (patch) => editor.updateStep({ ...step, ...patch });
    /** Insert into whichever field the caret last sat in — body if neither. */
    const insertMergeField = (token) => {
        const el = document.activeElement === subjectRef.current ? subjectRef.current : bodyRef.current;
        if (!el)
            return;
        const { value, caret } = insertAtCaret(el, token);
        set(el === subjectRef.current ? { subject: value } : { body: value });
        // The controlled value lands on the next paint; move the caret after it.
        requestAnimationFrame(() => {
            el.focus();
            el.setSelectionRange(caret, caret);
        });
    };
    return (_jsxs(_Fragment, { children: [_jsx(PanelHeader, { icon: Mail, label: "Email" }), aiEmails && (_jsx(Section, { children: _jsx(Segmented, { value: step.mode, onChange: (mode) => set({ mode }), options: [
                        { value: "template", label: "Template" },
                        { value: "ai", label: "AI" },
                    ] }) })), step.mode === "template" || !aiEmails ? (_jsxs(Section, { children: [_jsx(Field, { label: "Subject", children: _jsx("input", { ref: subjectRef, value: step.subject ?? "", onChange: (e) => set({ subject: e.target.value }), placeholder: copy?.subjectPlaceholder ?? "Following up", className: inputClass }) }), _jsx(Field, { label: "Body", children: _jsx("textarea", { ref: bodyRef, rows: 8, value: step.body ?? "", onChange: (e) => set({ body: e.target.value }), placeholder: "Hi {{first_name|there}},\n\n…", className: `${inputClass} resize-y` }) }), mergeFields && _jsx(MergeFieldChips, { fields: mergeFields.fields, onInsert: insertMergeField }), _jsx(StepIssues, { issues: issues })] })) : (_jsxs(Section, { children: [_jsx(Field, { label: "What this touch should do", hint: copy?.aiHint ?? "Written per contact at send time.", children: _jsx("textarea", { rows: 6, value: step.aiInstructions ?? "", onChange: (e) => set({ aiInstructions: e.target.value }), placeholder: copy?.aiPlaceholder ?? "Nudge them toward the next step.", className: `${inputClass} resize-y` }) }), _jsx(Field, { label: "Tone", children: _jsx("select", { value: step.aiTone ?? "warm", onChange: (e) => set({ aiTone: e.target.value }), className: selectClass, children: TONES.map((t) => (_jsx("option", { value: t.value, children: t.label }, t.value))) }) }), _jsx(StepIssues, { issues: issues })] })), EmailExtras && _jsx(EmailExtras, { editor: editor, step: step }), _jsx(DeleteStepButton, { onDelete: () => editor.removeStep(step.id), label: "Delete email" })] }));
}
