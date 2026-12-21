"use client";

import type { Node, NodeProps } from "@xyflow/react";
import { CheckSquare } from "lucide-react";
import type { TaskStep } from "../../../types.js";
import type { StepNodeData } from "../flow-model.js";
import { Chip, IssueDot, NodeMeta, NodeShell, SourceHandle, TargetHandle } from "./chrome.js";

/**
 * The only node that addresses the TEAM rather than the lead, so it says so on
 * its face: a "You" chip where an email wears "Template"/"AI". Otherwise it's
 * the same card, because a task is a real step in the flow — it just happens in
 * somebody's inbox instead of the recipient's.
 *
 * Shorter than an email node: the title is the whole instruction and the note
 * is context, so one line of each is all there is to show.
 */
export function TaskNode({ data, selected }: NodeProps<Node<StepNodeData, "task">>) {
  const step = data.step as TaskStep;
  const title = step.title?.trim();
  const note = step.note?.trim();

  return (
    <NodeShell selected={selected} level={data.level}>
      <TargetHandle />
      <NodeMeta icon={CheckSquare} label="Task">
        <IssueDot level={data.level} />
        <Chip>You</Chip>
      </NodeMeta>
      <p className={`mt-1.5 truncate text-[13px] font-medium ${title ? "text-seq-foreground" : "text-seq-muted"}`}>
        {title || "(no title)"}
      </p>
      {note && <p className="mt-0.5 truncate text-[11px] leading-snug text-seq-muted">{note}</p>}
      <SourceHandle />
    </NodeShell>
  );
}
