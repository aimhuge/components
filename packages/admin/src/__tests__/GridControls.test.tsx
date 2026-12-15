// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, expect, it, vi } from "vitest";
import { AdminGridPage } from "../client/AdminGridPage.js";
import { MinutesSparkline } from "../users/client.js";

afterEach(() => {
  vi.unstubAllGlobals();
  localStorage.clear();
  history.replaceState(null, "", "/");
});

function grid() {
  vi.stubGlobal("ResizeObserver", class { observe() {} disconnect() {} });
  render(<AdminGridPage<{name: string; minutes: number}> title="Members" resource="members"
    fields={{ minutes: { label: "Practice time", type: "number", sql: "minutes" } }}
    columns={[{ accessorKey: "name", header: "Name" }, { accessorKey: "minutes", header: "Minutes" }]}
    useResourceQuery={() => ({rows: [], total: 0, isLoading: false})} />);
  return userEvent.setup();
}

it("searches hidden columns and preserves their position", async () => {
  history.replaceState(null, "", "/?hide=minutes");
  const user = grid();
  await user.click(screen.getByRole("button", {name: /Columns/}));
  await user.type(screen.getByLabelText("Search columns"), "MIN");
  const matches = screen.getAllByRole("menuitemcheckbox");
  expect(matches).toHaveLength(1);
  await user.click(matches[0]!);
  expect(screen.getAllByRole("columnheader").map(h => h.dataset.col)).toEqual(["name", "minutes"]);
});

it("saves the inline filters and layout as a named view for this resource", async () => {
  history.replaceState(null, "", "/?freeze=1&q=test&sort=minutes+desc");
  const user = grid();
  await user.click(screen.getByRole("button", {name: "Add filter"}));
  await user.click(screen.getByRole("button", {name: "Practice time"}));
  await user.type(screen.getByLabelText("Practice time value"), "5");
  await user.click(screen.getByRole("button", {name: "Views"}));
  await user.type(screen.getByLabelText("View name"), "Retention");
  await user.click(screen.getByRole("button", {name: "Save view"}));
  const params = new URLSearchParams(screen.getByRole("link", {name: "Retention"}).getAttribute("href")!);
  expect(Object.fromEntries(params)).toMatchObject({cols: "name,minutes", hide: "", freeze: "1", q: "test", sort: "minutes desc"});
  expect(JSON.parse(params.get("f")!)).toEqual([{field: "minutes", op: "gt", value: "5"}]);
  expect(localStorage.getItem("aimhuge-admin-views:members")).toContain("Retention");
});

it("shows daily minutes on hover including short sessions and pre-signup days", async () => {
  render(<MinutesSparkline values={[null, 20, 120]} />);
  await userEvent.hover(screen.getByRole("img", {name: /2 practice minutes/}));
  expect(screen.getByRole("tooltip").textContent).toContain("Before signup\nYesterday: <1 min\nToday: 2 min");
});
