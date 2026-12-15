/**
 * The users kit, client half: the cells of a users grid. Each takes plain values and, where it edits, a save
 * function the app writes (its own route, its own auth). Edits are undoable with ⌘Z through the grid's history,
 * and an undo saves the old value back and updates the cell.
 */
"use client";
import { jsx as _jsx, jsxs as _jsxs, Fragment as _Fragment } from "react/jsx-runtime";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Mail, Pencil, Star, UserRound, X } from "lucide-react";
import { record } from "../client/history.js";
import { definitions } from "./index.js";
const muted = _jsx("span", { className: "text-admin-muted", children: "\u2014" });
const DAY = {
    before: ["bg-zinc-600/40", "not signed up yet"],
    missed: ["bg-red-500/80", "not active"],
    played: ["bg-emerald-500", "active"],
};
/** Daily seconds, oldest first. Use null for days before signup. */
export function MinutesSparkline({ values }) {
    if (!values.length)
        return muted;
    const seconds = values.map(value => value ?? 0);
    const peak = Math.max(300, ...seconds);
    const points = seconds.flatMap((seconds, i) => values[i] === null ? [] : [
        { x: values.length === 1 ? 75 : 3 + i * 72 / (values.length - 1), y: 21 - 18 * seconds / peak },
    ]);
    const last = points.at(-1);
    const minutes = (seconds) => seconds > 0 && seconds < 60 ? "<1" : String(Math.round(seconds / 60));
    const total = minutes(seconds.reduce((sum, seconds) => sum + seconds, 0));
    const days = seconds.map((seconds, i) => {
        const label = i === values.length - 1 ? "Today" : i === values.length - 2 ? "Yesterday" : `${values.length - 1 - i} days ago`;
        return `${label}: ${values[i] === null ? "Before signup" : minutes(seconds) + " min"}`;
    });
    return _jsx(Tip, { label: days.join("\n"), children: _jsxs("span", { className: "inline-flex items-center gap-2 tabular-nums", role: "img", "aria-label": `${total} practice minutes in ${values.length} days. ${days.join(", ")}`, children: [_jsxs("svg", { width: "78", height: "24", viewBox: "0 0 78 24", "aria-hidden": true, className: total === "0" ? "text-admin-muted" : "text-admin-accent", children: [_jsx("path", { d: "M3 21H75", stroke: "currentColor", opacity: ".18" }), _jsx("polyline", { points: points.map(({ x, y }) => `${x},${y}`).join(" "), fill: "none", stroke: "currentColor", strokeWidth: "2", strokeLinejoin: "round", strokeLinecap: "round" }), last && _jsx("circle", { cx: last.x, cy: last.y, r: "2.5", fill: "currentColor" })] }), total] }) });
}
/** 7-day retention: a sparkline-sized strip, oldest first (grey before sign-up, red missed, green active) and n/7. */
export function RetentionStrip({ days, streak }) {
    const lines = days.map((d, i) => `${days.length - 1 - i === 0 ? "today" : `${days.length - 1 - i}d ago`}: ${DAY[d][1]}`);
    const active = days.filter((d) => d === "played").length;
    return _jsx(Tip, { label: [...lines, ...(streak !== undefined ? [`Streak: ${streak}d`] : [])].join("\n"), children: _jsxs("span", { className: "inline-flex items-center gap-1.5 whitespace-nowrap tabular-nums", children: [_jsx("span", { className: "inline-flex gap-px", role: "img", "aria-label": `Last ${days.length} days: ${lines.join(", ")}`, children: days.map((d, i) => _jsx("span", { className: `h-3 w-1.5 rounded-[1px] ${DAY[d][0]}` }, i)) }), active, "/", days.length] }) });
}
/**
 * Funnel progress: filled up to the furthest stage reached, red to green. A stage passed without its own record
 * is fainter; stages ahead stay grey. Every definition on hover.
 */
