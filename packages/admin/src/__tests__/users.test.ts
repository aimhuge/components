import { describe, expect, it } from "vitest";
import { activitySql, cleanTags, definitions, lastSevenDays, marksParams, parseMarks, RETENTION_FUNNEL, spectrum, sqlIds } from "../users/index.js";

describe("users kit", () => {
  it("colours a funnel red to green", () => {
    expect(spectrum(0, 5)).toBe("hsl(0 75% 52%)");
    expect(spectrum(4, 5)).toBe("hsl(130 75% 52%)");
    expect(RETENTION_FUNNEL[0]?.color).toBe("hsl(0 75% 52%)");
  });
  it("marks the current and reached stages in the hover", () => {
    const text = definitions(RETENTION_FUNNEL.slice(0, 3), "active_day", new Set(["signed_up"]));
    expect(text.split("\n")).toEqual([
      "✓ Signed up: They made an account.",
      "▸ First real day: A day of real use (the app's own bar: minutes, actions).",
      "   Returned: They came back on a second, different day.",
    ]);
  });
  it("draws the last seven days", () => {
    expect(lastSevenDays(new Set(["2026-12-10", "2026-12-14"]), "2026-12-09", "2026-12-14"))
      .toEqual(["before", "missed", "played", "missed", "missed", "missed", "played"]);
  });
  it("keeps stage ids safe for SQL", () => {
    expect(sqlIds([{ id: "a" }, { id: "b_2" }])).toBe("array['a','b_2']");
    expect(() => sqlIds([{ id: "x'); drop" }])).toThrow();
    expect(activitySql({ joined: "j", lastDay: "l", beforeWeek: "b", firstThisWeek: "f" })).toContain("then 'resurrected'");
  });
  it("validates marks", () => {
    expect(parseMarks({ starred: true, tags: [" VIP ", "vip", "Two  Words", 3], note: "  hi  " }))
      .toEqual({ starred: true, tags: ["vip", "two words"], note: "hi" });
    expect(parseMarks({ starred: "yes" })).toBeNull();
    expect(cleanTags(Array.from({ length: 30 }, (_, i) => `t${i}`))).toHaveLength(20);
    expect(marksParams("u", { starred: false }, "a")).toEqual(["u", null, false, null, "a"]);
  });
});
