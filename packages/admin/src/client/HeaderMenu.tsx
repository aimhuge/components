"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, EyeOff, Lock, LockOpen } from "lucide-react";
import { newFilter, type Filter, type FilterFields } from "../filters.js";
import { colId, colLabel, type ColumnLayout } from "./columnLayout.js";
import { columnDescription } from "./AdminTablePage.js";
import { FilterRow } from "./FilterBuilder.js";
import type { HeaderMenuAt } from "./useTableHeaderControls.js";

const menuItem = "flex w-full items-center gap-2 rounded px-2 py-1.5 text-left text-xs text-admin-text hover:bg-admin-bg disabled:opacity-40";
const Key = ({k}: {k: string}) => <kbd className="ml-auto rounded border border-admin-border px-1 font-mono text-[10px] text-admin-muted">{k}</kbd>;

/**
 * Right-click on a column header: quick filter, hide, sort, move, freeze. Single keys work while it's open
 * (not while typing in the quick filter). Moving keeps it open and it follows its column, so L or R can be
 * tapped again and again.
 */
export function HeaderMenu<T>({resource, at, layout, fields, columnField = {}, addFilter, tags = [], onClose}: {
  resource: string; at: HeaderMenuAt; layout: ColumnLayout<T>; fields: FilterFields;
  /** The filter field behind each column id, for the quick filter. A column without one gets none. */
  columnField?: Record<string, string>;
  addFilter: (f: Filter) => void; tags?: string[]; onClose: () => void}) {
  const box = useRef<HTMLDivElement>(null);
  const field = columnField[at.id] ?? (fields[at.id] ? at.id : undefined);
  const [quick, setQuick] = useState<Filter | null>(field && fields[field] ? newFilter(fields, field) : null);
  const ids = layout.ordered.map(colId);
  const index = ids.indexOf(at.id);
  const visibleIndex = layout.visible.map(colId).indexOf(at.id);
  const lastFrozen = visibleIndex >= 0 && visibleIndex === layout.frozenVisible - 1;
  const column = layout.ordered[index];
  const th = () => document.querySelector(`[data-resource="${resource}"] thead th[data-col="${at.id}"]`) as HTMLElement | null;
  const sortable = !!th()?.querySelector("button[aria-sort]");
  // the table owns its sort: click its header until it points the way asked (a new column starts descending)
  const sort = (dir: "ascending" | "descending") => {
    const step = (left: number) => {
      const b = th()?.querySelector("button[aria-sort]") as HTMLButtonElement | null;
      if (!b || b.getAttribute("aria-sort") === dir || !left) return;
      b.click();
      setTimeout(() => step(left - 1), 30);
    };
    step(3);
    onClose();
  };
  const act = {
    hide: () => { if (layout.visible.length > 1) { layout.toggle(at.id); onClose(); } },
    freeze: () => { layout.setFrozenVisible(lastFrozen ? 0 : visibleIndex + 1); onClose(); },
    left: () => { if (index > 0) layout.move(at.id, index - 1); },
    right: () => { if (index < ids.length - 1) layout.move(at.id, index + 1); },
    apply: () => { if (quick) { addFilter(quick); onClose(); } },
  };
  const actRef = useRef({ act, sort, sortable });
  useEffect(() => { actRef.current = { act, sort, sortable }; });

  // keys and closing, on the window so they work wherever focus is
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") return onClose();
      if ((e.target as HTMLElement | null)?.closest?.("input, select, textarea") || e.metaKey || e.ctrlKey || e.altKey) return;
      const { act: a, sort: srt, sortable: canSort } = actRef.current;
      const run = ({ a: () => canSort && srt("ascending"), d: () => canSort && srt("descending"),
        f: () => (box.current?.querySelector("[aria-label=Value], [aria-label=Condition]") as HTMLElement | null)?.focus(),
        h: a.hide, p: a.freeze, l: a.left, r: a.right } as Record<string, (() => void) | undefined>)[e.key.toLowerCase()];
      if (run) { e.preventDefault(); e.stopPropagation(); run(); }
    };
    const onDown = (e: MouseEvent) => { if (!box.current?.contains(e.target as Node)) onClose(); };
    window.addEventListener("keydown", onKey, true);
    document.addEventListener("mousedown", onDown);
    return () => { window.removeEventListener("keydown", onKey, true); document.removeEventListener("mousedown", onDown); };
  }, [onClose]);

  // sit under the column's header, following it when it moves (and the table scrolls to keep it in view)
  useLayoutEffect(() => {
    const place = () => {
      const el = box.current;
      const h = th();
      if (!el) return;
      const r = h?.getBoundingClientRect();
      const x = r ? r.left : at.x;
      const y = r ? r.bottom + 4 : at.y;
      el.style.left = `${Math.max(8, Math.min(x, window.innerWidth - el.offsetWidth - 8))}px`;
      el.style.top = `${Math.max(8, Math.min(y, window.innerHeight - el.offsetHeight - 8))}px`;
    };
    th()?.scrollIntoView({ block: "nearest", inline: "nearest" });
    place();
    const t = setTimeout(place, 40); // after the pins re-apply
    return () => clearTimeout(t);
  });

  return <div ref={box} role="menu" aria-label={`${column ? colLabel(column) : at.id} column`} style={{ left: at.x, top: at.y }}
    className="fixed z-50 w-72 rounded-md border border-admin-border bg-admin-surface p-1 shadow-xl">
    <p className="px-2 pb-1 pt-0.5 text-[11px] font-semibold uppercase tracking-wide text-admin-muted">{column ? colLabel(column) : at.id}</p>
    {column && columnDescription(column) && <p className="max-w-full whitespace-pre-line px-2 pb-1 text-[11px] leading-snug text-admin-muted/90">
      {columnDescription(column)}</p>}
    <hr className="my-1 border-admin-border" />
    <button type="button" role="menuitem" className={menuItem} disabled={layout.visible.length <= 1} onClick={act.hide}>
      <EyeOff className="h-3.5 w-3.5" aria-hidden />Hide column<Key k="H" /></button>
    <hr className="my-1 border-admin-border" />
    {quick && <div className="px-2 py-1">
      <p className="flex pb-1 text-[11px] text-admin-muted">Quick filter: {fields[quick.field]?.label}<Key k="F" /></p>
      <div className="flex flex-wrap items-center gap-1.5">
        <FilterRow fields={fields} fixedField focus={false} filter={quick} tags={tags} onChange={setQuick} onSubmit={act.apply} />
        <button type="button" onClick={act.apply} className="h-8 rounded bg-admin-accent px-2.5 text-xs font-semibold text-admin-bg">Filter</button>
      </div>
    </div>}
    {quick && <hr className="my-1 border-admin-border" />}
    {sortable && <>
      <button type="button" role="menuitem" className={menuItem} onClick={() => sort("ascending")}><ArrowUp className="h-3.5 w-3.5" aria-hidden />Sort ascending<Key k="A" /></button>
      <button type="button" role="menuitem" className={menuItem} onClick={() => sort("descending")}><ArrowDown className="h-3.5 w-3.5" aria-hidden />Sort descending<Key k="D" /></button>
    </>}
    <hr className="my-1 border-admin-border" />
    <button type="button" role="menuitem" className={menuItem} disabled={index <= 0} onClick={act.left}>
      <ArrowLeft className="h-3.5 w-3.5" aria-hidden />Move left<Key k="L" /></button>
    <button type="button" role="menuitem" className={menuItem} disabled={index >= ids.length - 1} onClick={act.right}>
      <ArrowRight className="h-3.5 w-3.5" aria-hidden />Move right<Key k="R" /></button>
    <hr className="my-1 border-admin-border" />
    <button type="button" role="menuitem" className={menuItem} onClick={act.freeze}>
      {lastFrozen ? <><LockOpen className="h-3.5 w-3.5" aria-hidden />Unfreeze columns</>
        : <><Lock className="h-3.5 w-3.5" aria-hidden />Freeze up to this column</>}<Key k="P" /></button>
  </div>;
}

