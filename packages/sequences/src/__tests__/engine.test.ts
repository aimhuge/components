import { describe, expect, it } from "vitest";
import {
  advanceEnrollment,
  anchorTime,
  conditionKinds,
  createMergeFields,
  BASE_MERGE_FIELDS,
  emptyCounters,
  graphUsesCondition,
  insertAfter,
  mayReenroll,
  nextSendSlot,
  normalizeGraph,
  normalizeSettings,
  planNextStep,
  randomSplitCondition,
  removeStep,
  runSequencesTick,
  stepLabel,
  validateGraph,
  walkOrder,
  type BaseSignals,
  type ConditionRegistry,
  type FollowUpSequence,
  type PlanConfig,
  type RunnerEffects,
  type SequenceEnrollment,
  type SequenceGraph,
  type SinceAnchor,
} from "../index.js";
import { signUnsubscribeToken, verifyUnsubscribeToken } from "../server/unsubscribe-token.js";
import { editorReducer, initialEditorState } from "../client/editor-reducer.js";

// ── A toy app: a drum school that branches on practice ───────────────────
type Cond = { kind: "practiced"; minutes: number; since: SinceAnchor } | { kind: "random_split"; pct: number };
interface Sig extends BaseSignals {
  practice: { at: string; minutes: number }[];
  hasAccount: boolean;
}
const conditions: ConditionRegistry<Cond, Sig> = {
  practiced: {
    label: "Practised",
    hint: "Minutes since the anchor",
    behavioural: true,
    create: () => ({ kind: "practiced", minutes: 10, since: "last_email" }),
    evaluate: (c, s) =>
      s.practice.filter((p) => Date.parse(p.at) >= anchorTime(s, c.since)).reduce((n, p) => n + p.minutes, 0) >= c.minutes,
    describe: (c) => `Practised ${c.minutes}+ min?`,
    validate: (c, r) => {
      if (!(c.minutes > 0)) r.error("Minutes must be positive.");
    },
  },
  random_split: randomSplitCondition,
};
type Settings = { stopOnAccount: boolean };
const config: PlanConfig<Sig, Settings, unknown, "signed_up"> = {
  conditions,
  exitRule: ({ signals, settings }) => (settings.stopOnAccount && signals.hasAccount ? "signed_up" : null),
};

const graph: SequenceGraph<Cond> = {
  root: "e1",
  nodes: {
    e1: { id: "e1", kind: "email", mode: "template", subject: "Hi {{first_name}}", body: "Body", next: "w1" },
    w1: { id: "w1", kind: "wait", days: 2, hours: 0, next: "b1" },
    b1: { id: "b1", kind: "branch", condition: { kind: "practiced", minutes: 10, since: "last_email" }, yes: "t1", no: "e2" },
    t1: { id: "t1", kind: "task", title: "Say well done", next: null },
    e2: { id: "e2", kind: "email", mode: "template", subject: "Nudge", body: "Come back", next: null },
  },
};
const settings = normalizeSettings({ sendWindow: { weekdaysOnly: false, startHour: 0, endHour: 24, tz: "UTC" } }, (r) => ({
  stopOnAccount: r.stopOnAccount !== false,
}));

function sig(over: Partial<Sig> = {}): Sig {
  return { suppressed: false, enteredAt: "2026-01-01T00:00:00Z", lastEmail: null, practice: [], hasAccount: false, ...over };
}
const enr = (over: Partial<SequenceEnrollment> = {}): SequenceEnrollment => ({
  id: "en1",
  sequenceId: "s1",
  orgId: "o1",
  leadEmail: "a@b.co",
  status: "active",
  currentStepId: null,
  nextRunAt: "2026-01-01T00:00:00Z",
  pendingScheduledId: null,
  lastEmailSentAt: null,
  attempts: 0,
  enteredAt: "2026-01-01T00:00:00Z",
  exitedAt: null,
  exitReason: null,
  error: null,
  enrolledBy: null,
  source: "manual",
  context: {},
  ...over,
});
const seq: FollowUpSequence<Cond, Settings> = {
  id: "s1",
  orgId: "o1",
  name: "Nurture",
  status: "active",
  fromEmail: null,
  settings,
  graph,
  trigger: null,
  createdBy: null,
  createdAt: "",
  updatedAt: "",
};
const NOW = new Date("2026-01-01T00:00:00Z");