export function FunnelStrip({ stages, reached, top }) {
    const got = new Set(reached);
    const at = top ? stages.findIndex((s) => s.id === top) : -1;
    const stage = at >= 0 ? stages[at] : undefined;
    return _jsxs("span", { className: "inline-flex items-center gap-1.5 whitespace-nowrap text-xs", title: definitions(stages, top, got), children: [_jsx("span", { className: "inline-flex gap-px", role: "img", "aria-label": `Funnel: reached ${stage?.label ?? "nothing"}`, children: stages.map((s, i) => _jsx("span", { className: `h-3 w-1.5 rounded-[1px] ${i > at ? "bg-zinc-600/40" : ""}`, style: i > at ? undefined : { background: s.color, opacity: got.has(s.id) ? 1 : 0.4 } }, s.id)) }), _jsx("span", { style: stage ? { color: stage.color } : undefined, children: stage?.label ?? "—" })] });
}
/** An enum value as a coloured pill (Activity, a plan status); every definition, the current one marked, on hover. */
export function StageBadge({ list, value, extra }) {
    const s = list.find((x) => x.id === value);
    if (!s)
        return muted;
    return _jsxs("span", { title: [definitions(list, value), extra].filter(Boolean).join("\n\n"), className: "inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2 py-0.5 text-[11px] font-medium", style: { color: s.color, background: `color-mix(in srgb, ${s.color} 14%, transparent)` }, children: [_jsx("span", { className: "h-1.5 w-1.5 rounded-full", style: { background: s.color } }), s.label] });
}
/** "5m ago", "17h ago", "3d ago", "2mo ago": one line; the full time on hover. For last seen, joined. */
export function Ago({ at }) {
    const [now] = useState(() => Date.now());
    if (!at)
        return muted;
    const date = new Date(at);
    const s = Math.max(0, (now - date.getTime()) / 1000);
    const text = s < 60 ? "just now" : s < 3600 ? `${Math.floor(s / 60)}m ago` : s < 86_400 ? `${Math.floor(s / 3600)}h ago`
        : s < 30 * 86_400 ? `${Math.floor(s / 86_400)}d ago` : s < 365 * 86_400 ? `${Math.floor(s / (30 * 86_400))}mo ago`
            : `${Math.floor(s / (365 * 86_400))}y ago`;
    return _jsx("time", { dateTime: date.toISOString(), title: date.toLocaleString(), className: "whitespace-nowrap tabular-nums text-admin-muted", children: text });
}
/** An instant hover/focus label for an icon button (the browser's own title tooltip is slow and plain). */
export function Tip({ label, children }) {
    const [anchor, setAnchor] = useState(null);
    useEffect(() => {
        if (!anchor)
            return;
        const hide = () => setAnchor(null);
        window.addEventListener("scroll", hide, true);
        window.addEventListener("resize", hide);
        return () => {
            window.removeEventListener("scroll", hide, true);
            window.removeEventListener("resize", hide);
        };
    }, [anchor]);
    const edge = anchor ? Math.min(window.innerWidth / 2, 132) : 0;
    const above = anchor && anchor.top > window.innerHeight - anchor.bottom;
    return _jsxs("span", { className: "inline-flex", onMouseEnter: e => setAnchor(e.currentTarget.getBoundingClientRect()), onMouseLeave: () => setAnchor(null), onFocus: e => setAnchor(e.currentTarget.getBoundingClientRect()), onBlur: () => setAnchor(null), onKeyDown: e => { if (e.key === "Escape")
            setAnchor(null); }, children: [children, anchor && createPortal(_jsx("span", { role: "tooltip", className: "pointer-events-none fixed z-[1000] w-max max-w-[min(16rem,95vw)] -translate-x-1/2 whitespace-pre-line break-words rounded border border-admin-border bg-admin-bg px-2 py-1 text-xs text-admin-text shadow-lg", style: { left: Math.max(edge, Math.min(window.innerWidth - edge, anchor.left + anchor.width / 2)),
                    ...(above ? { bottom: window.innerHeight - anchor.top + 5 } : { top: anchor.bottom + 5 }) }, children: label }), document.body)] });
}
/** The name, with small icon buttons: open their profile (`profileHref`), email them (`onEmail`), and `children` (a `NotePencil`, say). */
export function PersonCell({ name, leading, profileHref, email, onEmail, children }) {
    const icon = "rounded p-1 text-admin-muted hover:bg-admin-surface hover:text-admin-accent";
    return _jsxs("span", { className: "inline-flex max-w-56 items-center gap-0.5", children: [leading, _jsx("span", { className: "mr-1 truncate", children: name ?? email ?? "—" }), profileHref && _jsx(Tip, { label: `Open ${profileHref}`, children: _jsx("a", { href: profileHref, target: "_blank", rel: "noreferrer", "aria-label": `Open ${name ?? "their"} profile`, className: icon, children: _jsx(UserRound, { "aria-hidden": true, className: "h-3.5 w-3.5" }) }) }), email && onEmail && _jsx(Tip, { label: `Email ${email}`, children: _jsx("button", { type: "button", onClick: onEmail, "aria-label": `Email ${name ?? email}`, className: icon, children: _jsx(Mail, { "aria-hidden": true, className: "h-3.5 w-3.5" }) }) }), children] });
}
/**
 * A pencil for the admin note, to sit in the name cell: hover shows the note, click opens a small editor
 * (Enter or blur saves, Shift+Enter for a new line, Escape cancels). Filled in the accent colour when a note exists.
 */
