/**
 * The users kit, client half: the cells of a users grid. Each takes plain values and, where it edits, a save
 * function the app writes (its own route, its own auth). Edits are undoable with ⌘Z through the grid's history,
 * and an undo saves the old value back and updates the cell.
 */
"use client";

import { useEffect, useRef, useState, type MouseEvent, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { Mail, Pencil, Star, UserRound, X } from "lucide-react";
import { record } from "../client/history.js";
import { definitions, type DayState, type Stage, type UserMarks } from "./index.js";

const muted = <span className="text-admin-muted">—</span>;

const DAY = {
  before: ["bg-zinc-600/40", "not signed up yet"],
  missed: ["bg-red-500/80", "not active"],
  played: ["bg-emerald-500", "active"],
} as const;

/** 7-day retention: a sparkline-sized strip, oldest first (grey before sign-up, red missed, green active) and n/7. */
export function RetentionStrip({days, streak}: {days: readonly DayState[]; streak?: number}) {
  const lines = days.map((d, i) => `${days.length - 1 - i === 0 ? "today" : `${days.length - 1 - i}d ago`}: ${DAY[d][1]}`);
  const active = days.filter((d) => d === "played").length;
  return <span className="inline-flex items-center gap-1.5 whitespace-nowrap tabular-nums"
    title={[...lines, ...(streak !== undefined ? [`Streak: ${streak}d`] : [])].join("\n")}>
    <span className="inline-flex gap-px" role="img" aria-label={`Last ${days.length} days: ${lines.join(", ")}`}>
      {days.map((d, i) => <span key={i} className={`h-3 w-1.5 rounded-[1px] ${DAY[d][0]}`} />)}
    </span>
    {active}/{days.length}
  </span>;
}

/**
 * Funnel progress: filled up to the furthest stage reached, red to green. A stage passed without its own record
 * is fainter; stages ahead stay grey. Every definition on hover.
 */
export function FunnelStrip({stages, reached, top}: {stages: readonly Stage[]; reached: readonly string[]; top: string | null}) {
  const got = new Set(reached);
  const at = top ? stages.findIndex((s) => s.id === top) : -1;
  const stage = at >= 0 ? stages[at] : undefined;
  return <span className="inline-flex items-center gap-1.5 whitespace-nowrap text-xs" title={definitions(stages, top, got)}>
    <span className="inline-flex gap-px" role="img" aria-label={`Funnel: reached ${stage?.label ?? "nothing"}`}>
      {stages.map((s, i) => <span key={s.id} className={`h-3 w-1.5 rounded-[1px] ${i > at ? "bg-zinc-600/40" : ""}`}
        style={i > at ? undefined : { background: s.color, opacity: got.has(s.id) ? 1 : 0.4 }} />)}
    </span>
    <span style={stage ? { color: stage.color } : undefined}>{stage?.label ?? "—"}</span>
  </span>;
}

/** An enum value as a coloured pill (Activity, a plan status); every definition, the current one marked, on hover. */
export function StageBadge({list, value, extra}: {list: readonly Stage[]; value: string | null; extra?: string}) {
  const s = list.find((x) => x.id === value);
  if (!s) return muted;
  return <span title={[definitions(list, value), extra].filter(Boolean).join("\n\n")}
    className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2 py-0.5 text-[11px] font-medium"
    style={{ color: s.color, background: `color-mix(in srgb, ${s.color} 14%, transparent)` }}>
    <span className="h-1.5 w-1.5 rounded-full" style={{ background: s.color }} />{s.label}
  </span>;
}

/** "5m ago", "17h ago", "3d ago", "2mo ago": one line; the full time on hover. For last seen, joined. */
export function Ago({at}: {at: string | Date | null | undefined}) {
  const [now] = useState(() => Date.now());
  if (!at) return muted;
  const date = new Date(at);
  const s = Math.max(0, (now - date.getTime()) / 1000);
  const text = s < 60 ? "just now" : s < 3600 ? `${Math.floor(s / 60)}m ago` : s < 86_400 ? `${Math.floor(s / 3600)}h ago`
    : s < 30 * 86_400 ? `${Math.floor(s / 86_400)}d ago` : s < 365 * 86_400 ? `${Math.floor(s / (30 * 86_400))}mo ago`
    : `${Math.floor(s / (365 * 86_400))}y ago`;
  return <time dateTime={date.toISOString()} title={date.toLocaleString()} className="whitespace-nowrap tabular-nums text-admin-muted">{text}</time>;
}

/** An instant hover/focus label for an icon button (the browser's own title tooltip is slow and plain). */
export function Tip({label, children}: {label: string; children: ReactNode}) {
  return <span className="group/tip relative inline-flex">
    {children}
    <span role="tooltip" className="pointer-events-none absolute bottom-full left-1/2 z-20 mb-1 -translate-x-1/2 whitespace-nowrap rounded
      border border-admin-border bg-admin-bg px-2 py-1 text-[11px] text-admin-text opacity-0 shadow-lg transition-opacity
      group-hover/tip:opacity-100 group-focus-within/tip:opacity-100">{label}</span>
  </span>;
}

/** The name, with small icon buttons: open their profile (`profileHref`), email them (`onEmail`), and `children` (a `NotePencil`, say). */
export function PersonCell({name, profileHref, email, onEmail, children}: {name: string | null; profileHref?: string | null;
  email?: string | null; onEmail?: () => void; children?: ReactNode}) {
  const icon = "rounded p-1 text-admin-muted hover:bg-admin-surface hover:text-admin-accent";
  return <span className="inline-flex max-w-56 items-center gap-0.5">
    <span className="mr-1 truncate">{name ?? email ?? "—"}</span>
    {profileHref && <Tip label={`Open ${profileHref}`}>
      <a href={profileHref} target="_blank" rel="noreferrer" aria-label={`Open ${name ?? "their"} profile`} className={icon}>
        <UserRound aria-hidden className="h-3.5 w-3.5" />
      </a>
    </Tip>}
    {email && onEmail && <Tip label={`Email ${email}`}>
      <button type="button" onClick={onEmail} aria-label={`Email ${name ?? email}`} className={icon}>
        <Mail aria-hidden className="h-3.5 w-3.5" />
      </button>
    </Tip>}
    {children}
  </span>;
}

/**
 * A pencil for the admin note, to sit in the name cell: hover shows the note, click opens a small editor
 * (Enter or blur saves, Shift+Enter for a new line, Escape cancels). Filled in the accent colour when a note exists.
 */
export function NotePencil({userId, note: initial, save, who = "user"}: {userId: string; note: string; save: SaveMarks; who?: string}) {
  const [note, setNote] = useState(initial);
  const [draft, setDraft] = useState<string | null>(null);
  const [error, setError] = useState(false);
  useMarksSync(userId, (m) => { if (m.note !== undefined) setNote(m.note.trim()); });
  async function commit(value: string) {
    setDraft(null);
    if (value.trim() === note) return;
    const before = note;
    setNote(value.trim());
    try { await saveMarksStep(save, userId, `Edit note on ${who}`, { note: before }, { note: value }); setError(false); }
    catch { setNote(before); setError(true); }
  }
  const [at, setAt] = useState<{ left: number; top: number } | null>(null);
  const open = (e: MouseEvent<HTMLButtonElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    setAt({ left: Math.min(r.left, window.innerWidth - 272), top: r.bottom + 4 });
    setDraft(note);
  };
  return <span className="relative inline-flex">
    <Tip label={error ? "Couldn’t save the note" : note ? note.length > 80 ? `${note.slice(0, 80)}…` : note : "Add a note"}>
      <button type="button" onClick={open} aria-label={note ? `Edit note on ${who}` : `Add a note on ${who}`} title={note || undefined}
        className={`rounded p-1 hover:bg-admin-surface ${error ? "text-admin-error" : note ? "text-admin-accent" : "text-admin-muted hover:text-admin-accent"}`}>
        <Pencil aria-hidden className="h-3.5 w-3.5" fill={note ? "currentColor" : "none"} fillOpacity={note ? 0.25 : 0} />
      </button>
    </Tip>
    {draft !== null && at && createPortal(<textarea autoFocus value={draft} maxLength={2000} rows={3} style={at} aria-label={`Note on ${who}`}
      onChange={(e) => setDraft(e.target.value)} onBlur={() => void commit(draft)}
      onKeyDown={(e) => {
        if (e.key === "Escape") setDraft(null);
        if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); void commit(draft); }
      }}
      className="fixed z-50 w-64 resize-y rounded border border-admin-accent bg-admin-bg px-2 py-1 text-xs text-admin-text shadow-xl focus:outline-none" />, document.body)}
  </span>;
}

