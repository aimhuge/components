import type { SequenceStatus } from "../types.js";

const TONE: Record<SequenceStatus, string> = {
  draft: "border-seq-card-border text-seq-muted",
  active: "border-emerald-400/40 bg-emerald-400/10 text-emerald-300",
  paused: "border-amber-400/40 bg-amber-400/10 text-amber-300",
  archived: "border-seq-card-border text-seq-muted/60",
};

/** Shared by the list rows and the editor header so "active" never means two
 *  different colours on two screens. */
export function StatusPill({ status }: { status: SequenceStatus }) {
  return (
    <span
      className={`rounded-full border px-2 py-0.5 font-mono text-[10px] uppercase tracking-[0.14em] ${TONE[status]}`}
    >
      {status}
    </span>
  );
}
