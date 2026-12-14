// The filters and groups of a users grid. Pure: the page imports it for the filter UI, the API route for SQL.
import type { FieldGroup, FilterFields } from "@aimhuge/admin/filters";
import { ACTIVITY, RETENTION_FUNNEL } from "@aimhuge/admin/users";

export const USER_FIELDS: FilterFields = {
  starred: { label: "Starred", type: "bool", sql: "starred" },
  tags: { label: "Tag", type: "tags", sql: "tags" },
  name: { label: "Name", type: "text", sql: "name" },
  email: { label: "Email", type: "text", sql: "email" },
  note: { label: "Note", type: "text", sql: "note" },
  activity: { label: "Activity", type: "enum", sql: "activity", options: ACTIVITY.map((s) => ({ value: s.id, label: s.label })) },
  funnel: { label: "Funnel", type: "stage", sql: "funnel", options: RETENTION_FUNNEL.map((s) => ({ value: s.id, label: s.label })) },
  joined: { label: "Joined", type: "date", sql: "joined" },
  lastSeen: { label: "Last seen", type: "date", sql: `"lastSeen"` },
  activeDays: { label: "Active days", type: "number", sql: `"activeDays"` },
  source: { label: "Source", type: "text", sql: "source" },
};

export const USER_GROUPS: FieldGroup[] = [
  { label: "Person", fields: ["starred", "tags", "name", "email", "note"], columns: ["starred", "name", "email", "tags", "note"] },
  { label: "Lifecycle", fields: ["funnel", "activity"], columns: ["funnel", "activity"] },
  { label: "Engagement", fields: ["joined", "lastSeen", "activeDays"], columns: ["joined", "lastSeen", "week", "activeDays"] },
  { label: "Acquisition", fields: ["source"], columns: ["source"] },
];
