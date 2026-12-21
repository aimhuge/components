import type { StepKind } from "../../types.js";
/**
 * The four-choice popover behind every "+". Portaled and fixed-positioned like
 * `SchedulePopover` so the canvas's own transform and overflow can't clip or
 * drag it, and measured from the trigger's rect at open time rather than in an
 * effect.
 */
export declare function StepPicker({ anchor, onPick, onClose, }: {
    anchor: DOMRect;
    onPick: (kind: StepKind) => void;
    onClose: () => void;
}): import("react").ReactPortal | null;
