"use client";

import { useEffect, useState } from "react";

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

const past: Change[] = [];
const future: Change[] = [];
let replaying = false;
const listeners = new Set<(message: string) => void>();
const say = (message: string) => listeners.forEach((l) => l(message));

let lastAt = 0;

/**
 * Record a change the user just made. Ignored while an undo or redo is replaying (it records nothing new).
 * A change with the same label as the one before, within a second (dragging, typing), joins it as one step.
 */
export function record(change: Change) {
  if (replaying) return;
  const now = Date.now();
  const prev = past[past.length - 1];
  if (prev && prev.label === change.label && now - lastAt < 1000 && !future.length) {
    past[past.length - 1] = { label: prev.label, undo: prev.undo, redo: change.redo };
    lastAt = now;
    return;
  }
  lastAt = now;
  past.push(change);
  if (past.length > 100) past.shift();
  future.length = 0;
}

export const isReplaying = () => replaying;

async function replay(from: Change[], to: Change[], dir: "undo" | "redo") {
  const change = from.pop();
  if (!change) return say(dir === "undo" ? "Nothing to undo" : "Nothing to redo");
  replaying = true;
  try {
    await change[dir]();
    to.push(change);
    say(`${dir === "undo" ? "Undid" : "Redid"}: ${change.label}`);
  } catch {
    from.push(change);
    say(`Couldn’t ${dir}: ${change.label}`);
  } finally {
    replaying = false;
  }
}

export const undo = () => replay(past, future, "undo");
export const redo = () => replay(future, past, "redo");

/** Listens for the keys (not while typing in a field, which keeps its own text undo) and returns the last message. */
export function useUndoKeys() {
  const [message, setMessage] = useState<string | null>(null);
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    const show = (m: string) => { setMessage(m); clearTimeout(timer); timer = setTimeout(() => setMessage(null), 2500); };
    listeners.add(show);
    const onKey = (e: KeyboardEvent) => {
      if (!(e.metaKey || e.ctrlKey) || e.altKey) return;
      if ((e.target as HTMLElement | null)?.closest?.("input, textarea, select, [contenteditable=true]")) return;
      const k = e.key.toLowerCase();
      if (k === "z" && !e.shiftKey) { e.preventDefault(); void undo(); }
      else if ((k === "z" && e.shiftKey) || (k === "y" && e.ctrlKey)) { e.preventDefault(); void redo(); }
    };
    window.addEventListener("keydown", onKey);
    return () => { listeners.delete(show); window.removeEventListener("keydown", onKey); clearTimeout(timer); };
  }, []);
  return message;
}