describe("graph", () => {
  it("walks, labels and edits as a tree", () => {
    expect(walkOrder(graph)).toEqual(["e1", "w1", "b1", "t1", "e2"]);
    expect(stepLabel(graph, "e2")).toBe("Email 2");
    expect(stepLabel(graph, "t1")).toBe("Task: Say well done");
    const g2 = insertAfter(graph, "e1", "next", { id: "w0", kind: "wait", days: 1, hours: 0, next: null });
    expect(g2.nodes.w0?.kind === "wait" && g2.nodes.w0.next).toBe("w1");
    const g3 = removeStep(graph, "b1", { keep: "no" });
    expect(walkOrder(g3)).toEqual(["e1", "w1", "e2"]);
    expect(graphUsesCondition(graph, ["practiced"])).toBe(true);
    expect(graphUsesCondition(g3, ["practiced"])).toBe(false);
  });

  it("normalizes junk into an empty graph", () => {
    expect(normalizeGraph("nope")).toEqual({ root: null, nodes: {} });
  });
});

describe("validate", () => {
  const mf = createMergeFields(BASE_MERGE_FIELDS);
  it("passes the sample flow", () => {
    expect(validateGraph(graph, { conditions, mergeFields: mf }).filter((i) => i.level === "error")).toEqual([]);
  });
  it("runs the registry's validator and warns on behaviour branch right after email", () => {
    const bad: SequenceGraph<Cond> = {
      root: "e1",
      nodes: {
        e1: { id: "e1", kind: "email", mode: "template", subject: "{{nope}}", body: "x", next: "b1" },
        b1: { id: "b1", kind: "branch", condition: { kind: "practiced", minutes: 0, since: "enrollment" }, yes: null, no: null },
      },
    };
    const msgs = validateGraph(bad, { conditions, mergeFields: mf }).map((i) => `${i.level}:${i.message}`);
    expect(msgs).toContain("error:Minutes must be positive.");
    expect(msgs.some((m) => m.startsWith("warn:This branch evaluates right after"))).toBe(true);
    expect(msgs.some((m) => m.includes("{{nope}}"))).toBe(true);
  });
  it("flags unknown condition kinds", () => {
    const g = { root: "b", nodes: { b: { id: "b", kind: "branch", condition: { kind: "zzz" }, yes: null, no: null } } } as SequenceGraph;
    expect(validateGraph(g, { conditions }).map((i) => i.message)).toContain("Unknown condition.");
  });
  it("lists picker kinds in registry order", () => {
    expect(conditionKinds(conditions).map((k) => k.kind)).toEqual(["practiced", "random_split"]);
  });
});

describe("planNextStep", () => {
  const base = { sequence: { status: "active" as const, graph, settings }, pending: null };
  it("materializes the first email", () => {
    const a = planNextStep({ ...base, enrollment: enr(), signals: sig() }, NOW, config);
    expect(a).toMatchObject({ type: "materialize", stepId: "e1" });
  });
  it("applies the app exit rule before anything else", () => {
    const a = planNextStep({ ...base, enrollment: enr(), signals: sig({ hasAccount: true }) }, NOW, config);
    expect(a).toEqual({ type: "exit", reason: "signed_up" });
  });
  it("exits suppressed contacts", () => {
    const a = planNextStep({ ...base, enrollment: enr(), signals: sig({ suppressed: true }) }, NOW, config);
    expect(a).toEqual({ type: "exit", reason: "suppressed" });
  });
  it("folds the wait into the advance after a send", () => {
    const a = planNextStep(
      {
        ...base,
        enrollment: enr({ currentStepId: "e1", pendingScheduledId: "m1" }),
        pending: { status: "sent", sendAt: "2026-01-01T10:00:00Z" },
        signals: sig(),
      },
      NOW,
      config,
    );
    expect(a).toEqual({ type: "advance", toStepId: "b1", at: new Date("2026-01-03T10:00:00Z"), emailSentAt: new Date("2026-01-01T10:00:00Z") });
  });
  it("branches on the app's condition", () => {
    const s = sig({ lastEmail: { sentAt: "2026-01-01T00:00:00Z", openedAt: null }, practice: [{ at: "2026-01-02T00:00:00Z", minutes: 12 }] });
    const a = planNextStep({ ...base, enrollment: enr({ currentStepId: "b1" }), signals: s }, NOW, config);
    expect(a).toEqual({ type: "branch", stepId: "b1", result: true, toStepId: "t1" });
  });
});

