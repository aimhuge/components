// Pure root: no IO, no process.env, no Node built-ins. Safe in client components.
export * from "./types.js";
export * from "./graph.js";
export * from "./layout.js";
export * from "./validate.js";
export * from "./plan.js";
export * from "./conditions.js";
export * from "./merge-fields.js";
export * from "./normalize.js";
export * from "./send-window.js";
export * from "./node-stats.js";
export * from "./reenroll.js";
export * from "./runner/effects.js";
export { advanceEnrollment, type EnrollmentContext } from "./runner/apply.js";
export { materialize } from "./runner/materialize.js";
export { runSequencesTick, MAX_PER_TICK, CLAIM_MS, type TickSource } from "./runner/tick.js";
