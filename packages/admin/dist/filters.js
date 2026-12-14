/**
 * Additive (AND) filters for an admin table, as data: the filter builder UI reads the fields and operators,
 * the server turns a list of filters into a parameterised WHERE over its own query's output columns.
 *
 * Pure and client-safe (no I/O, no env). Only fields and operators the app declares reach SQL, and every
 * value is a bound parameter: the app's `sql` per field is the only text that is spliced in, and it is the
 * app's own constant.
 */
/**
 * Operators per field type. `date` values are days; `tags` is a text[] column; `stage` is a text[] of the
 * stages reached (a funnel), matched against the field's options.
 */
export const OPS = {
    text: [{ value: "contains", label: "contains" }, { value: "not_contains", label: "doesn’t contain" },
        { value: "is", label: "is" }, { value: "empty", label: "is empty", noValue: true }, { value: "not_empty", label: "is set", noValue: true }],
    number: [{ value: "gt", label: ">" }, { value: "gte", label: "≥" }, { value: "lt", label: "<" }, { value: "eq", label: "=" }],
    date: [{ value: "within", label: "in the last (days)" }, { value: "before", label: "more than (days) ago" }],
    enum: [{ value: "is", label: "is" }, { value: "is_not", label: "is not" }],
    bool: [{ value: "yes", label: "yes", noValue: true }, { value: "no", label: "no", noValue: true }],
    tags: [{ value: "has", label: "has" }, { value: "lacks", label: "doesn’t have" }],
    stage: [{ value: "reached", label: "reached" }, { value: "not_reached", label: "didn’t reach" }],
};
/** At most this many filters reach SQL. */
export const MAX_FILTERS = 12;
/** A new filter on `field`: its first operator and, for a list of options, its first value. */
export function newFilter(fields, field) {
    const def = fields[field];
    if (!def)
        throw new Error(`Unknown filter field: ${field}`);
    return { field, op: OPS[def.type][0].value, value: def.options?.[0]?.value ?? "" };
}
/** A filter that would narrow something: it has a value, or its operator needs none. */
export function isComplete(fields, f) {
    const def = fields[f.field];
    return !!def && (!!f.value || !!OPS[def.type].find((o) => o.value === f.op)?.noValue);
}
/** "Plan is Comped", "Joined in the last (days) 7", for chips and history. */
export function describeFilter(fields, f) {
    const def = fields[f.field];
    if (!def)
        return f.field;
    const op = OPS[def.type].find((o) => o.value === f.op);
    const value = def.options?.find((o) => o.value === f.value)?.label ?? f.value;
    return [def.label, op?.label ?? f.op, op?.noValue ? "" : value].filter(Boolean).join(" ");
}
/**
 * Parse filters from JSON (a query parameter): anything unknown, incomplete or malformed is dropped, values
 * are trimmed to 200 characters, numbers must be finite and options must be the field's own. At most 12.
 */
export function parseFilters(fields, raw) {
    let list;
    try {
        list = JSON.parse(raw ?? "[]");
    }
    catch {
        return [];
    }
    if (!Array.isArray(list))
        return [];
    return list.flatMap((f) => {
        if (!f || typeof f !== "object")
            return [];
        const { field, op, value } = f;
        if (typeof field !== "string" || !Object.hasOwn(fields, field) || typeof op !== "string")
            return [];
        const def = fields[field];
        const known = OPS[def.type].find((o) => o.value === op);
        if (!known)
            return [];
        const v = typeof value === "string" ? value.trim().slice(0, 200) : "";
        if (known.noValue)
            return [{ field, op, value: "" }];
        if (!v)
            return [];
        if ((def.type === "number" || def.type === "date") && !Number.isFinite(Number(v)))
            return [];
        if ((def.type === "enum" || def.type === "stage") && def.options && !def.options.some((o) => o.value === v))
            return [];
        return [{ field, op, value: v }];
    }).slice(0, MAX_FILTERS);
}
/**
 * `and`-joined SQL for the filters (Postgres), binding values from `$<first>` on. Pass the result of
 * `parseFilters`, never raw input. With no filters, `true`.
 */
export function filterSql(fields, filters, first) {
    const params = [];
    const bind = (v) => { params.push(v); return `$${first + params.length - 1}`; };
    const parts = filters.flatMap(({ field, op, value }) => {
        const def = fields[field];
        if (!def)
            return [];
        const col = def.sql;
        switch (op) {
            case "contains": return `strpos(lower(coalesce(${col}, '')), lower(${bind(value)})) > 0`;
            case "not_contains": return `strpos(lower(coalesce(${col}, '')), lower(${bind(value)})) = 0`;
            case "is": return `lower(coalesce(${col}, '')) = lower(${bind(value)})`;
            case "is_not": return `lower(coalesce(${col}, '')) <> lower(${bind(value)})`;
            case "empty": return `coalesce(${col}, '') = ''`;
            case "not_empty": return `coalesce(${col}, '') <> ''`;
            case "gt": return `${col} > ${bind(Number(value))}`;
            case "gte": return `${col} >= ${bind(Number(value))}`;
            case "lt": return `${col} < ${bind(Number(value))}`;
            case "eq": return `${col} = ${bind(Number(value))}`;
            case "within": return `${col} >= now() - make_interval(days => ${bind(Math.round(Number(value)))}::int)`;
            case "before": return `${col} < now() - make_interval(days => ${bind(Math.round(Number(value)))}::int)`;
            case "yes": return `coalesce(${col}, false)`;
            case "no": return `not coalesce(${col}, false)`;
            case "reached": return `${bind(value)} = any(${col})`;
            case "not_reached": return `not (${bind(value)} = any(coalesce(${col}, '{}')))`;
            case "has": return `${bind(value.toLowerCase())} = any(${col})`;
            case "lacks": return `not (${bind(value.toLowerCase())} = any(coalesce(${col}, '{}')))`;
            default: return [];
        }
    });
    return { sql: parts.length ? parts.join(" and ") : "true", params };
}
