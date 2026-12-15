"use client";
import { jsx as _jsx, jsxs as _jsxs, Fragment as _Fragment } from "react/jsx-runtime";
import { Filter as FilterIcon, Plus, X } from "lucide-react";
import { MAX_FILTERS, describeFilter, isComplete, newFilter, OPS } from "../filters.js";
import { useState } from "react";
const control = "min-w-0 h-8 rounded border border-admin-border bg-admin-bg px-2 text-xs text-admin-text focus:border-admin-accent focus:outline-none";
/** One filter: field (unless fixed), condition, value. Enter calls `onSubmit`. */
export function FilterRow({ fields, groups, filter, tags = [], onChange, onRemove, fixedField, onSubmit, focus = true }) {
    const field = fields[filter.field];
    if (!field)
        return null;
    const ops = OPS[field.type];
    const op = ops.find((o) => o.value === filter.op) ?? ops[0];
    return _jsxs("div", { className: "flex min-w-0 max-w-full flex-wrap items-center gap-1.5", onKeyDown: (e) => { if (e.key === "Enter" && onSubmit) {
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
const choice = "rounded-md border border-admin-border bg-admin-surface px-2 py-1.5 text-xs hover:border-admin-accent aria-expanded:border-admin-accent aria-pressed:text-admin-accent";
/** Edit AND rules in the search toolbar. Choices take up a full row in normal page flow. */
export function FilterBuilder({ fields, groups = [], filters, setFilters, tags = [] }) {
    const rest = Object.keys(fields).filter(id => !groups.some(g => g.fields.includes(id)));
    const choices = [...groups, ...(rest.length ? [{ label: "Other", fields: rest }] : [])]
        .map(g => ({ ...g, fields: g.fields.filter(id => fields[id]) })).filter(g => g.fields.length);
    const fieldOf = (id) => fields[id];
    const [picker, setPicker] = useState(null);
    const active = picker && filters[picker.index];
    const adding = picker?.index === filters.length;
    const toggle = (index, part) => setPicker(picker?.index === index && picker.part === part ? null : { index, part });
    const replace = (index, filter) => {
        const next = [...filters];
        next[index] = filter;
        setFilters(next);
        setPicker(null);
    };
    const options = active && picker && (picker.part === "condition" ? OPS[fieldOf(active.field).type] : fieldOf(active.field).options);
    return _jsxs(_Fragment, { children: [_jsxs("button", { type: "button", "aria-expanded": adding, disabled: filters.length >= MAX_FILTERS, onClick: () => toggle(filters.length, "field"), className: `${choice} inline-flex h-9 items-center gap-1.5 disabled:opacity-50`, children: [_jsx(FilterIcon, { "aria-hidden": true, className: "size-3.5" }), " Add filter"] }), (filters.length > 0 || picker) && _jsxs("section", { "aria-label": "User filters", onKeyDown: e => { if (e.key === "Escape")
                    setPicker(null); }, className: "order-last flex min-w-0 basis-full flex-col gap-2 rounded-lg border border-admin-border bg-admin-surface/40 p-2", children: [filters.map((filter, i) => {
                        const field = fields[filter.field];
                        if (!field)
                            return null;
                        const op = OPS[field.type].find(o => o.value === filter.op) ?? OPS[field.type][0];
                        const expanded = (part) => picker?.index === i && picker.part === part;
                        return _jsxs("div", { className: "flex min-w-0 items-start gap-1.5", children: [_jsx("span", { className: "w-10 shrink-0 pt-2 text-right text-xs text-admin-muted", children: i ? "and" : "Where" }), _jsxs("div", { className: "flex min-w-0 flex-1 flex-wrap items-center gap-1", children: [_jsx("button", { type: "button", className: `${choice} text-admin-accent`, "aria-expanded": expanded("field"), onClick: () => toggle(i, "field"), children: field.label }), _jsx("button", { type: "button", className: choice, "aria-expanded": expanded("condition"), onClick: () => toggle(i, "condition"), children: op.label }), !op.noValue && (field.options
                                            ? _jsx("button", { type: "button", className: choice, "aria-expanded": expanded("value"), onClick: () => toggle(i, "value"), children: field.options.find(o => o.value === filter.value)?.label ?? filter.value })
                                            : _jsx("input", { "aria-label": `${field.label} value`, value: filter.value, className: `${control} w-28 max-w-full`, type: field.type === "number" || field.type === "date" ? "number" : "text", min: 0, list: field.type === "tags" ? "filter-tags" : undefined, placeholder: field.type === "date" ? "days" : field.type === "tags" ? "tag" : "value", onChange: e => replace(i, { ...filter, value: e.target.value }) }))] }), _jsx("button", { type: "button", "aria-label": `Remove filter ${describeFilter(fields, filter)}`, className: "rounded p-2 text-admin-muted hover:text-admin-text", onClick: () => { setPicker(null); setFilters(filters.filter((_, j) => j !== i)); }, children: _jsx(X, { "aria-hidden": true, className: "size-4" }) })] }, i);
                    }), _jsx("datalist", { id: "filter-tags", children: tags.map(t => _jsx("option", { value: t }, t)) }), picker && _jsxs("div", { className: "flex flex-col gap-2 rounded-md bg-admin-bg p-2", children: [_jsxs("div", { className: "flex items-center justify-between text-xs text-admin-muted", children: [picker.part === "field" ? "Choose a field" : `Choose a ${picker.part}`, _jsx("button", { type: "button", onClick: () => setPicker(null), className: "px-2 py-1 hover:text-admin-text", children: "Cancel" })] }), picker.part === "field" ? choices.map(group => _jsxs("div", { className: "flex flex-wrap items-center gap-1", children: [_jsx("span", { className: "w-full text-xs text-admin-muted sm:w-24", children: group.label }), group.fields.map(id => _jsx("button", { type: "button", className: choice, "aria-pressed": active?.field === id, onClick: () => replace(picker.index, newFilter(fields, id)), children: fields[id].label }, id)), adding && _jsxs("button", { type: "button", className: "inline-flex items-center gap-1 p-1 text-xs text-admin-accent", "aria-label": `Add ${group.label} group`, onClick: () => {
                                            const extra = group.fields.filter(id => !filters.some(f => f.field === id)).map(id => newFilter(fields, id));
                                            setFilters([...filters, ...extra].slice(0, MAX_FILTERS));
                                            setPicker(null);
                                        }, children: [_jsx(Plus, { "aria-hidden": true, className: "size-3" }), " Group"] })] }, group.label)) : active && _jsx("div", { className: "flex flex-wrap gap-1", children: options?.map(o => _jsx("button", { type: "button", className: choice, "aria-pressed": (picker.part === "condition" ? active.op : active.value) === o.value, onClick: () => replace(picker.index, picker.part === "condition" ? { ...active, op: o.value } : { ...active, value: o.value }), children: o.label }, o.value)) })] }), filters.length > 0 && _jsx("button", { type: "button", onClick: () => { setPicker(null); setFilters([]); }, className: "self-end px-2 text-xs text-admin-muted hover:text-admin-text", children: "Clear all" })] })] });
}
/** The active filters as removable chips, under the search bar. */
export function FilterChips({ fields, filters, setFilters }) {
    const complete = (f) => isComplete(fields, f);
    if (!filters.some(complete))
        return null;
    return _jsx("div", { className: "flex flex-wrap items-center gap-1.5", children: filters.map((f, i) => complete(f) && _jsxs("span", { className: "inline-flex items-center gap-1 rounded-full border border-admin-border bg-admin-surface py-0.5 pl-2.5 pr-1 text-xs", children: [describeFilter(fields, f), _jsx("button", { type: "button", "aria-label": `Remove ${describeFilter(fields, f)}`, onClick: () => setFilters(filters.filter((_, j) => j !== i)), className: "rounded-full p-0.5 text-admin-muted hover:text-admin-text", children: _jsx(X, { "aria-hidden": true, className: "h-3 w-3" }) })] }, i)) });
}
