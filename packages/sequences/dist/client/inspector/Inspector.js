"use client";
import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { MousePointerClick } from "lucide-react";
import { START_NODE_ID } from "../canvas/flow-model.js";
import { useEditorConfig } from "../config.js";
import { BranchPanel } from "./BranchPanel.js";
import { EmailPanel } from "./EmailPanel.js";
import { TaskPanel } from "./TaskPanel.js";
import { WaitPanel } from "./WaitPanel.js";
/** Right rail. One panel per selection, nothing when nothing is selected —
 *  a properties panel that shows the last thing you touched is a panel you
 *  stop trusting. */
export function Inspector({ editor }) {
    const { selected } = editor;
    const { StartPanel } = useEditorConfig();
    if (selected === START_NODE_ID) {
        return StartPanel ? _jsx(StartPanel, { editor: editor }) : null;
    }
    const step = selected ? editor.graph.nodes[selected] : null;
    if (!step) {
        return (_jsxs("div", { className: "flex h-full flex-col items-center justify-center gap-2 px-8 text-center", children: [_jsx(MousePointerClick, { className: "h-4 w-4 text-seq-muted/50" }), _jsxs("p", { className: "text-[12px] leading-relaxed text-seq-muted", children: ["Click ", _jsx("span", { className: "font-mono text-seq-muted/80", children: "+" }), " to add a step.", _jsx("br", {}), "Click a step to edit it."] })] }));
    }
    const issues = editor.issues.filter((i) => i.stepId === step.id);
    const props = { editor, issues };
    if (step.kind === "email")
        return _jsx(EmailPanel, { ...props, step: step });
    if (step.kind === "wait")
        return _jsx(WaitPanel, { ...props, step: step });
    if (step.kind === "task")
        return _jsx(TaskPanel, { ...props, step: step });
    return _jsx(BranchPanel, { ...props, step: step });
}
