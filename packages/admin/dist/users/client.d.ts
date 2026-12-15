import { type ReactNode } from "react";
import { type DayState, type Stage, type UserMarks } from "./index.js";
/** Daily seconds, oldest first. Use null for days before signup. */
export declare function MinutesSparkline({ values }: {
    values: readonly (number | null)[];
}): import("react").JSX.Element;
/** 7-day retention: a sparkline-sized strip, oldest first (grey before sign-up, red missed, green active) and n/7. */
export declare function RetentionStrip({ days, streak }: {
    days: readonly DayState[];
    streak?: number;
}): import("react").JSX.Element;
/**
 * Funnel progress: filled up to the furthest stage reached, red to green. A stage passed without its own record
 * is fainter; stages ahead stay grey. Every definition on hover.
 */
export declare function FunnelStrip({ stages, reached, top }: {
    stages: readonly Stage[];
    reached: readonly string[];
    top: string | null;
}): import("react").JSX.Element;
/** An enum value as a coloured pill (Activity, a plan status); every definition, the current one marked, on hover. */
export declare function StageBadge({ list, value, extra }: {
    list: readonly Stage[];
    value: string | null;
    extra?: string;
}): import("react").JSX.Element;
/** "5m ago", "17h ago", "3d ago", "2mo ago": one line; the full time on hover. For last seen, joined. */
export declare function Ago({ at }: {
    at: string | Date | null | undefined;
}): import("react").JSX.Element;
/** An instant hover/focus label for an icon button (the browser's own title tooltip is slow and plain). */
export declare function Tip({ label, children }: {
    label: string;
    children: ReactNode;
}): import("react").JSX.Element;
/** The name, with small icon buttons: open their profile (`profileHref`), email them (`onEmail`), and `children` (a `NotePencil`, say). */
export declare function PersonCell({ name, leading, profileHref, email, onEmail, children }: {
    name: string | null;
    leading?: ReactNode;
    profileHref?: string | null;
    email?: string | null;
    onEmail?: () => void;
    children?: ReactNode;
}): import("react").JSX.Element;
/**
 * A pencil for the admin note, to sit in the name cell: hover shows the note, click opens a small editor
 * (Enter or blur saves, Shift+Enter for a new line, Escape cancels). Filled in the accent colour when a note exists.
 */
export declare function NotePencil({ userId, note: initial, save, who }: {
    userId: string;
    note: string;
    save: SaveMarks;
    who?: string;
}): import("react").JSX.Element;
/** Saves a user's marks; resolves to the saved values (tags cleaned by the server, say) or nothing. */
export type SaveMarks = (userId: string, change: UserMarks) => Promise<UserMarks | void>;
/** Save a change as an undoable step; undo saves `before` back and tells the user's cells. */
export declare function saveMarksStep(save: SaveMarks, userId: string, label: string, before: UserMarks, after: UserMarks): Promise<void | UserMarks>;
/** Keeps a cell in step when its user's marks change elsewhere: another cell saved, or undo / redo. */
export declare function useMarksSync(userId: string, apply: (m: UserMarks) => void): void;
/** A star to flag a user. `who` names them in the undo message. */
export declare function StarCell({ userId, starred, save, who }: {
    userId: string;
    starred: boolean;
    save: SaveMarks;
    who?: string;
}): import("react").JSX.Element;
/** Tag chips with × and "+ tag" (suggesting `known`). */
export declare function TagsCell({ userId, tags: initial, save, known, who }: {
    userId: string;
    tags: readonly string[];
    save: SaveMarks;
    known?: readonly string[];
    who?: string;
}): import("react").JSX.Element;
/** An admin note: click to edit, saves on blur or Enter (Shift+Enter for a new line), Escape cancels. */
export declare function NoteCell({ userId, note: initial, save, who }: {
    userId: string;
    note: string;
    save: SaveMarks;
    who?: string;
}): import("react").JSX.Element;
/**
 * A modal to email one user: subject and message, prefilled "Hi <name>,". `send` is the app's (its own route,
 * which looks the address up server-side); a rejected promise's message is shown.
 */
export declare function MailDialog({ name, email, from, send, onClose }: {
    name: string | null;
    email: string;
    from?: string;
    send: (mail: {
        subject: string;
        body: string;
    }) => Promise<void>;
    onClose: () => void;
}): import("react").JSX.Element;
