"use client";

/**
 * Deleting a branch always destroys at least one subtree — `removeStep` can
 * splice ONE side back into the parent slot, never both, because the tree
 * invariant forbids a rejoin. So this asks which side survives instead of
 * silently picking one.
 */
export function BranchDeleteConfirm({
  onConfirm,
  onCancel,
}: {
  onConfirm: (keep?: "yes" | "no") => void;
  onCancel: () => void;
}) {
  return (
    <div className="absolute inset-0 z-20 flex items-center justify-center bg-seq-background/70 backdrop-blur-[2px]">
      <div className="w-[320px] rounded-xl border border-seq-card-border bg-seq-surface-2 p-4 shadow-2xl shadow-black/50">
        <p className="text-sm font-medium text-seq-foreground">Delete this branch?</p>
        <p className="mt-1 text-xs leading-relaxed text-seq-muted">
          One path can be kept and joined back where the branch was. The other is deleted along with
          every step under it.
        </p>
        <div className="mt-3 flex flex-col gap-1.5">
          <button
            type="button"
            onClick={() => onConfirm("yes")}
            className="rounded-lg border border-seq-card-border px-3 py-2 text-left text-xs text-seq-foreground transition-colors hover:border-seq-accent/50 hover:bg-seq-accent/10"
          >
            Keep the <span className="font-mono uppercase tracking-wider">Yes</span> path
          </button>
          <button
            type="button"
            onClick={() => onConfirm("no")}
            className="rounded-lg border border-seq-card-border px-3 py-2 text-left text-xs text-seq-foreground transition-colors hover:border-seq-accent/50 hover:bg-seq-accent/10"
          >
            Keep the <span className="font-mono uppercase tracking-wider">No</span> path
          </button>
          <button
            type="button"
            onClick={() => onConfirm(undefined)}
            className="rounded-lg border border-red-500/30 px-3 py-2 text-left text-xs text-red-400 transition-colors hover:bg-red-500/10"
          >
            Delete both paths
          </button>
        </div>
        <button
          type="button"
          onClick={onCancel}
          className="mt-2 w-full rounded-lg px-3 py-1.5 text-xs text-seq-muted transition-colors hover:text-seq-foreground"
        >
          Cancel
        </button>
      </div>
    </div>
  );
}
