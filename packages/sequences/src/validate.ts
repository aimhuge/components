/**
 * Structural + content validation of a SequenceGraph. Errors block activation;
 * warnings are shown in the editor but don't.
 *
 * Structure (errors): a root exists; every node in `nodes` is reachable from
 * it and referenced exactly once (tree, no cycles, no orphans); no slot points
 * at a missing id. The runner relies on these — its loop is bounded by node
 * count and it treats a dangling cursor as `graph_invalid`, but it should
 * never be handed such a graph by an activated sequence.
 *
 * Content: email/wait/task rules here; branch conditions are validated by the
 * app's registry (conditions.ts), with the app's own context (`ctx`).
 */
import { childAt, slotsOf, walkOrder } from "./graph.js";
import { isBehavioural, validateCondition, type AnyConditionRegistry } from "./conditions.js";
import type { MergeFieldSet } from "./merge-fields.js";
import type { BaseCondition, BranchStep, EmailStep, SequenceGraph, SequenceStep, TaskStep, WaitStep } from "./types.js";

export interface Issue {
  level: "error" | "warn";
  stepId?: string;
  message: string;
}

export interface ValidateOptions<Ctx = unknown> {
  conditions: AnyConditionRegistry;
  /** Passed to each condition's `validate` — e.g. "can this org detect replies". */
  ctx?: Ctx;
  /** Template steps are checked for unknown {{fields}} when given. */
  mergeFields?: Pick<MergeFieldSet, "findMergeFields">;
}

type Report = (m: string, id?: string) => void;

/** Structural checks only — no registry needed. */
export function structuralIssues<C extends BaseCondition>(graph: SequenceGraph<C>): Issue[] {
  const issues: Issue[] = [];
  const err: Report = (message, stepId) => issues.push({ level: "error", stepId, message });
  if (!graph.root) {
    err("Add at least one email step.");
    return issues;
  }
  if (!graph.nodes[graph.root]) {
    err(`Root points at a missing step (${graph.root}).`);
    return issues;
  }
  // Every node must be pointed at exactly once (the root counts as one
  // reference), and every pointer must resolve.
  const refs = new Map<string, number>();
  refs.set(graph.root, 1);
  for (const [id, step] of Object.entries(graph.nodes)) {
    for (const slot of slotsOf(step)) {
      const child = childAt(step, slot);
      if (!child) continue;
      if (!graph.nodes[child]) err(`"${slot}" points at a missing step (${child}).`, id);
      refs.set(child, (refs.get(child) ?? 0) + 1);
    }
  }
  const reachable = new Set(walkOrder(graph));
  for (const id of Object.keys(graph.nodes)) {
    const n = refs.get(id) ?? 0;
    if (n === 0) err("Step is not connected to the flow.", id);
    else if (n > 1) err("Step is referenced more than once — branches can't rejoin.", id);
    else if (!reachable.has(id)) err("Step is part of a cycle.", id);
  }
  return issues;
}

export function validateGraph<C extends BaseCondition, Ctx = unknown>(
  graph: SequenceGraph<C>,
  opts: ValidateOptions<Ctx>,
): Issue[] {
  const issues = structuralIssues(graph);
  if (issues.some((i) => i.level === "error")) return issues;
  const err: Report = (message, stepId) => issues.push({ level: "error", stepId, message });
  const warn: Report = (message, stepId) => issues.push({ level: "warn", stepId, message });

  // Content rules, in walk order so messages read top-down.
  const order = walkOrder(graph);
  let emails = 0;
  for (const id of order) {
    const step = graph.nodes[id]!;
    if (step.kind === "email") {
      emails++;
      validateEmail(step, opts.mergeFields, err, warn);
    } else if (step.kind === "wait") {
      validateWait(step, err);
    } else if (step.kind === "task") {
      validateTask(step, err);
    } else {
      validateBranch(step, opts, err, warn);
    }
  }
  if (emails === 0) err("Add at least one email step.");

  // Adjacency warnings: email → email with no wait; email → behaviour-branch
  // with no wait. TASKS ARE INSTANT (the runner continues through them in the
  // same tick), so the walk looks through any run of tasks.
  for (const id of order) {
    const step = graph.nodes[id]!;
    if (step.kind !== "email") continue;
    let cursor: SequenceStep<C> | null | undefined = step.next ? graph.nodes[step.next] : null;
    const hops = new Set<string>();
    while (cursor && cursor.kind === "task" && !hops.has(cursor.id)) {
      hops.add(cursor.id);
      cursor = cursor.next ? graph.nodes[cursor.next] : null;
    }
    if (!cursor) continue;
    if (cursor.kind === "email") {
      warn("Two emails back-to-back — add a Wait between them.", cursor.id);
    } else if (cursor.kind === "branch" && isBehavioural(opts.conditions, cursor.condition)) {
      warn(
        "This branch evaluates right after the email is sent — add a Wait first so they have time to act.",
        cursor.id,
      );
    }
  }
  return issues;
}

function validateEmail(
  step: EmailStep,
  mergeFields: ValidateOptions["mergeFields"],
  err: Report,
  warn: Report,
) {
  if (step.mode === "ai") {
    if (!step.aiInstructions?.trim()) err("AI email needs instructions.", step.id);
    return;
  }
  if (!step.subject?.trim()) err("Email needs a subject.", step.id);
  if (!step.body?.trim()) err("Email needs a body.", step.id);
  if (!mergeFields) return;
  const unknown = [
    ...mergeFields.findMergeFields(step.subject ?? "").unknown,
    ...mergeFields.findMergeFields(step.body ?? "").unknown,
  ];
  if (unknown.length) {
    warn(`Unknown merge field${unknown.length > 1 ? "s" : ""}: ${unknown.map((u) => `{{${u}}}`).join(", ")}`, step.id);
  }
}

function validateWait(step: WaitStep, err: Report) {
  const days = Number(step.days);
  const hours = Number(step.hours);
  if (!Number.isFinite(days) || !Number.isFinite(hours) || days < 0 || hours < 0) {
    err("Wait must be a positive duration.", step.id);
  } else if (days === 0 && hours === 0) {
    err("Wait must be longer than zero.", step.id);
  }
}

/** The title IS the instruction, in the notification and the timeline. */
function validateTask(step: TaskStep, err: Report) {
  if (!step.title?.trim()) err("Task needs a title — say what to do.", step.id);
}

function validateBranch<C extends BaseCondition, Ctx>(
  step: BranchStep<C>,
  opts: ValidateOptions<Ctx>,
  err: Report,
  warn: Report,
) {
  const c = step.condition;
  if (!c || !c.kind) {
    err("Branch needs a condition.", step.id);
    return;
  }
  const known = validateCondition(
    opts.conditions,
    c,
    { error: (m) => err(m, step.id), warn: (m) => warn(m, step.id) },
    opts.ctx,
  );
  if (!known) err("Unknown condition.", step.id);
  if (!step.yes && !step.no) warn("Both branch paths are empty — the sequence ends here.", step.id);
}

/** Cheap structural guard the runner can call before trusting a cursor. */
export function isStructurallyValid<C extends BaseCondition>(graph: SequenceGraph<C>): boolean {
  return !structuralIssues(graph).some((i) => i.level === "error" && /missing|connected|referenced|cycle|Root/.test(i.message));
}

export function stepOf<C extends BaseCondition>(graph: SequenceGraph<C>, id: string | null): SequenceStep<C> | null {
  return id ? (graph.nodes[id] ?? null) : null;
}
