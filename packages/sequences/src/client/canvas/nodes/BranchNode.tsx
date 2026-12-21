"use client";

import type { Node, NodeProps } from "@xyflow/react";
import { Split } from "lucide-react";
import { describeCondition } from "../../../conditions.js";
import type { BranchStep } from "../../../types.js";
import { useEditorConfig } from "../../config.js";
import type { StepNodeData } from "../flow-model.js";
import { IssueDot, NodeMeta, NodeShell, SourceHandle, TargetHandle } from "./chrome.js";

/**
 * Yes/No live on the node, under their own outgoing handles, rather than as
 * labels floating on the wires: the two answers belong to the question, and a
 * chip pinned to the edge drifts as soon as a subtree grows and pushes the
 * column sideways.
 */
export function BranchNode({ data, selected }: NodeProps<Node<StepNodeData, "branch">>) {
  const step = data.step as BranchStep;
  const config = useEditorConfig();
  const title = describeCondition(config.conditions, step.condition, config.describeHints);

  return (
    <NodeShell selected={selected} level={data.level}>
      <TargetHandle />
      <NodeMeta icon={Split} label="Branch">
        <IssueDot level={data.level} />
      </NodeMeta>
      <p className="mt-1 line-clamp-2 text-[12px] leading-snug text-seq-foreground">{title}</p>
      {data.branchStats && (
        <p className="mt-0.5 font-mono text-[10px] text-seq-muted">
          {data.branchStats.yes} yes · {data.branchStats.no} no
        </p>
      )}
      <div className="mt-auto flex items-end justify-between pt-1 font-mono text-[9px] uppercase tracking-[0.14em]">
        <span className="text-seq-foreground">Yes</span>
        <span className="text-seq-muted">No</span>
      </div>
      <SourceHandle id="yes" left="28%" />
      <SourceHandle id="no" left="72%" />
    </NodeShell>
  );
}
