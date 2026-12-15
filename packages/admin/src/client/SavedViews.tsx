"use client";

import { Bookmark, X } from "lucide-react";
import { useState } from "react";
import type { Filter } from "../filters.js";
import { colId, type ColumnLayout } from "./columnLayout.js";

type View = { name: string; params: string };

function readViews(storageKey: string): View[] {
  const data: unknown = JSON.parse(localStorage.getItem(storageKey) ?? "[]");
  if (!Array.isArray(data)) throw new Error("Invalid views");
  return data.filter(v => typeof v?.name === "string" && typeof v.params === "string");
}

/** Named views are local to this browser and resource. Pass a storageKey to keep an existing namespace. */
export function SavedViews<T>({ layout, filters, resource, storageKey = `aimhuge-admin-views:${resource}` }: {
  resource: string;
  storageKey?: string;
  layout: ColumnLayout<T>;
  filters: Filter[];
}) {
  const [open, setOpen] = useState(false);
  const [views, setViews] = useState<View[]>([]);
  const [name, setName] = useState("");
  const [message, setMessage] = useState("");
  const label = name.trim();
  const matches = (view: View) => view.name.toLowerCase() === label.toLowerCase();

  function update(change: (current: View[]) => View[], status: string) {
    try {
      const next = change(readViews(storageKey));
      localStorage.setItem(storageKey, JSON.stringify(next));
      setViews(next);
      setMessage(status);
      setName("");
    } catch {
      setMessage("Couldn’t save changes in this browser.");
    }
  }

  return <>
    <button type="button" aria-expanded={open} onClick={() => {
      setOpen(!open);
      setMessage("");
      try { setViews(readViews(storageKey)); } catch { setMessage("Couldn’t read saved views."); }
    }} className="inline-flex h-9 items-center gap-1.5 rounded-md border border-admin-border bg-admin-surface px-3 text-xs text-admin-muted hover:text-admin-text aria-expanded:border-admin-accent">
      <Bookmark aria-hidden className="size-3.5" /> Views
    </button>
    {open && <section aria-label="Saved views" className="order-last flex min-w-0 basis-full flex-wrap items-center gap-2 rounded-lg border border-admin-border p-2 text-xs">
      {views.map(view => <span key={view.name} className="inline-flex max-w-full items-center rounded-md bg-admin-surface">
        <a className="truncate px-2 py-2 text-admin-accent hover:underline" href={`?${new URLSearchParams(view.params)}`}>{view.name}</a>
        <button type="button" aria-label={`Delete view ${view.name}`} className="p-2 text-admin-muted hover:text-admin-text"
          onClick={() => {
            if (confirm(`Delete the saved view “${view.name}”?`)) update(all => all.filter(v => v.name !== view.name), "View deleted.");
          }}><X aria-hidden className="size-3.5" /></button>
      </span>)}
      <form className="flex min-w-0 flex-wrap items-center gap-2" onSubmit={event => {
        event.preventDefault();
        if (!label) return;
        const params = new URLSearchParams({
          cols: layout.ordered.map(colId).join(","),
          hide: [...layout.hidden].join(","),
          freeze: String(layout.frozen),
        });
        if (filters.length) params.set("f", JSON.stringify(filters));
        const sort = new URLSearchParams(location.search).get("sort");
        if (sort) params.set("sort", sort);
        const search = event.currentTarget.closest("[data-resource]")?.querySelector<HTMLInputElement>('input[type="search"]')?.value;
        if (search) params.set("q", search);
        update(all => [...all.filter(v => !matches(v)), { name: label, params: params.toString() }], `Saved ${label} in this browser.`);
      }}>
        <input aria-label="View name" placeholder="Name this view" value={name} maxLength={60}
          onChange={e => { setName(e.target.value); setMessage(""); }}
          className="h-8 min-w-0 rounded border border-admin-border bg-admin-bg px-2" />
        <button disabled={!label} className="rounded bg-admin-accent px-3 py-2 font-semibold text-admin-bg disabled:opacity-50">
          {views.some(matches) ? "Update view" : "Save view"}
        </button>
      </form>
      <span role="status" className="text-admin-muted">{message}</span>
    </section>}
  </>;
}
