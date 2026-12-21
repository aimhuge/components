"use client";

import type { Node, NodeProps } from "@xyflow/react";
import { Mail } from "lucide-react";
import type { EmailStep } from "../../../types.js";
import type { StepNodeData } from "../flow-model.js";
import { Chip, IssueDot, NodeMeta, NodeShell, SourceHandle, TargetHandle } from "./chrome.js";

/**
 * The only node that carries content, so it gets the only two lines of prose on
 * the canvas: what the recipient will see in their inbox list (the subject) and
 * the opening of the body. An AI step can't show either before it renders, so
 * it says so plainly and previews the instructions instead.
 */
export function EmailNode({ data, selected }: NodeProps<Node<StepNodeData, "email">>) {
  const step = data.step as EmailStep;
  const ai = step.mode === "ai";
  const title = ai ? "Written per lead at send time" : step.subject?.trim() || "(no subject)";
  const body = ai ? step.aiInstructions?.trim() || "(no instructions)" : step.body?.trim() || "(empty body)";
  const empty = ai ? !step.aiInstructions?.trim() : !step.subject?.trim();

  return (
    <NodeShell selected={selected} level={data.level}>
      <TargetHandle />
      <NodeMeta icon={Mail} label={data.label}>
        <IssueDot level={data.level} />
        <Chip tone={ai ? "accent" : "muted"}>{ai ? "AI" : "Template"}</Chip>
      </NodeMeta>
      <p
        className={`mt-1.5 truncate text-[13px] font-medium ${
          empty || ai ? "text-seq-muted" : "text-seq-foreground"
        } ${ai ? "italic" : ""}`}
      >
        {title}
      </p>
      <p className="mt-0.5 line-clamp-2 text-[11px] leading-snug text-seq-muted">{body}</p>
      {data.emailStats && (
        <p className="mt-0.5 font-mono text-[10px] text-seq-muted">
          {data.emailStats.sent} sent
          {data.emailStats.failed > 0 && <span className="text-red-400"> · {data.emailStats.failed} failed</span>}
        </p>
      )}
      <SourceHandle />
    </NodeShell>
  );
}
