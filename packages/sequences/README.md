# @aimhuge/sequences

Automated email sequences: a flow of Email, Wait, Branch and Task steps that
each contact walks, branching on what they did. Extracted from DeckCP's
follow-up sequences (21 Dec 2026). DeckCP and Groove School both run on it.

The package doesn't know what a branch asks. "Viewed the deck" and "practised
this week" belong to the app, which hands the engine a **condition registry**.

## What the package owns, and what the app keeps

| The package | The app |
|---|---|
| Types: the graph (a tree, never a DAG), settings, enrollments | Its condition union, settings extension, triggers and exit reasons |
| `validateGraph`, layout, send windows, merge-field rendering | Its condition registry and merge-field list |
| `planNextStep`: the pure state machine | `exitRule`: its own reasons to stop (replied, signed up…) |
| `runSequencesTick` and `advanceEnrollment` over `RunnerEffects` | Signals (what each contact did), rendering, notification |
| `createSqlSequenceStore`: tables, CAS claim, enrolment, suppression, outbox sender, stats | The `query` function, the email provider, the cron routes |
| Signed unsubscribe tokens and RFC 8058 headers | Its secret, the unsubscribe page and route |
| The editor: canvas, inspector, reducer, autosave hook | Its Start panel, condition pickers, header, and save endpoint |
| `sql/0001_sequences.sql` | Copying it into its own migrations |

## Install

```bash
pnpm add "@aimhuge/sequences@github:aimhuge/components#vX.Y.Z&path:/packages/sequences" @xyflow/react
```

Entry points:

- `@aimhuge/sequences`: pure and client-safe (types, conditions, validate, plan, runner).
- `@aimhuge/sequences/client`: the editor (`"use client"`).
- `@aimhuge/sequences/server`: the SQL store plus tokens. Opens with `import "server-only"`.
- `@aimhuge/sequences/unsubscribe`: tokens alone, without `server-only`, for routes and tests.
- `@aimhuge/sequences/sequences.css` and `@aimhuge/sequences/sql/0001_sequences.sql`.

## Wiring an app

**1. The vocabulary (client-safe).**

```ts
type Condition = { kind: "practiced"; minutes: number; since: SinceAnchor } | RandomSplitCondition;
interface Signals extends BaseSignals { practice: { day: string; seconds: number }[] }

export const CONDITIONS: ConditionRegistry<Condition, Signals> = {
  practiced: { label: "Practised", hint: "…", behavioural: true, create: …, evaluate: …, describe: … },
  random_split: randomSplitCondition,
};
```

A condition only ever needs an ANCHOR (`enrollment` or `last_email`), never a
duration. A time window is drawn in the flow as Wait N, then Branch.

**2. The tick (server).**

```ts
const store = createSqlSequenceStore<Condition, MySettings, MyTrigger>({ query: (t, p) => pool.query(t, p), settings: extend, trigger: normalizeTrigger });

await runSequencesTick({ ...store.source, loadSignals }, { ...store.effects, render }, { conditions: CONDITIONS, exitRule });
await store.deliverDue(send);   // claims scheduled → sending, re-checks suppression, retries transient failures twice
```

`loadSignals` returns a `Map` keyed by enrollment id. Use `store.lastEmails` for
`lastEmail`, and `store.suppressedSet` plus any list of your own for `suppressed`.
Auto-enrol triggers call `mayReenroll(store.priorEnrollments(…), settings.reenrollAfterDays, now)`
before `store.enroll`.

**3. The editor.**

```tsx
<SequenceEditorProvider value={{ conditions: CONDITIONS, mergeFields, ConditionParams, StartPanel, aiEmails: false }}>
  <Body />  {/* useSequenceEditor({ …sequence, save }), then <SequenceCanvas> and <Inspector> */}
</SequenceEditorProvider>
```

`aiEmails: false` hides the Template/AI switch for apps that only send templates.

**4. Styling.** Import `@aimhuge/sequences/sequences.css` after Tailwind (it
also brings in React Flow's stylesheet and `@source`s the package's dist). Then
map the `--seq-*` variables onto your palette: background, foreground, muted,
card-border, surface-2, surface-3, accent, accent-hover, accent-ink, accent-dim.

## Rules the engine keeps

- **Never two emails for one step.** A claim is a compare-and-swap on the
  `next_run_at` text as read (Postgres keeps µs, JS keeps ms). A unique index
  allows one pending outbox row per enrollment.
- **Suppression wins everywhere.** It's checked at enrolment, on every tick,
  and again right before each send. `store.suppress` also exits active
  enrollments at once.
- **Unsubscribe links never expire.** Tokens are stateless HMACs. Each app has
  its own secret, with no fallback.
- **A tick never dies on one contact.** Each enrollment is caught, counted and logged.