/** Saves a user's marks; resolves to the saved values (tags cleaned by the server, say) or nothing. */
export type SaveMarks = (userId: string, change: UserMarks) => Promise<UserMarks | void>;

const MARK_EVENT = "aimhuge-admin-marks";

/** Save a change as an undoable step; undo saves `before` back and tells the user's cells. */
export async function saveMarksStep(save: SaveMarks, userId: string, label: string, before: UserMarks, after: UserMarks) {
  const saved = await save(userId, after);
  // other cells for this user (the pencil and the Note column, say) show it at once
  window.dispatchEvent(new CustomEvent(MARK_EVENT, { detail: { userId, ...after, ...(saved ?? {}) } }));
  const put = async (v: UserMarks) => {
    await save(userId, v);
    window.dispatchEvent(new CustomEvent(MARK_EVENT, { detail: { userId, ...v } }));
  };
  record({ label, undo: () => put(before), redo: () => put(after) });
  return saved;
}

/** Keeps a cell in step when its user's marks change elsewhere: another cell saved, or undo / redo. */
export function useMarksSync(userId: string, apply: (m: UserMarks) => void) {
  const ref = useRef(apply);
  useEffect(() => { ref.current = apply; });
  useEffect(() => {
    const on = (e: Event) => { const d = (e as CustomEvent<UserMarks & { userId: string }>).detail; if (d.userId === userId) ref.current(d); };
    window.addEventListener(MARK_EVENT, on);
    return () => window.removeEventListener(MARK_EVENT, on);
  }, [userId]);
}

