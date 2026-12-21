"use client";

import type { Node, NodeProps } from "@xyflow/react";
import { Clock } from "lucide-react";
import type { StepNodeData } from "../flow-model.js";
import { cx, IssueDot, SourceHandle, TargetHandle } from "./chrome.js";

/** A wait isn't a thing that happens, it's a gap between things — so it draws
 *  as a narrow inert pill rather than a card, and the eye skips over it the way
 *  it should. */
export function WaitNode({ data, selected }: NodeProps<Node<StepNodeData, "wait">>) {
  return (
    <div
      className={cx(
        "flex h-full w-full cursor-pointer items-center justify-center gap-1.5 rounded-full border bg-seq-card-border/25 px-3 transition-[border-color,box-shadow] duration-150",
        selected
          ? "border-seq-accent shadow-[0_0_0_3px_var(--seq-accent-dim)]"
          : data.level === "error"
            ? "border-red-500/45"
            : "border-seq-card-border hover:border-seq-muted/40",
      )}
    >
      <TargetHandle />
      <Clock className="h-3 w-3 shrink-0 text-seq-muted" strokeWidth={2} />
      <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-seq-muted">{data.label}</span>
      <IssueDot level={data.level} />
      <SourceHandle />
    </div>
  );
}
