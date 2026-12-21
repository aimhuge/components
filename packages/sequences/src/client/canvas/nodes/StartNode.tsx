"use client";

import type { Node, NodeProps } from "@xyflow/react";
import { Play } from "lucide-react";
import { describeSendWindow } from "../../../send-window.js";
import { useEditorConfig } from "../../config.js";
import type { StartNodeData } from "../flow-model.js";
import { NodeMeta, NodeShell, SourceHandle } from "./chrome.js";

/** Where every enrollment enters. It isn't a step — selecting it opens the
 *  sequence's own settings — so it reads as the header of the flow, not a card
 *  in it: accent-tinted, no issue dot, no target handle. */
export function StartNode({ data, selected }: NodeProps<Node<StartNodeData, "start">>) {
  const config = useEditorConfig();
  return (
    <NodeShell
      selected={selected}
      // Tinted so it reads as the head of the flow — but the tint must not beat
      // the selected border, or selecting Start looks like nothing happened.
      className={`justify-center !bg-[color-mix(in_oklab,var(--seq-surface-3)_93%,var(--seq-accent))] ${selected ? "" : "!border-seq-accent/45"}`}
    >
      <NodeMeta icon={Play} label="Start" />
      <p className="mt-1 truncate text-[11px] text-seq-foreground">
        {config.startSummary ? (
          config.startSummary({ trigger: data.trigger, fromEmail: data.fromEmail })
        ) : data.fromEmail ? (
          <span className="text-seq-foreground">from {data.fromEmail}</span>
        ) : (
          "Manual enrolment"
        )}
      </p>
      <p className="truncate text-[11px] text-seq-muted">{describeSendWindow(data.sendWindow)}</p>
      {typeof data.enrolled === "number" && (
        <p className="mt-1 truncate font-mono text-[10px] text-seq-muted" title="As of page load">
          {data.enrolled} enrolled · {data.active} active · {data.completed} done
        </p>
      )}
      <SourceHandle />
    </NodeShell>
  );
}
