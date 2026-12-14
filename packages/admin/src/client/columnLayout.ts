"use client";

import { useSyncExternalStore } from "react";
import type { ColumnDef } from "@tanstack/react-table";
import { record } from "./history.js";

/** A column's id: its `id`, else its `accessorKey`. */
export const colId = <T,>(c: ColumnDef<T>) => c.id ?? String((c as { accessorKey?: string }).accessorKey);
/** A column's label: its string header, else its id. */
export const colLabel = <T,>(c: ColumnDef<T>) => typeof c.header === "string" ? c.header : colId(c);

/** Tell every URL-backed value on the page that the address changed. */
const URL_EVENT = "aimhuge-admin-url";

/** Set (or with "" remove) query parameters on the current address without a navigation or a history entry. */
export function setUrlParams(params: Record<string, string>) {
  const url = new URL(location.href);
  for (const [k, v] of Object.entries(params)) { if (v) url.searchParams.set(k, v); else url.searchParams.delete(k); }
  if (url.href === location.href) return;
  history.replaceState(history.state, "", url);
  window.dispatchEvent(new Event(URL_EVENT));
}

/**
 * A string kept in the page's address (`param`), so a copied link opens the same view, and remembered in this
 * browser's localStorage (`key`) for the next visit without one. The address wins when it has the param.
 * Server render sees "".
 */
function useStored(key: string, param: string): [string, (v: string) => void] {
  const value = useSyncExternalStore(
    (on) => {
      window.addEventListener("storage", on); window.addEventListener(URL_EVENT, on); window.addEventListener("popstate", on);
      return () => { window.removeEventListener("storage", on); window.removeEventListener(URL_EVENT, on); window.removeEventListener("popstate", on); };
    },
    () => new URLSearchParams(location.search).get(param) ?? localStorage.getItem(key) ?? "",
    () => "",
  );
  const set = (v: string) => {
    localStorage.setItem(key, v);
    setUrlParams({ [param]: v });
    window.dispatchEvent(new StorageEvent("storage", { key }));
  };
  return [value, set];
}

export interface ColumnLayoutOptions {
  /** Leading columns frozen until someone changes it. Default 0. */
  defaultFrozen?: number;
  /** Query parameter names for the order, hidden columns and frozen count (one grid per page uses the defaults). */
  params?: { order?: string; hidden?: string; frozen?: string };
}

/**
 * Column order, visibility and how many leading columns are frozen. Kept in the address (`?cols=&hide=&freeze=`)
 * so a copied link opens the same view, and in localStorage (per `table`) for the next visit. Every change is
 * one undoable step. Frozen columns stay pinned on the left (`useTableHeaderControls`).
 */
export function useColumnLayout<T>(table: string, columns: ColumnDef<T>[], options: ColumnLayoutOptions = {}) {
  const { defaultFrozen = 0, params = {} } = options;
  const [rawOrder, setOrderRaw] = useStored(`aimhuge-admin-order:${table}`, params.order ?? "cols");
  const [rawHidden, setHiddenRaw] = useStored(`aimhuge-admin-hidden:${table}`, params.hidden ?? "hide");
  const [rawFrozen, setFrozenRaw] = useStored(`aimhuge-admin-frozen:${table}`, params.frozen ?? "freeze");
  // every layout change is one undoable step (history.ts): it puts back all three values as they were
  const raw = { order: rawOrder, hidden: rawHidden, frozen: rawFrozen };
  const restore = (v: typeof raw) => { setOrderRaw(v.order); setHiddenRaw(v.hidden); setFrozenRaw(v.frozen); };
  const step = (label: string, next: Partial<typeof raw>) => {
    const after = { ...raw, ...next };
    if (after.order === raw.order && after.hidden === raw.hidden && after.frozen === raw.frozen) return;
    const before = raw;
    restore(after);
    record({ label, undo: () => restore(before), redo: () => restore(after) });
  };
  const setOrder = (v: string, label = "Move column") => step(label, { order: v });
  const setHidden = (v: string, label = "Show or hide columns") => step(label, { hidden: v });
  const setFrozen = (v: string) => step("Change frozen columns", { frozen: v });
  const ids = columns.map(colId);
  const saved = rawOrder ? rawOrder.split(",").filter((id) => ids.includes(id)) : [];
  const order = [...saved, ...ids.filter((id) => !saved.includes(id))];
  const hidden = new Set(rawHidden ? rawHidden.split(",") : []);
  const byId = new Map(columns.map((c) => [colId(c), c]));
  const shown = order.filter((id) => !hidden.has(id));
  /** Frozen counts columns in menu order, so a hidden one inside the frozen part just isn't drawn. */
  const frozen = Math.min(rawFrozen === null || rawFrozen === "" ? defaultFrozen : Number(rawFrozen) || 0, order.length);
  return {
    ordered: order.map((id) => byId.get(id)!),
    visible: shown.map((id) => byId.get(id)!),
    hidden,
    frozen,
    /** How many of the visible columns are frozen. */
    frozenVisible: order.slice(0, frozen).filter((id) => !hidden.has(id)).length,
    setFrozen(n: number) { setFrozen(String(Math.max(0, Math.min(n, order.length)))); },
    /** Pin the first `n` visible columns (hidden ones in between come along). */
    setFrozenVisible(n: number) {
      let k = n <= 0 ? 0 : order.indexOf(shown[Math.min(n, shown.length) - 1] ?? "") + 1;
      // hidden columns already in the frozen part stay frozen, so showing them again puts them back there
      while (k < frozen && hidden.has(order[k] ?? "")) k++;
      setFrozen(String(k));
    },
    /** Show or hide several columns at once (a group); keeps at least one column. */
    showMany(list: string[], on: boolean) {
      const next = new Set(hidden);
      // hiding a group leaves its frozen columns showing
      const pinned = order.slice(0, frozen);
      for (const id of list) if (order.includes(id)) { if (on) next.delete(id); else if (!pinned.includes(id)) next.add(id); }
      if (next.size >= order.length) return;
      setHidden([...next].join(","));
    },
    toggle(id: string) {
      const next = new Set(hidden);
      if (next.has(id)) next.delete(id);
      else if (order.length - next.size > 1) next.add(id); // keep one column
      setHidden([...next].join(","));
    },
    move(id: string, to: number) {
      const next = order.filter((x) => x !== id);
      next.splice(to, 0, id);
      setOrder(next.join(","));
    },
    reset() { step("Reset columns", { order: "", hidden: "", frozen: "" }); },
  };
}


export type ColumnLayout<T> = ReturnType<typeof useColumnLayout<T>>;
