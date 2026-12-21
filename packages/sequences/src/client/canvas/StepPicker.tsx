"use client";

import { useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { CheckSquare, Clock, Mail, Split } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import type { StepKind } from "../../types.js";

const CHOICES: { kind: StepKind; label: string; hint: string; icon: LucideIcon }[] = [
  { kind: "email", label: "Email", hint: "A template or AI-written touch", icon: Mail },
  { kind: "wait", label: "Wait", hint: "Give them time before the next step", icon: Clock },
  { kind: "task", label: "Task", hint: "A to-do for you, not an email — posts to Slack", icon: CheckSquare },
  { kind: "branch", label: "Branch", hint: "Split on what they did with the deck", icon: Split },
];

const PANEL_WIDTH = 248;
/** Header + one 44px row per choice + the panel's own padding. Measured, not
 *  guessed: it decides whether the popover opens above or below its anchor. */
const PANEL_HEIGHT = 222;

/**
 * The four-choice popover behind every "+". Portaled and fixed-positioned like
 * `SchedulePopover` so the canvas's own transform and overflow can't clip or
 * drag it, and measured from the trigger's rect at open time rather than in an
 * effect.
 */
export function StepPicker({
  anchor,
  onPick,
  onClose,
}: {
  anchor: DOMRect;
  onPick: (kind: StepKind) => void;
  onClose: () => void;
}) {
  const panelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onDown = (e: MouseEvent) => {
      if (panelRef.current?.contains(e.target as Node)) return;
      onClose();
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopImmediatePropagation();
        onClose();
      }
    };
    document.addEventListener("mousedown", onDown, true);
    document.addEventListener("keydown", onKey, true);
    window.addEventListener("resize", onClose);
    return () => {
      document.removeEventListener("mousedown", onDown, true);
      document.removeEventListener("keydown", onKey, true);
      window.removeEventListener("resize", onClose);
    };
  }, [onClose]);

  if (typeof document === "undefined") return null;

  const left = Math.max(8, Math.min(anchor.left + anchor.width / 2 - PANEL_WIDTH / 2, window.innerWidth - PANEL_WIDTH - 8));
  const below = window.innerHeight - anchor.bottom > PANEL_HEIGHT + 16;

  return createPortal(
    <div
      ref={panelRef}
      style={{
        position: "fixed",
        left,
        top: below ? anchor.bottom + 8 : undefined,
        bottom: below ? undefined : window.innerHeight - anchor.top + 8,
        width: PANEL_WIDTH,
        zIndex: 200,
      }}
      className="rounded-xl border border-seq-card-border bg-seq-surface-2 p-1.5 shadow-2xl shadow-black/40"
    >
      <div className="px-2 pb-1 pt-1 font-mono text-[10px] uppercase tracking-[0.14em] text-seq-muted">
        Add step
      </div>
      {CHOICES.map((c) => (
        <button
          key={c.kind}
          type="button"
          onClick={() => onPick(c.kind)}
          className="group flex w-full items-start gap-2.5 rounded-lg px-2 py-2 text-left transition-colors hover:bg-seq-card-border/40"
        >
          <c.icon className="mt-0.5 h-3.5 w-3.5 shrink-0 text-seq-muted transition-colors group-hover:text-seq-accent" />
          <span className="min-w-0">
            <span className="block text-xs font-medium text-seq-foreground">{c.label}</span>
            <span className="block text-[11px] leading-snug text-seq-muted">{c.hint}</span>
          </span>
        </button>
      ))}
    </div>,
    document.body,
  );
}
