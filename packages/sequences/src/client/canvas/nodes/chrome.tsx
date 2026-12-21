"use client";

import { Handle, Position } from "@xyflow/react";
import type { LucideIcon } from "lucide-react";
import type { IssueLevel } from "../flow-model.js";

export function cx(...parts: (string | false | null | undefined)[]): string {
  return parts.filter(Boolean).join(" ");
}

/**
 * Handles exist only as anchor points — the flow is authored with "+" buttons,
 * never by dragging a wire — so they're collapsed to a pixel and made
 * invisible rather than styled.
 */
const HANDLE = "!h-px !w-px !min-h-0 !min-w-0 !border-0 !bg-transparent !opacity-0";

export function TargetHandle() {
  return <Handle type="target" position={Position.Top} isConnectable={false} className={HANDLE} />;
}

export function SourceHandle({ id, left }: { id?: string; left?: string }) {
  return (
    <Handle
      type="source"
      position={Position.Bottom}
      id={id}
      isConnectable={false}
      className={HANDLE}
      style={left ? { left } : undefined}
    />
  );
}

/** The card every step shares: quiet by default, ringed in accent when
 *  selected, tinted at the border when the validator has something to say.
 *
 *  Surface-3, not surface-2: a step card sits ON the canvas, and the canvas is
 *  --background (#131316). Against that, surface-2 (#18181c) lands at roughly
 *  1.08:1 — the cards did not read as cards at all. Surface-3 (#22222a) is the
 *  token for "raised", which is exactly what a node on a canvas is. The border
 *  moves off --card-border (#2a2a30) for the same reason: at ~1.5:1 on the old
 *  fill it was doing no work. */
export function NodeShell({
  selected,
  level,
  className,
  children,
}: {
  selected?: boolean;
  level?: IssueLevel;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <div
      className={cx(
        "flex h-full w-full cursor-pointer flex-col rounded-xl border bg-seq-surface-3 px-3 py-2 transition-[border-color,box-shadow] duration-150",
        selected
          ? "border-seq-accent shadow-[0_0_0_3px_var(--seq-accent-dim)]"
          : level === "error"
            ? "border-red-500/45 hover:border-red-500/70"
            : level === "warn"
              ? "border-amber-500/40 hover:border-amber-500/70"
              : "border-white/15 hover:border-white/30",
        className,
      )}
    >
      {children}
    </div>
  );
}

/** The mono micro-label every node wears: kind, then whatever sits right. */
export function NodeMeta({
  icon: Icon,
  label,
  children,
}: {
  icon: LucideIcon;
  label: string;
  children?: React.ReactNode;
}) {
  return (
    <div className="flex items-center gap-1.5">
      <Icon className="h-3 w-3 shrink-0 text-seq-muted" strokeWidth={2} />
      <span className="truncate font-mono text-[10px] uppercase tracking-[0.14em] text-seq-muted">{label}</span>
      <span className="ml-auto flex shrink-0 items-center gap-1.5">{children}</span>
    </div>
  );
}

export function IssueDot({ level }: { level: IssueLevel }) {
  if (!level) return null;
  return (
    <span
      title={level === "error" ? "Blocks activation" : "Worth a look"}
      className={cx("h-1.5 w-1.5 rounded-full", level === "error" ? "bg-red-400" : "bg-amber-400")}
    />
  );
}

export function Chip({ tone = "muted", children }: { tone?: "muted" | "accent"; children: React.ReactNode }) {
  return (
    <span
      className={cx(
        "rounded border px-1 py-px font-mono text-[9px] uppercase tracking-[0.12em]",
        tone === "accent" ? "border-seq-accent/40 bg-seq-accent/10 text-seq-accent" : "border-seq-card-border text-seq-muted",
      )}
    >
      {children}
    </span>
  );
}
