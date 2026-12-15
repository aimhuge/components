"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { Check, Columns3, GripVertical, Lock, Search } from "lucide-react";
import type { FieldGroup } from "../filters.js";
import { colId, colLabel, type ColumnLayout } from "./columnLayout.js";

/** A button with a popover that closes on outside click or Escape. */
export function Popover({label, children, width = "w-56"}: {label: ReactNode; children: ReactNode; width?: string}) {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent | KeyboardEvent) => {
      if (e instanceof KeyboardEvent ? e.key === "Escape" : !box.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", close);
    return () => { document.removeEventListener("mousedown", close); document.removeEventListener("keydown", close); };
  }, [open]);
  return <div ref={box} className="relative">
    <button type="button" aria-expanded={open} onClick={() => setOpen(!open)}
      className={`inline-flex h-9 items-center gap-1.5 rounded-md border px-3 text-xs hover:text-admin-text
        ${open ? "border-admin-accent text-admin-text" : "border-admin-border text-admin-muted"} bg-admin-surface`}>
      {label}
    </button>
    {open && <div className={`absolute left-0 z-30 mt-1 ${width} rounded-md border border-admin-border bg-admin-surface p-1.5 shadow-2xl`}>
      {children}
    </div>}
  </div>;
}

/** The frozen-columns divider: drag it between rows (or use its arrows) to pin more or fewer columns. */
function FreezeDivider({count, max, onDragStart, onDragEnd, set}: {count: number; max: number; onDragStart: () => void;
  onDragEnd: () => void; set: (n: number) => void}) {
  return <li draggable onDragStart={(e) => { onDragStart(); e.dataTransfer.effectAllowed = "move"; }} onDragEnd={onDragEnd}
    title="Drag to choose how many columns stay pinned on the left"
    className="group/freeze my-1 flex cursor-row-resize items-center gap-1.5 px-1 text-[10px] uppercase tracking-wide text-admin-accent">
    <Lock aria-hidden className="h-3 w-3 shrink-0" />
    <span className="h-0.5 flex-1 rounded bg-admin-accent/70 group-hover/freeze:bg-admin-accent" />
    <span className="whitespace-nowrap">{count ? `${count} frozen` : "None frozen"}</span>
    <button type="button" aria-label="Freeze one fewer column" disabled={count === 0} onClick={() => set(count - 1)}
      className="px-0.5 text-admin-muted hover:text-admin-text disabled:opacity-30">↑</button>
    <button type="button" aria-label="Freeze one more column" disabled={count >= max} onClick={() => set(count + 1)}
      className="px-0.5 text-admin-muted hover:text-admin-text disabled:opacity-30">↓</button>
  </li>;
}

/**
 * The Columns menu: group chips (show or hide a whole group; frozen columns stay), drag or ↑↓ to reorder, tick to
 * show, and the freeze divider. `groups` give each column a group; a column in none shows under "Other".
 */
export function ColumnsControl<T>({layout, groups = []}: {layout: ColumnLayout<T>; groups?: FieldGroup[]}) {
  const { ordered, hidden } = layout;
  return <Popover width="w-64" label={<><Columns3 aria-hidden className="h-3.5 w-3.5" /> Columns
    <span className="tabular-nums">{ordered.length - hidden.size}/{ordered.length}</span></>}>
    <ColumnPicker groups={groups} layout={layout} />
  </Popover>;
}

