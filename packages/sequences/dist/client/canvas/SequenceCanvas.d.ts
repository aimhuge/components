import type { Issue } from "../../validate.js";
import type { SequenceNodeStats } from "../../node-stats.js";
import type { BaseCondition, SequenceGraph, SequenceSettings, Slot, StepKind } from "../../types.js";
export interface SequenceCanvasProps {
    graph: SequenceGraph<BaseCondition>;
    settings: SequenceSettings;
    trigger: unknown;
    fromEmail: string | null;
    issues: Issue[];
    selected: string | "start" | null;
    /** Null for a draft sequence — every node renders with no stat line. */
    stats: SequenceNodeStats | null;
    onSelect: (id: string | "start" | null) => void;
    onInsert: (parentId: string | null, slot: Slot, kind: StepKind) => void;
    onRemove: (id: string, keep?: "yes" | "no") => void;
    onUndo: () => void;
}
export declare function SequenceCanvas(props: SequenceCanvasProps): import("react").JSX.Element;
