/**
 * `<AdminGridPage>`: `<AdminTablePage>` grown into a spreadsheet-style admin grid. On top of search, sort and
 * paging it adds:
 *
 *   - additive (AND) filters, grouped, inline field and condition buttons, and a quick filter on every header;
 *   - a Columns menu: group chips, drag or ↑↓ to reorder, tick to show, a freeze divider;
 *   - headers you drag to reorder, a grip on the frozen edge you drag to pin more or fewer columns;
 *   - a right-click menu on every header: Hide (H), quick filter (F), sort (A/D), move (L/R), freeze (P);
 *   - ⌘Z / ⇧⌘Z undo and redo for all of it (and for the app's own edits, through `record`);
 *   - the whole view in the address (`?cols=&hide=&freeze=&f=&sort=&q=`), and the layout in localStorage.
 *
 * The app still owns the rows: `useResourceQuery` gets the page arguments plus `filters`, the JSON of the
 * applied filters, which the server reads with `parseFilters` + `filterSql` (`@aimhuge/admin/filters`).
 * Needs `@aimhuge/admin/admin.css` for the frozen columns and drag handles.
 */
"use client";
import { jsx as _jsx, Fragment as _Fragment, jsxs as _jsxs } from "react/jsx-runtime";
import { createContext, useContext, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { parseFilters } from "../filters.js";
import { AdminTablePage } from "./AdminTablePage.js";
import { setUrlParams, useColumnLayout } from "./columnLayout.js";
import { ColumnsControl } from "./ColumnsControl.js";
import { SavedViews } from "./SavedViews.js";
import { FilterBuilder } from "./FilterBuilder.js";
import { HeaderMenu } from "./HeaderMenu.js";
import { record, useUndoKeys } from "./history.js";
import { useTableHeaderControls } from "./useTableHeaderControls.js";
const GridFilters = createContext("[]");
const fromUrl = (param, fallback) => new URLSearchParams(location.search).get(param) ?? fallback;
const noop = () => () => { };
/** Renders on the client only: the view comes from the address and localStorage, which the server can't see. */
export function AdminGridPage(props) {
    const mounted = useSyncExternalStore(noop, () => true, () => false);
    return mounted ? _jsx(Grid, { ...props }) : null;
}
function Grid({ title, resource, session, columns, useResourceQuery, fields = {}, groups = [], columnField, defaultFrozen = 0, initialSort = "createdAt desc", itemsPerPage, searchPlaceholder, tags = [], extras, savedViews = true, banner, className, }) {
    const layout = useColumnLayout(resource, columns, { defaultFrozen });
    const [menu, setMenu] = useState(null);
    const [closeMenu] = useState(() => () => setMenu(null));
    useTableHeaderControls(resource, layout, setMenu);
    // filters start from ?f=, apply 350 ms after the last edit, and every applied change is written back and undoable
    const [filters, setFilters] = useState(() => parseFilters(fields, fromUrl("f", "[]")));
    const [applied, setApplied] = useState(() => JSON.stringify(filters));
    useEffect(() => {
        const t = setTimeout(() => setApplied(JSON.stringify(filters)), 350);
        return () => clearTimeout(t);
    }, [filters]);
    const lastApplied = useRef(applied);
    useEffect(() => {
        const before = lastApplied.current;
        if (before === applied)
            return;
        lastApplied.current = applied;
        setUrlParams({ f: applied === "[]" ? "" : applied });
        const put = (v) => { lastApplied.current = v; setFilters(JSON.parse(v)); setApplied(v); setUrlParams({ f: v === "[]" ? "" : v }); };
        record({ label: "Change filters", undo: () => put(before), redo: () => put(applied) });
    }, [applied]);
    const message = useUndoKeys();
    const [startSort] = useState(() => fromUrl("sort", initialSort));
    const [startSearch] = useState(() => fromUrl("q", ""));
    // the query hook can't take extra arguments from AdminTablePage, so the filters ride in on context
    const [useQuery] = useState(() => function useGridQuery(args) {
        return useResourceQuery({ ...args, filters: useContext(GridFilters) });
    });
    const hasFields = Object.keys(fields).length > 0;
    return _jsxs(GridFilters.Provider, { value: applied, children: [_jsx(AdminTablePage, { title: title, resource: resource, session: session, banner: banner, className: className, columns: layout.visible, useResourceQuery: useQuery, itemsPerPage: itemsPerPage, initialSort: startSort, initialSearch: startSearch, searchPlaceholder: searchPlaceholder, onQueryChange: ({ sort, searchTerm }) => setUrlParams({ sort: sort === initialSort ? "" : sort, q: searchTerm }), searchExtras: _jsxs(_Fragment, { children: [hasFields && _jsx(FilterBuilder, { fields: fields, groups: groups, filters: filters, setFilters: setFilters, tags: tags }), _jsx(ColumnsControl, { layout: layout, groups: groups }), savedViews && _jsx(SavedViews, { resource: resource, storageKey: typeof savedViews === "string" ? savedViews : undefined, layout: layout, filters: filters }), extras] }) }), menu && _jsx(HeaderMenu, { resource: resource, at: menu, layout: layout, fields: fields, columnField: columnField, tags: tags, onClose: closeMenu, addFilter: (f) => setFilters((prev) => [...prev, f]) }, `${menu.id}:${menu.x}:${menu.y}`), message && _jsxs("p", { role: "status", className: "fixed bottom-4 left-1/2 z-50 -translate-x-1/2 rounded-full border border-admin-border bg-admin-surface px-4 py-2 text-xs text-admin-text shadow-xl", children: [message, " ", _jsx("span", { className: "text-admin-muted", children: "\u00B7 \u2318Z undo \u00B7 \u21E7\u2318Z redo" })] })] });
}
