"use client";

import { MousePointerClick } from "lucide-react";
import type { BranchStep, EmailStep, TaskStep, WaitStep } from "../../types.js";
import { START_NODE_ID } from "../canvas/flow-model.js";
import { useEditorConfig, type AnyEditor } from "../config.js";
import { BranchPanel } from "./BranchPanel.js";
import { EmailPanel } from "./EmailPanel.js";
import { TaskPanel } from "./TaskPanel.js";
import { WaitPanel } from "./WaitPanel.js";

/** Right rail. One panel per selection, nothing when nothing is selected —
 *  a properties panel that shows the last thing you touched is a panel you
 *  stop trusting. */
export function Inspector({ editor }: { editor: AnyEditor }) {
  const { selected } = editor;
  const { StartPanel } = useEditorConfig();

  if (selected === START_NODE_ID) {
    return StartPanel ? <StartPanel editor={editor} /> : null;
  }

  const step = selected ? editor.graph.nodes[selected] : null;
  if (!step) {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-2 px-8 text-center">
        <MousePointerClick className="h-4 w-4 text-seq-muted/50" />
        <p className="text-[12px] leading-relaxed text-seq-muted">
          Click <span className="font-mono text-seq-muted/80">+</span> to add a step.
          <br />
          Click a step to edit it.
        </p>
      </div>
    );
  }

  const issues = editor.issues.filter((i) => i.stepId === step.id);
  const props = { editor, issues };

  if (step.kind === "email") return <EmailPanel {...props} step={step as EmailStep} />;
  if (step.kind === "wait") return <WaitPanel {...props} step={step as WaitStep} />;
  if (step.kind === "task") return <TaskPanel {...props} step={step as TaskStep} />;
  return <BranchPanel {...props} step={step as BranchStep} />;
}