/** A star to flag a user. `who` names them in the undo message. */
export function StarCell({userId, starred, save, who = "user"}: {userId: string; starred: boolean; save: SaveMarks; who?: string}) {
  const [on, setOn] = useState(starred);
  useMarksSync(userId, (m) => { if (m.starred !== undefined) setOn(m.starred); });
  return <button type="button" aria-pressed={on} aria-label={on ? "Unstar" : "Star"} title={on ? "Starred" : "Star"}
    onClick={() => { const next = !on; setOn(next);
      saveMarksStep(save, userId, `${next ? "Star" : "Unstar"} ${who}`, { starred: !next }, { starred: next }).catch(() => setOn(!next)); }}
    className={`rounded p-1 ${on ? "text-admin-accent" : "text-admin-muted/50 hover:text-admin-muted"}`}>
    <Star aria-hidden className="h-4 w-4" fill={on ? "currentColor" : "none"} />
  </button>;
}

/** Tag chips with × and "+ tag" (suggesting `known`). */
export function TagsCell({userId, tags: initial, save, known = [], who = "user"}: {userId: string; tags: readonly string[];
  save: SaveMarks; known?: readonly string[]; who?: string}) {
  const [tags, setTags] = useState<string[]>([...initial]);
  const [adding, setAdding] = useState(false);
  const [draft, setDraft] = useState("");
  useMarksSync(userId, (m) => { if (m.tags) setTags(m.tags); });
  const put = (next: string[]) => {
    const before = tags;
    setTags(next);
    saveMarksStep(save, userId, `Change tags on ${who}`, { tags: before }, { tags: next })
      .then((r) => { if (r?.tags) setTags(r.tags); }).catch(() => setTags(before));
  };
  const add = () => {
    const t = draft.trim().toLowerCase();
    setDraft("");
    setAdding(false);
    if (t && !tags.includes(t)) put([...tags, t]);
  };
  const list = `admin-tags-${userId}`;
  return <span className="flex max-w-56 flex-wrap items-center gap-1">
    {tags.map((t) => <span key={t} className="inline-flex items-center gap-0.5 rounded-full bg-admin-accent/15 py-0.5 pl-2 pr-1 text-[11px] text-admin-accent">
      {t}
      <button type="button" aria-label={`Remove tag ${t}`} onClick={() => put(tags.filter((x) => x !== t))}
        className="rounded-full opacity-50 hover:opacity-100"><X aria-hidden className="h-3 w-3" /></button>
    </span>)}
    {adding
      ? <input autoFocus value={draft} list={list} maxLength={32} aria-label="New tag" placeholder="tag"
          onChange={(e) => setDraft(e.target.value)} onBlur={add}
          onKeyDown={(e) => { if (e.key === "Enter") add(); if (e.key === "Escape") { setDraft(""); setAdding(false); } }}
          className="h-6 w-20 rounded border border-admin-accent bg-admin-bg px-1.5 text-[11px] focus:outline-none" />
      : <button type="button" onClick={() => setAdding(true)} className="whitespace-nowrap rounded-full px-1.5 py-0.5 text-[11px] text-admin-muted hover:bg-admin-surface hover:text-admin-text">+ tag</button>}
    {adding && <datalist id={list}>{known.filter((t) => !tags.includes(t)).map((t) => <option key={t} value={t} />)}</datalist>}
  </span>;
}

