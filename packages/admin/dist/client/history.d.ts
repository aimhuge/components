/**
 * Undo and redo for an admin page: ⌘Z / Ctrl+Z undoes, ⌘⇧Z / Ctrl+Shift+Z (or Ctrl+Y) redoes.
 * Each change records how to reverse and repeat itself: the grid records its own (columns, filters), and the
 * app records its cell edits with `record` (undo saving the old value back). One history per tab, cleared on
 * reload. Typing in a field keeps the browser's own text undo.
 */
export interface Change {
    label: string;
    undo: () => void | Promise<unknown>;
    redo: () => void | Promise<unknown>;
}
/**
 * Record a change the user just made. Ignored while an undo or redo is replaying (it records nothing new).
 * A change with the same label as the one before, within a second (dragging, typing), joins it as one step.
 */
export declare function record(change: Change): void;
export declare const isReplaying: () => boolean;
export declare const undo: () => Promise<void>;
export declare const redo: () => Promise<void>;
/** Listens for the keys (not while typing in a field, which keeps its own text undo) and returns the last message. */
export declare function useUndoKeys(): string | null;
