# Token Terminal

Token Terminal is the AI usage dashboard extracted from DeckCP. It shows request and token totals, the reported USD cost, usage rankings, and recent events.

## What the package owns and what the app keeps

| Package | App |
|---|---|
| Period selection, refresh, usage totals, rankings, and recent events | The dashboard route, title context, and the choice of ranking dimensions |
| `TokenTerminalStats` and its user-facing coverage labels | Admin authorization, event storage, usage normalization, and the stats endpoint |
| Tailwind dashboard styles with DeckCP's dark palette | Loading the package stylesheet after Tailwind |

## Use in an app

Import `@aimhuge/token-terminal/token-terminal.css` from the app stylesheet after Tailwind v4.

```tsx
import { TokenTerminal } from "@aimhuge/token-terminal/client";

<TokenTerminal
  statsUrl="/api/admin/tokens"
  backHref="/admin"
  subtitle="AI usage"
  initialDays={30}
/>
```

The same-origin endpoint must authorize each request and return `TokenTerminalStats`, available as a type from `@aimhuge/token-terminal`. The dashboard adds a `days` parameter of `1`, `7`, `30`, or `0` for all time, while preserving the endpoint's other query parameters. Return a non-2xx status when the report cannot be loaded.

Totals and rankings sum reported values. Use `null` when no cost is known, or for an unmetered event's token count. `unpricedRequests` counts requests without a cost, including those with reported tokens. `unmeteredRequests` counts requests without tokens.

For a free service, pass `showCost={false}` to hide cost metrics and columns.
