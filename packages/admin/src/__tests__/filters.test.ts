import { describe, expect, it } from "vitest";
import { describeFilter, filterSql, isComplete, newFilter, parseFilters, type FilterFields } from "../filters.js";

const FIELDS: FilterFields = {
  email: { label: "Email", type: "text", sql: "email" },
  minutes: { label: "Minutes", type: "number", sql: "minutes" },
  joined: { label: "Joined", type: "date", sql: "joined" },
  plan: { label: "Plan", type: "enum", sql: "plan", options: [{ value: "free", label: "Free" }, { value: "paid", label: "Paid" }] },
  starred: { label: "Starred", type: "bool", sql: "starred" },
  tags: { label: "Tag", type: "tags", sql: "tags" },
  funnel: { label: "Funnel", type: "stage", sql: "funnel", options: [{ value: "signed_up", label: "Signed up" }] },
};

describe("parseFilters", () => {
  it("keeps known, complete filters and drops the rest", () => {
    const raw = JSON.stringify([
      { field: "email", op: "contains", value: " gmail " },
      { field: "nope", op: "contains", value: "x" },
      { field: "email", op: "drop table", value: "x" },
      { field: "minutes", op: "gt", value: "abc" },
      { field: "plan", op: "is", value: "gold" },
      { field: "starred", op: "yes", value: "ignored" },
      { field: "funnel", op: "reached", value: "signed_up" },
      { field: "email", op: "contains", value: "" },
    ]);
    expect(parseFilters(FIELDS, raw)).toEqual([
      { field: "email", op: "contains", value: "gmail" },
      { field: "starred", op: "yes", value: "" },
      { field: "funnel", op: "reached", value: "signed_up" },
    ]);
  });
  it("survives junk and caps the count", () => {
    expect(parseFilters(FIELDS, "{not json")).toEqual([]);
    expect(parseFilters(FIELDS, JSON.stringify({ field: "email" }))).toEqual([]);
    expect(parseFilters(FIELDS, JSON.stringify(Array(20).fill({ field: "starred", op: "yes" })))).toHaveLength(12);
    expect(parseFilters(FIELDS, JSON.stringify([{ field: "__proto__", op: "is", value: "x" }]))).toEqual([]);
  });
});

describe("filterSql", () => {
  it("binds every value from the given index", () => {
    const { sql, params } = filterSql(FIELDS, [
      { field: "email", op: "contains", value: "'; drop table users; --" },
      { field: "minutes", op: "gte", value: "5" },
      { field: "joined", op: "within", value: "7" },
      { field: "tags", op: "has", value: "VIP" },
    ], 4);
    expect(sql).toBe("strpos(lower(coalesce(email, '')), lower($4)) > 0 and minutes >= $5"
      + " and joined >= now() - make_interval(days => $6::int) and $7 = any(tags)");
    expect(params).toEqual(["'; drop table users; --", 5, 7, "vip"]);
  });
  it("is true with no filters", () => {
    expect(filterSql(FIELDS, [], 1)).toEqual({ sql: "true", params: [] });
  });
});

describe("helpers", () => {
  it("starts a filter on a field's first operator and option", () => {
    expect(newFilter(FIELDS, "plan")).toEqual({ field: "plan", op: "is", value: "free" });
    expect(newFilter(FIELDS, "email")).toEqual({ field: "email", op: "contains", value: "" });
  });
  it("describes and completes", () => {
    expect(describeFilter(FIELDS, { field: "plan", op: "is", value: "paid" })).toBe("Plan is Paid");
    expect(describeFilter(FIELDS, { field: "starred", op: "no", value: "" })).toBe("Starred no");
    expect(isComplete(FIELDS, { field: "email", op: "contains", value: "" })).toBe(false);
    expect(isComplete(FIELDS, { field: "starred", op: "yes", value: "" })).toBe(true);
  });
});
