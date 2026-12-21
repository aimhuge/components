import type { LucideIcon } from "lucide-react";
import type { IssueLevel } from "../flow-model.js";
export declare function cx(...parts: (string | false | null | undefined)[]): string;
export declare function TargetHandle(): import("react").JSX.Element;
export declare function SourceHandle({ id, left }: {
    id?: string;
    left?: string;
}): import("react").JSX.Element;
/** The card every step shares: quiet by default, ringed in accent when
 *  selected, tinted at the border when the validator has something to say.
 *
 *  Surface-3, not surface-2: a step card sits ON the canvas, and the canvas is
 *  --background (#131316). Against that, surface-2 (#18181c) lands at roughly
 *  1.08:1 — the cards did not read as cards at all. Surface-3 (#22222a) is the
 *  token for "raised", which is exactly what a node on a canvas is. The border
 *  moves off --card-border (#2a2a30) for the same reason: at ~1.5:1 on the old
 *  fill it was doing no work. */
export declare function NodeShell({ selected, level, className, children, }: {
    selected?: boolean;
    level?: IssueLevel;
    className?: string;
    children: React.ReactNode;
}): import("react").JSX.Element;
/** The mono micro-label every node wears: kind, then whatever sits right. */
export declare function NodeMeta({ icon: Icon, label, children, }: {
    icon: LucideIcon;
    label: string;
    children?: React.ReactNode;
}): import("react").JSX.Element;
export declare function IssueDot({ level }: {
    level: IssueLevel;
}): import("react").JSX.Element | null;
export declare function Chip({ tone, children }: {
    tone?: "muted" | "accent";
    children: React.ReactNode;
}): import("react").JSX.Element;
