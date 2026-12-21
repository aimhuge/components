"use client";
import { jsx as _jsx, jsxs as _jsxs, Fragment as _Fragment } from "react/jsx-runtime";
import { Split } from "lucide-react";
import { conditionKinds, defaultCondition } from "../../conditions.js";
import { defaultConditionKind, useEditorConfig } from "../config.js";
import { DeleteStepButton, Field, PanelHeader, Section, StepIssues, selectClass } from "./panel-kit.js";
export function BranchPanel({ editor, issues, step }) {
    const config = useEditorConfig();
    const { ConditionParams } = config;
    const kinds = conditionKinds(config.conditions);
    const kind = step.condition?.kind ?? defaultConditionKind(config);
    const meta = kinds.find((k) => k.kind === kind);
    const unavailable = config.conditionUnavailable?.(kind) ?? null;
    const setCondition = (condition) => editor.updateStep({ ...step, condition });
    return (_jsxs(_Fragment, { children: [_jsx(PanelHeader, { icon: Split, label: "Branch" }), _jsxs(Section, { children: [_jsx(Field, { label: "Condition", hint: unavailable ? _jsx("span", { className: "text-red-400", children: unavailable }) : meta?.hint, children: _jsx("select", { value: kind, onChange: (e) => setCondition(defaultCondition(config.conditions, e.target.value)), className: selectClass, children: kinds.map((k) => {
                                // Showing an unavailable kind disabled explains the gap better
                                // than hiding the capability entirely.
                                const off = !!config.conditionUnavailable?.(k.kind);
                                return (_jsxs("option", { value: k.kind, disabled: off && k.kind !== kind, children: [k.label, off ? " — unavailable" : ""] }, k.kind));
                            }) }) }), ConditionParams && step.condition && _jsx(ConditionParams, { condition: step.condition, onChange: setCondition }), _jsx("p", { className: "text-[11px] leading-snug text-seq-muted/70", children: "Evaluated the moment the branch is reached, against what\u2019s true then. To ask about a window of time, put a Wait in front of it." }), _jsx(StepIssues, { issues: issues })] }), _jsx(DeleteStepButton, { onDelete: () => editor.removeStep(step.id), label: "Delete branch" })] }));
}