export function NotePencil({ userId, note: initial, save, who = "user" }) {
    const [note, setNote] = useState(initial);
    const [draft, setDraft] = useState(null);
    const [error, setError] = useState(false);
    useMarksSync(userId, (m) => { if (m.note !== undefined)
        setNote(m.note.trim()); });
    async function commit(value) {
        setDraft(null);
        if (value.trim() === note)
            return;
        const before = note;
        setNote(value.trim());
        try {
            await saveMarksStep(save, userId, `Edit note on ${who}`, { note: before }, { note: value });
            setError(false);
        }
        catch {
            setNote(before);
            setError(true);
        }
    }
    const [at, setAt] = useState(null);
    const open = (e) => {
        const r = e.currentTarget.getBoundingClientRect();
        setAt({ left: Math.min(r.left, window.innerWidth - 272), top: r.bottom + 4 });
        setDraft(note);
    };
    return _jsxs("span", { className: "relative inline-flex", children: [_jsx(Tip, { label: error ? "Couldn’t save the note" : note ? note.length > 80 ? `${note.slice(0, 80)}…` : note : "Add a note", children: _jsx("button", { type: "button", onClick: open, "aria-label": note ? `Edit note on ${who}` : `Add a note on ${who}`, title: note || undefined, className: `rounded p-1 hover:bg-admin-surface ${error ? "text-admin-error" : note ? "text-admin-accent" : "text-admin-muted hover:text-admin-accent"}`, children: _jsx(Pencil, { "aria-hidden": true, className: "h-3.5 w-3.5", fill: note ? "currentColor" : "none", fillOpacity: note ? 0.25 : 0 }) }) }), draft !== null && at && createPortal(_jsx("textarea", { autoFocus: true, value: draft, maxLength: 2000, rows: 3, style: at, "aria-label": `Note on ${who}`, onChange: (e) => setDraft(e.target.value), onBlur: () => void commit(draft), onKeyDown: (e) => {
                    if (e.key === "Escape")
                        setDraft(null);
                    if (e.key === "Enter" && !e.shiftKey) {
                        e.preventDefault();
                        void commit(draft);
                    }
                }, className: "fixed z-50 w-64 resize-y rounded border border-admin-accent bg-admin-bg px-2 py-1 text-xs text-admin-text shadow-xl focus:outline-none" }), document.body)] });
}
const MARK_EVENT = "aimhuge-admin-marks";
/** Save a change as an undoable step; undo saves `before` back and tells the user's cells. */
export async function saveMarksStep(save, userId, label, before, after) {
    const saved = await save(userId, after);
    // other cells for this user (the pencil and the Note column, say) show it at once
    window.dispatchEvent(new CustomEvent(MARK_EVENT, { detail: { userId, ...after, ...(saved ?? {}) } }));
    const put = async (v) => {
        await save(userId, v);
        window.dispatchEvent(new CustomEvent(MARK_EVENT, { detail: { userId, ...v } }));
    };
    record({ label, undo: () => put(before), redo: () => put(after) });
    return saved;
}
/** Keeps a cell in step when its user's marks change elsewhere: another cell saved, or undo / redo. */
export function useMarksSync(userId, apply) {
    const ref = useRef(apply);
    useEffect(() => { ref.current = apply; });
    useEffect(() => {
        const on = (e) => { const d = e.detail; if (d.userId === userId)
            ref.current(d); };
        window.addEventListener(MARK_EVENT, on);
        return () => window.removeEventListener(MARK_EVENT, on);
    }, [userId]);
}
/** A star to flag a user. `who` names them in the undo message. */
export function StarCell({ userId, starred, save, who = "user" }) {
    const [on, setOn] = useState(starred);
    useMarksSync(userId, (m) => { if (m.starred !== undefined)
        setOn(m.starred); });
    return _jsx("button", { type: "button", "aria-pressed": on, "aria-label": on ? "Unstar" : "Star", title: on ? "Starred" : "Star", onClick: () => {
            const next = !on;
            setOn(next);
            saveMarksStep(save, userId, `${next ? "Star" : "Unstar"} ${who}`, { starred: !next }, { starred: next }).catch(() => setOn(!next));
        }, className: `rounded p-1 ${on ? "text-admin-accent" : "text-admin-muted/50 hover:text-admin-muted"}`, children: _jsx(Star, { "aria-hidden": true, className: "h-4 w-4", fill: on ? "currentColor" : "none" }) });
}
/** Tag chips with × and "+ tag" (suggesting `known`). */
export function TagsCell({ userId, tags: initial, save, known = [], who = "user" }) {
    const [tags, setTags] = useState([...initial]);
    const [adding, setAdding] = useState(false);
    const [draft, setDraft] = useState("");
    useMarksSync(userId, (m) => { if (m.tags)
        setTags(m.tags); });
    const put = (next) => {
        const before = tags;
        setTags(next);
        saveMarksStep(save, userId, `Change tags on ${who}`, { tags: before }, { tags: next })
            .then((r) => { if (r?.tags)
            setTags(r.tags); }).catch(() => setTags(before));
    };
    const add = () => {
        const t = draft.trim().toLowerCase();
        setDraft("");
        setAdding(false);
        if (t && !tags.includes(t))
            put([...tags, t]);
    };
    const list = `admin-tags-${userId}`;
    return _jsxs("span", { className: "flex max-w-56 flex-wrap items-center gap-1", children: [tags.map((t) => _jsxs("span", { className: "inline-flex items-center gap-0.5 rounded-full bg-admin-accent/15 py-0.5 pl-2 pr-1 text-[11px] text-admin-accent", children: [t, _jsx("button", { type: "button", "aria-label": `Remove tag ${t}`, onClick: () => put(tags.filter((x) => x !== t)), className: "rounded-full opacity-50 hover:opacity-100", children: _jsx(X, { "aria-hidden": true, className: "h-3 w-3" }) })] }, t)), adding
                ? _jsx("input", { autoFocus: true, value: draft, list: list, maxLength: 32, "aria-label": "New tag", placeholder: "tag", onChange: (e) => setDraft(e.target.value), onBlur: add, onKeyDown: (e) => { if (e.key === "Enter")
                        add(); if (e.key === "Escape") {
                        setDraft("");
                        setAdding(false);
                    } }, className: "h-6 w-20 rounded border border-admin-accent bg-admin-bg px-1.5 text-[11px] focus:outline-none" })
                : _jsx("button", { type: "button", onClick: () => setAdding(true), className: "whitespace-nowrap rounded-full px-1.5 py-0.5 text-[11px] text-admin-muted hover:bg-admin-surface hover:text-admin-text", children: "+ tag" }), adding && _jsx("datalist", { id: list, children: known.filter((t) => !tags.includes(t)).map((t) => _jsx("option", { value: t }, t)) })] });
}
/** An admin note: click to edit, saves on blur or Enter (Shift+Enter for a new line), Escape cancels. */
export function NoteCell({ userId, note: initial, save, who = "user" }) {
    const [note, setNote] = useState(initial);
    const [draft, setDraft] = useState(null);
    const [state, setState] = useState("idle");
    useMarksSync(userId, (m) => { if (m.note !== undefined)
        setNote(m.note.trim()); });
    async function commit(value) {
        setDraft(null);
        if (value.trim() === note)
            return;
        setState("saving");
        try {
            await saveMarksStep(save, userId, `Edit note on ${who}`, { note }, { note: value });
            setNote(value.trim());
            setState("idle");
        }
        catch {
            setState("error");
        }
    }
    if (draft !== null)
        return _jsx("textarea", { autoFocus: true, value: draft, maxLength: 2000, rows: 2, "aria-label": `Note on ${who}`, onChange: (e) => setDraft(e.target.value), onBlur: () => void commit(draft), onKeyDown: (e) => {
                if (e.key === "Escape")
                    setDraft(null);
                if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    void commit(draft);
                }
            }, className: "w-48 resize-y rounded border border-admin-accent bg-admin-bg px-2 py-1 text-xs text-admin-text focus:outline-none" });
    return _jsx("button", { type: "button", onClick: () => setDraft(note), title: note || "Add a note", className: `block w-48 truncate rounded px-1 py-1 text-left text-xs hover:bg-admin-surface ${note ? "text-admin-text" : "text-admin-muted"}`, children: state === "saving" ? "Saving…" : state === "error" ? _jsx("span", { className: "text-admin-error", children: "Couldn\u2019t save, click to retry" }) : note || "+ Note" });
}
/**
 * A modal to email one user: subject and message, prefilled "Hi <name>,". `send` is the app's (its own route,
 * which looks the address up server-side); a rejected promise's message is shown.
 */
