"use client";
import { jsx as _jsx, jsxs as _jsxs, Fragment as _Fragment } from "react/jsx-runtime";
import { Filter as FilterIcon, Plus, X } from "lucide-react";
import { describeFilter, isComplete, newFilter, OPS } from "../filters.js";
import { Popover } from "./ColumnsControl.js";
const control = "h-8 rounded border border-admin-border bg-admin-bg px-2 text-xs text-admin-text focus:border-admin-accent focus:outline-none";
/** One filter: field (unless fixed), condition, value. Enter calls `onSubmit`. */
export function FilterRow({ fields, groups, filter, tags = [], onChange, onRemove, fixedField, onSubmit, focus = true }) {
    const field = fields[filter.field];
    if (!field)
        return null;
    const ops = OPS[field.type];
    const op = ops.find((o) => o.value === filter.op) ?? ops[0];
    return _jsxs("div", { className: "flex items-center gap-1.5", onKeyDown: (e) => { if (e.key === "Enter" && onSubmit) {
            e.preventDefault();
            onSubmit();
        } }, children: [!fixedField && _jsx("select", { "aria-label": "Field", value: filter.field, className: control, onChange: (e) => onChange(newFilter(fields, e.target.value)), children: _jsx(FieldOptions, { fields: fields, groups: groups }) }), _jsx("select", { "aria-label": "Condition", value: op.value, className: control, onChange: (e) => onChange({ ...filter, op: e.target.value }), children: ops.map((o) => _jsx("option", { value: o.value, children: o.label }, o.value)) }), !op.noValue && (field.options
                ? _jsx("select", { autoFocus: focus, "aria-label": "Value", value: filter.value, className: control, onChange: (e) => onChange({ ...filter, value: e.target.value }), children: field.options.map((o) => _jsx("option", { value: o.value, children: o.label }, o.value)) })
                : _jsx("input", { autoFocus: focus, "aria-label": "Value", value: filter.value, list: field.type === "tags" ? "admin-known-tags" : undefined, type: field.type === "number" || field.type === "date" ? "number" : "text", min: 0, placeholder: field.type === "date" ? "days" : field.type === "tags" ? "tag" : "value", className: `${control} w-32`, onChange: (e) => onChange({ ...filter, value: e.target.value }) })), onRemove && _jsx("button", { type: "button", "aria-label": `Remove filter ${describeFilter(fields, filter)}`, onClick: onRemove, className: "rounded p-1 text-admin-muted hover:bg-admin-bg hover:text-admin-text", children: _jsx(X, { "aria-hidden": true, className: "h-3.5 w-3.5" }) }), _jsx("datalist", { id: "admin-known-tags", children: tags.map((t) => _jsx("option", { value: t }, t)) })] });
}
/** Every filter field as <option>s, in their groups (fields in no group come last, under "Other"). */
function FieldOptions({ fields, groups = [] }) {
    const rest = Object.keys(fields).filter((id) => !groups.some((g) => g.fields.includes(id)));
    if (!groups.length)
        return _jsx(_Fragment, { children: rest.map((id) => _jsx("option", { value: id, children: fields[id]?.label }, id)) });
    return _jsx(_Fragment, { children: [...groups, ...(rest.length ? [{ label: "Other", fields: rest }] : [])].map((g) => _jsx("optgroup", { label: g.label, children: g.fields.filter((id) => fields[id]).map((id) => _jsx("option", { value: id, children: fields[id]?.label }, id)) }, g.label)) });
}
/** Filters that all have to match (AND). Edited here; the table applies them as they change. */
export function FilterBuilder({ fields, groups = [], filters, setFilters, tags = [] }) {
    // a new row starts on the first field with no value, which narrows nothing until it is filled in
    const first = groups[0]?.fields.find((id) => fields[id]) ?? Object.keys(fields)[0] ?? "";
    const add = () => setFilters([...filters, newFilter(fields, first)]);
    return _jsx(Popover, { width: "w-[30rem]", label: _jsxs(_Fragment, { children: [_jsx(FilterIcon, { "aria-hidden": true, className: "h-3.5 w-3.5" }), " Filter", filters.length > 0 && _jsx("span", { className: "rounded-full bg-admin-accent px-1.5 text-[10px] font-semibold text-admin-bg", children: filters.length })] }), children: _jsxs("div", { className: "flex flex-col gap-1.5 p-1", children: [filters.length === 0 && _jsxs("div", { className: "flex items-center gap-1.5", children: [_jsx("span", { className: "w-9 shrink-0 text-right text-[11px] text-admin-muted", children: "Where" }), _jsxs("select", { autoFocus: true, "aria-label": "Field", value: "", className: control, onChange: (e) => {
                                setFilters([newFilter(fields, e.target.value)]);
                            }, children: [_jsx("option", { value: "", disabled: true, children: "Choose a field\u2026" }), _jsx(FieldOptions, { fields: fields, groups: groups })] })] }), filters.map((f, i) => _jsxs("div", { className: "flex items-center gap-1.5", children: [_jsx("span", { className: "w-9 shrink-0 text-right text-[11px] text-admin-muted", children: i === 0 ? "Where" : "and" }), _jsx(FilterRow, { fields: fields, groups: groups, filter: f, tags: tags, onChange: (next) => setFilters(filters.map((x, j) => j === i ? next : x)), onRemove: () => setFilters(filters.filter((_, j) => j !== i)) })] }, i)), _jsxs("div", { className: "flex items-center justify-between pt-1", children: [filters.length > 0 && _jsxs("button", { type: "button", onClick: add, className: "inline-flex items-center gap-1 rounded px-2 py-1 text-xs text-admin-accent hover:bg-admin-bg", children: [_jsx(Plus, { "aria-hidden": true, className: "h-3.5 w-3.5" }), " Add filter"] }), groups.length > 0 && _jsxs("select", { "aria-label": "Add a group of filters", value: "", className: `${control} ml-auto mr-1 text-admin-muted`, onChange: (e) => {
                                const group = groups.find((g) => g.label === e.target.value);
                                if (group)
                                    setFilters([...filters, ...group.fields.filter((id) => fields[id] && !filters.some((f) => f.field === id))
                                            .map((id) => newFilter(fields, id))]);
                            }, children: [_jsx("option", { value: "", disabled: true, children: "Add a group\u2026" }), groups.map((g) => _jsxs("option", { value: g.label, children: [g.label, " (", g.fields.length, ")"] }, g.label))] }), filters.length > 0 && _jsx("button", { type: "button", onClick: () => setFilters([]), className: "rounded px-2 py-1 text-xs text-admin-muted hover:text-admin-text", children: "Clear all" })] })] }) });
}
/** The active filters as removable chips, under the search bar. */
export function FilterChips({ fields, filters, setFilters }) {
    const complete = (f) => isComplete(fields, f);
    if (!filters.some(complete))
        return null;
    return _jsx("div", { className: "flex flex-wrap items-center gap-1.5", children: filters.map((f, i) => complete(f) && _jsxs("span", { className: "inline-flex items-center gap-1 rounded-full border border-admin-border bg-admin-surface py-0.5 pl-2.5 pr-1 text-xs", children: [describeFilter(fields, f), _jsx("button", { type: "button", "aria-label": `Remove ${describeFilter(fields, f)}`, onClick: () => setFilters(filters.filter((_, j) => j !== i)), className: "rounded-full p-0.5 text-admin-muted hover:text-admin-text", children: _jsx(X, { "aria-hidden": true, className: "h-3 w-3" }) })] }, i)) });
}