describe("runner", () => {
  function recorder() {
    const log: string[] = [];
    const effects: RunnerEffects<typeof seq, SequenceEnrollment, "signed_up"> = {
      async updateEnrollment(id, patch) {
        log.push(`update ${Object.keys(patch).sort().join(",")}`);
      },
      async cancelPending(id) {
        log.push(`cancel ${id}`);
      },
      async queueEmail(req) {
        log.push(`queue ${req.stepId} ${req.subject}`);
        return "m1";
      },
      async render(req) {
        return { ok: true, subject: req.step.subject ?? "", body: req.step.body ?? "" };
      },
      async sentHistory() {
        return { count: 0, subjects: [] };
      },
      async logEvent(e) {
        log.push(`event ${e.kind}`);
      },
      notifyTask: (t) => log.push(`task ${t.title}`),
    };
    return { log, effects };
  }

  it("walks branch → task → end in one tick", async () => {
    const { log, effects } = recorder();
    const counters = emptyCounters();
    const s = sig({ lastEmail: { sentAt: "2026-01-01T00:00:00Z", openedAt: null }, practice: [{ at: "2026-01-02T00:00:00Z", minutes: 30 }] });
    await advanceEnrollment(effects, config, { enrollment: enr({ currentStepId: "b1" }), sequence: seq, pending: null, signals: s }, counters, NOW);
    expect(log).toEqual([
      "event sequence_branch",
      "update attempts,current_step_id,next_run_at",
      "event sequence_task",
      "task Say well done",
      "update exited_at,pending_scheduled_id,status",
      "event sequence_completed",
    ]);
    expect(counters).toMatchObject({ branched: 1, tasked: 1, completed: 1 });
  });

  it("ticks through a source and queues exactly one email", async () => {
    const { log, effects } = recorder();
    const counters = await runSequencesTick(
      {
        loadDue: async () => [enr()],
        claim: async () => true,
        loadSequences: async () => new Map([["s1", seq]]),
        loadPendings: async () => new Map(),
        loadSignals: async () => new Map([["en1", sig()]]),
      },
      effects,
      config,
      NOW,
    );
    expect(log.filter((l) => l.startsWith("queue"))).toEqual(["queue e1 Hi {{first_name}}"]);
    expect(counters).toMatchObject({ processed: 1, materialized: 1 });
  });

  it("holds when the send gate says retry, fails when fatal", async () => {
    for (const fatal of [false, true]) {
      const { effects } = recorder();
      const counters = emptyCounters();
      await advanceEnrollment(
        { ...effects, canSend: async () => ({ ok: false, fatal, error: "cap" }) },
        config,
        { enrollment: enr(), sequence: seq, pending: null, signals: sig() },
        counters,
        NOW,
      );
      expect(fatal ? counters.failed : counters.held).toBe(1);
    }
  });
});

describe("helpers", () => {
  it("renders merge fields with fallbacks and blanks unknowns", () => {
    const mf = createMergeFields([...BASE_MERGE_FIELDS, { key: "lesson", label: "Lesson", example: "Billie Jean" }]);
    expect(mf.renderTemplate("Hi {{first_name|there}}, {{lesson}} {{zzz}}!", { lesson: "Hotel" })).toBe("Hi there, Hotel !");
  });
  it("finds the next send slot inside the window", () => {
    const w = { weekdaysOnly: true, startHour: 9, endHour: 17, tz: "UTC" };
    // Saturday 2026-01-03 12:00 → Monday 09:00
    expect(nextSendSlot(new Date("2026-01-03T12:00:00Z"), w).toISOString()).toBe("2026-01-05T09:00:00.000Z");
  });
  it("gates re-enrolment", () => {
    expect(mayReenroll([], null, NOW)).toBe(true);
    expect(mayReenroll([{ enteredAt: "2025-01-01T00:00:00Z", status: "completed" }], null, NOW)).toBe(false);
    expect(mayReenroll([{ enteredAt: "2025-01-01T00:00:00Z", status: "completed" }], 30, NOW)).toBe(true);
  });
  it("signs and verifies unsubscribe tokens per secret", () => {
    const t = signUnsubscribeToken("s3cret", { orgId: "o", email: " A@B.co ", sequenceId: null });
    expect(verifyUnsubscribeToken("s3cret", t)).toEqual({ orgId: "o", email: "a@b.co", sequenceId: null });
    expect(verifyUnsubscribeToken("other", t)).toBeNull();
  });
  it("inserts a branch with the app's default condition and undoes it", () => {
    let s = initialEditorState({ name: "x", fromEmail: null, settings, trigger: null, graph, status: "draft" });
    s = editorReducer(s, { type: "insertStep", parentId: "e2", slot: "next", kind: "branch", id: "b9", condition: { kind: "random_split", pct: 50 } as Cond });
    expect(s.graph.nodes.b9).toMatchObject({ kind: "branch", condition: { kind: "random_split" } });
    s = editorReducer(s, { type: "undo" });
    expect(s.graph.nodes.b9).toBeUndefined();
  });
});
