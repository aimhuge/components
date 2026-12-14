import { describe, expect, it } from "vitest";
import { record, redo, undo } from "../client/history.js";

describe("history", () => {
  it("undoes and redoes, merging quick repeats of one change", async () => {
    let value = 0;
    const set = (n: number) => { const before = value; value = n; record({ label: "Set", undo: () => { value = before; }, redo: () => { value = n; } }); };
    set(1); set(2); set(3);
    await undo();
    expect(value).toBe(0);
    await redo();
    expect(value).toBe(3);
    await undo();
    record({ label: "Other", undo: () => {}, redo: () => {} });
    await redo(); // the new change cleared what could be redone
    expect(value).toBe(0);
  });
});