function ColumnPicker<T>({layout, groups = []}: {layout: ColumnLayout<T>; groups?: FieldGroup[]}) {
  const [search, setSearch] = useState("");
  const query = search.trim().toLowerCase();
  const [dragging, setDragging] = useState<string | null>(null);
  const { ordered, hidden, frozen } = layout;
  const divider = <FreezeDivider key="freeze" count={frozen} max={ordered.length} set={layout.setFrozen}
    onDragStart={() => setDragging("\u0000freeze")} onDragEnd={() => setDragging(null)} />;
  const matches = ordered.filter(c => `${colLabel(c)} ${colId(c)}`.toLowerCase().includes(query));
  return <>
    <label className="relative mb-2 block">
      <Search aria-hidden className="pointer-events-none absolute left-2 top-2 size-4 text-admin-muted" />
      <input type="search" autoFocus aria-label="Search columns" placeholder="Search columns…"
        value={search} onChange={e => setSearch(e.target.value)}
        className="h-8 w-full rounded border border-admin-border bg-admin-bg pl-7 pr-2 text-xs text-admin-text focus:border-admin-accent focus:outline-none" />
    </label>
    {!query && <>
      <div className="flex flex-wrap gap-1 px-1 pb-2">
        {groups.length > 0 && [...groups, { label: "Other", columns: ordered.map(colId).filter((id) => !groups.some((g) => g.columns?.includes(id))) }]
          .map((g) => ({ label: g.label, ids: (g.columns ?? []).filter((id) => ordered.some((c) => colId(c) === id)) }))
          .filter((g) => g.ids.length).map((g) => {
            const shown = g.ids.filter((id) => !hidden.has(id)).length;
            // frozen columns always stay shown, so "all on" is judged on the rest of the group
            const pinned = ordered.slice(0, frozen).map(colId);
            const all = g.ids.filter((id) => !pinned.includes(id)).every((id) => !hidden.has(id));
            return <button key={g.label} type="button" onClick={() => layout.showMany(g.ids, !all)}
              title={all ? `Hide ${g.label} columns (frozen ones stay)` : `Show all ${g.label} columns`}
              className={`rounded-full border px-2 py-0.5 text-[11px] ${all ? "border-admin-accent bg-admin-accent/15 text-admin-accent"
                : shown ? "border-admin-accent/50 text-admin-text" : "border-admin-border text-admin-muted"} hover:border-admin-accent`}>
              {g.label} <span className="tabular-nums opacity-70">{shown}/{g.ids.length}</span>
            </button>;
          })}
      </div>
      <p className="px-2 pb-1 text-[11px] text-admin-muted">Drag to reorder, tick to show. Columns above the line stay pinned.</p>
    </>}
    {!matches.length && <p role="status" className="px-2 py-1 text-xs text-admin-muted">No matching columns</p>}
    <ul className="max-h-[45dvh] overflow-y-auto">
      {!query && frozen === 0 && divider}
      {matches.flatMap((c, i) => {
        const id = colId(c);
        const on = !hidden.has(id);
        return [<li key={id} draggable={!query} onDragStart={(e) => { setDragging(id); e.dataTransfer.effectAllowed = "move"; }}
          onDragOver={(e) => {
            e.preventDefault();
            if (dragging === "\u0000freeze") {
              // over the top half of a row: the line goes above it; bottom half: below it
              const box = e.currentTarget.getBoundingClientRect();
              const n = e.clientY < box.top + box.height / 2 ? i : i + 1;
              if (n !== frozen) layout.setFrozen(n);
            } else if (dragging && dragging !== id) layout.move(dragging, i);
          }}
          onDragEnd={() => setDragging(null)}
          className={`flex items-center gap-1 rounded ${dragging === id ? "bg-admin-bg opacity-60" : "hover:bg-admin-bg"}`}>
          {!query && <GripVertical aria-hidden className="h-3.5 w-3.5 shrink-0 cursor-grab text-admin-muted" />}
          <button type="button" role="menuitemcheckbox" aria-checked={on} onClick={() => layout.toggle(id)}
            className="flex flex-1 items-center gap-2 py-1.5 pr-2 text-left text-xs text-admin-text">
            <span className={`flex h-3.5 w-3.5 items-center justify-center rounded-sm border
              ${on ? "border-admin-accent bg-admin-accent text-admin-bg" : "border-admin-border"}`}>
              {on && <Check aria-hidden className="h-3 w-3" />}
            </span>
            {colLabel(c)}
          </button>
          {!query && <span className="flex pr-1">
            <button type="button" aria-label={`Move ${colLabel(c)} up`} disabled={i === 0} onClick={() => layout.move(id, i - 1)}
              className="px-1 text-admin-muted hover:text-admin-text disabled:opacity-30">↑</button>
            <button type="button" aria-label={`Move ${colLabel(c)} down`} disabled={i === ordered.length - 1}
              onClick={() => layout.move(id, i + 1)} className="px-1 text-admin-muted hover:text-admin-text disabled:opacity-30">↓</button>
          </span>}
        </li>, ...(!query && i + 1 === frozen ? [divider] : [])];
      })}
    </ul>
    {!query && <button type="button" onClick={layout.reset} className="mt-1 w-full rounded px-2 py-1 text-left text-xs text-admin-muted hover:text-admin-text">
      Reset to default
    </button>}
  </>;
}
