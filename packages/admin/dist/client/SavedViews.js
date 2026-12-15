"use client";
import { jsx as _jsx, jsxs as _jsxs, Fragment as _Fragment } from "react/jsx-runtime";
import { Bookmark, X } from "lucide-react";
import { useState } from "react";
import { colId } from "./columnLayout.js";
function readViews(storageKey) {
    const data = JSON.parse(localStorage.getItem(storageKey) ?? "[]");
    if (!Array.isArray(data))
        throw new Error("Invalid views");
    return data.filter(v => typeof v?.name === "string" && typeof v.params === "string");
}
/** Named views are local to this browser and resource. Pass a storageKey to keep an existing namespace. */
export function SavedViews({ layout, filters, resource, storageKey = `aimhuge-admin-views:${resource}` }) {
    const [open, setOpen] = useState(false);
    const [views, setViews] = useState([]);
    const [name, setName] = useState("");
    const [message, setMessage] = useState("");
    const label = name.trim();
    const matches = (view) => view.name.toLowerCase() === label.toLowerCase();
    function update(change, status) {
        try {
            const next = change(readViews(storageKey));
            localStorage.setItem(storageKey, JSON.stringify(next));
            setViews(next);
            setMessage(status);
            setName("");
        }
        catch {
            setMessage("Couldn’t save changes in this browser.");
        }
    }
    return _jsxs(_Fragment, { children: [_jsxs("button", { type: "button", "aria-expanded": open, onClick: () => {
                    setOpen(!open);
                    setMessage("");
                    try {
                        setViews(readViews(storageKey));
                    }
                    catch {
                        setMessage("Couldn’t read saved views.");
                    }
                }, className: "inline-flex h-9 items-center gap-1.5 rounded-md border border-admin-border bg-admin-surface px-3 text-xs text-admin-muted hover:text-admin-text aria-expanded:border-admin-accent", children: [_jsx(Bookmark, { "aria-hidden": true, className: "size-3.5" }), " Views"] }), open && _jsxs("section", { "aria-label": "Saved views", className: "order-last flex min-w-0 basis-full flex-wrap items-center gap-2 rounded-lg border border-admin-border p-2 text-xs", children: [views.map(view => _jsxs("span", { className: "inline-flex max-w-full items-center rounded-md bg-admin-surface", children: [_jsx("a", { className: "truncate px-2 py-2 text-admin-accent hover:underline", href: `?${new URLSearchParams(view.params)}`, children: view.name }), _jsx("button", { type: "button", "aria-label": `Delete view ${view.name}`, className: "p-2 text-admin-muted hover:text-admin-text", onClick: () => {
                                    if (confirm(`Delete the saved view “${view.name}”?`))
                                        update(all => all.filter(v => v.name !== view.name), "View deleted.");
                                }, children: _jsx(X, { "aria-hidden": true, className: "size-3.5" }) })] }, view.name)), _jsxs("form", { className: "flex min-w-0 flex-wrap items-center gap-2", onSubmit: event => {
                            event.preventDefault();
                            if (!label)
                                return;
                            const params = new URLSearchParams({
                                cols: layout.ordered.map(colId).join(","),
                                hide: [...layout.hidden].join(","),
                                freeze: String(layout.frozen),
                            });
                            if (filters.length)
                                params.set("f", JSON.stringify(filters));
                            const sort = new URLSearchParams(location.search).get("sort");
                            if (sort)
                                params.set("sort", sort);
                            const search = event.currentTarget.closest("[data-resource]")?.querySelector('input[type="search"]')?.value;
                            if (search)
                                params.set("q", search);
                            update(all => [...all.filter(v => !matches(v)), { name: label, params: params.toString() }], `Saved ${label} in this browser.`);
                        }, children: [_jsx("input", { "aria-label": "View name", placeholder: "Name this view", value: name, maxLength: 60, onChange: e => { setName(e.target.value); setMessage(""); }, className: "h-8 min-w-0 rounded border border-admin-border bg-admin-bg px-2" }), _jsx("button", { disabled: !label, className: "rounded bg-admin-accent px-3 py-2 font-semibold text-admin-bg disabled:opacity-50", children: views.some(matches) ? "Update view" : "Save view" })] }), _jsx("span", { role: "status", className: "text-admin-muted", children: message })] })] });
}