export function MailDialog({ name, email, from, send, onClose }) {
    const ref = useRef(null);
    const [subject, setSubject] = useState("");
    const [body, setBody] = useState(`Hi ${name ?? "there"},\n\n`);
    const [state, setState] = useState({});
    useEffect(() => { ref.current?.showModal(); }, []);
    async function go() {
        setState({ busy: true });
        try {
            await send({ subject, body });
            setState({ sent: true });
        }
        catch (e) {
            setState({ error: e instanceof Error && e.message ? e.message : "Couldn’t send. Try again." });
        }
    }
    const field = "w-full rounded-md border border-admin-border bg-admin-bg px-3 py-2 text-sm text-admin-text focus:border-admin-accent focus:outline-none";
    return _jsx("dialog", { ref: ref, onClose: onClose, onClick: (e) => { if (e.target === ref.current)
            ref.current?.close(); }, className: "m-auto w-[min(36rem,92vw)] rounded-xl border border-admin-border bg-admin-surface p-0 text-admin-text shadow-2xl backdrop:bg-black/60", children: _jsxs("form", { method: "dialog", className: "flex flex-col gap-3 p-5", onSubmit: (e) => { e.preventDefault(); if (!state.sent)
                void go(); }, children: [_jsxs("div", { className: "flex items-start justify-between gap-4", children: [_jsxs("div", { children: [_jsxs("h2", { className: "text-base font-semibold", children: ["Email ", name ?? email] }), _jsxs("p", { className: "text-xs text-admin-muted", children: ["To ", email, from ? ` · from ${from}` : ""] })] }), _jsx("button", { type: "button", "aria-label": "Close", onClick: () => ref.current?.close(), className: "rounded p-1 text-admin-muted hover:text-admin-text", children: _jsx(X, { "aria-hidden": true, className: "h-4 w-4" }) })] }), state.sent
                    ? _jsxs("p", { className: "rounded-md bg-emerald-500/15 px-3 py-3 text-sm text-emerald-300", children: ["Sent to ", email, "."] })
                    : _jsxs(_Fragment, { children: [_jsx("input", { required: true, autoFocus: true, value: subject, onChange: (e) => setSubject(e.target.value), maxLength: 200, placeholder: "Subject", "aria-label": "Subject", className: field }), _jsx("textarea", { required: true, value: body, onChange: (e) => setBody(e.target.value), rows: 9, maxLength: 10_000, "aria-label": "Message", className: `${field} resize-y` }), state.error && _jsx("p", { role: "alert", className: "text-xs text-admin-error", children: state.error })] }), _jsxs("div", { className: "flex justify-end gap-2", children: [_jsx("button", { type: "button", onClick: () => ref.current?.close(), className: "rounded-md px-3 py-2 text-sm text-admin-muted hover:text-admin-text", children: state.sent ? "Done" : "Cancel" }), !state.sent && _jsxs("button", { type: "submit", disabled: state.busy || !subject.trim() || !body.trim(), className: "inline-flex items-center gap-1.5 rounded-md bg-admin-accent px-4 py-2 text-sm font-semibold text-admin-bg disabled:opacity-50", children: [_jsx(Mail, { "aria-hidden": true, className: "h-4 w-4" }), " ", state.busy ? "Sending…" : "Send"] })] })] }) });
}