/** An admin note: click to edit, saves on blur or Enter (Shift+Enter for a new line), Escape cancels. */
export function NoteCell({userId, note: initial, save, who = "user"}: {userId: string; note: string; save: SaveMarks; who?: string}) {
  const [note, setNote] = useState(initial);
  const [draft, setDraft] = useState<string | null>(null);
  const [state, setState] = useState<"idle" | "saving" | "error">("idle");
  useMarksSync(userId, (m) => { if (m.note !== undefined) setNote(m.note.trim()); });
  async function commit(value: string) {
    setDraft(null);
    if (value.trim() === note) return;
    setState("saving");
    try {
      await saveMarksStep(save, userId, `Edit note on ${who}`, { note }, { note: value });
      setNote(value.trim());
      setState("idle");
    } catch { setState("error"); }
  }
  if (draft !== null) return <textarea autoFocus value={draft} maxLength={2000} rows={2} aria-label={`Note on ${who}`}
    onChange={(e) => setDraft(e.target.value)} onBlur={() => void commit(draft)}
    onKeyDown={(e) => {
      if (e.key === "Escape") setDraft(null);
      if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); void commit(draft); }
    }}
    className="w-48 resize-y rounded border border-admin-accent bg-admin-bg px-2 py-1 text-xs text-admin-text focus:outline-none" />;
  return <button type="button" onClick={() => setDraft(note)} title={note || "Add a note"}
    className={`block w-48 truncate rounded px-1 py-1 text-left text-xs hover:bg-admin-surface ${note ? "text-admin-text" : "text-admin-muted"}`}>
    {state === "saving" ? "Saving…" : state === "error" ? <span className="text-admin-error">Couldn’t save, click to retry</span> : note || "+ Note"}
  </button>;
}

/**
 * A modal to email one user: subject and message, prefilled "Hi <name>,". `send` is the app's (its own route,
 * which looks the address up server-side); a rejected promise's message is shown.
 */
export function MailDialog({name, email, from, send, onClose}: {name: string | null; email: string; from?: string;
  send: (mail: { subject: string; body: string }) => Promise<void>; onClose: () => void}) {
  const ref = useRef<HTMLDialogElement>(null);
  const [subject, setSubject] = useState("");
  const [body, setBody] = useState(`Hi ${name ?? "there"},\n\n`);
  const [state, setState] = useState<{ busy?: boolean; error?: string; sent?: boolean }>({});
  useEffect(() => { ref.current?.showModal(); }, []);
  async function go() {
    setState({ busy: true });
    try { await send({ subject, body }); setState({ sent: true }); }
    catch (e) { setState({ error: e instanceof Error && e.message ? e.message : "Couldn’t send. Try again." }); }
  }
  const field = "w-full rounded-md border border-admin-border bg-admin-bg px-3 py-2 text-sm text-admin-text focus:border-admin-accent focus:outline-none";
  return <dialog ref={ref} onClose={onClose} onClick={(e) => { if (e.target === ref.current) ref.current?.close(); }}
    className="m-auto w-[min(36rem,92vw)] rounded-xl border border-admin-border bg-admin-surface p-0 text-admin-text shadow-2xl backdrop:bg-black/60">
    <form method="dialog" className="flex flex-col gap-3 p-5" onSubmit={(e) => { e.preventDefault(); if (!state.sent) void go(); }}>
      <div className="flex items-start justify-between gap-4">
        <div>
          <h2 className="text-base font-semibold">Email {name ?? email}</h2>
          <p className="text-xs text-admin-muted">To {email}{from ? ` · from ${from}` : ""}</p>
        </div>
        <button type="button" aria-label="Close" onClick={() => ref.current?.close()} className="rounded p-1 text-admin-muted hover:text-admin-text">
          <X aria-hidden className="h-4 w-4" />
        </button>
      </div>
      {state.sent
        ? <p className="rounded-md bg-emerald-500/15 px-3 py-3 text-sm text-emerald-300">Sent to {email}.</p>
        : <>
          <input required autoFocus value={subject} onChange={(e) => setSubject(e.target.value)} maxLength={200} placeholder="Subject" aria-label="Subject" className={field} />
          <textarea required value={body} onChange={(e) => setBody(e.target.value)} rows={9} maxLength={10_000} aria-label="Message" className={`${field} resize-y`} />
          {state.error && <p role="alert" className="text-xs text-admin-error">{state.error}</p>}
        </>}
      <div className="flex justify-end gap-2">
        <button type="button" onClick={() => ref.current?.close()} className="rounded-md px-3 py-2 text-sm text-admin-muted hover:text-admin-text">
          {state.sent ? "Done" : "Cancel"}
        </button>
        {!state.sent && <button type="submit" disabled={state.busy || !subject.trim() || !body.trim()}
          className="inline-flex items-center gap-1.5 rounded-md bg-admin-accent px-4 py-2 text-sm font-semibold text-admin-bg disabled:opacity-50">
          <Mail aria-hidden className="h-4 w-4" /> {state.busy ? "Sending…" : "Send"}
        </button>}
      </div>
    </form>
  </dialog>;
}
