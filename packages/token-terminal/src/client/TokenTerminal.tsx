"use client";

import { ChevronLeft, Layers, LayoutList, RefreshCw, Zap } from "lucide-react";
import { useEffect, useState } from "react";
import type { ReactElement } from "react";
import type { TokenTerminalDays, TokenTerminalRanking, TokenTerminalStats } from "../index.js";

const periods: { days: TokenTerminalDays; label: string }[] = [
  { days: 1, label: "1 day" },
  { days: 7, label: "7 days" },
  { days: 30, label: "30 days" },
  { days: 0, label: "All time" },
];

const number = new Intl.NumberFormat();
const cost = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  minimumFractionDigits: 2,
  maximumFractionDigits: 6,
});
const dateTime = new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" });

const panel = "rounded-2xl border border-white/10 bg-[#0b0b12]";
const label = "font-mono text-xs uppercase tracking-wider text-slate-400";
const control = "rounded-lg border border-white/15 bg-white/5 px-3 py-2 text-sm text-slate-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#9b82fd]";

function formatCost(value: number | null): string {
  return value === null ? "—" : cost.format(value);
}

function requestCount(count: number): string {
  return `${number.format(count)} ${count === 1 ? "request" : "requests"}`;
}

function Metric({ title, value, detail }: { title: string; value: string; detail?: string }): ReactElement {
  return (
    <div className={`${panel} min-w-0 p-5`}>
      <dt className={label}>{title}</dt>
      <dd className="mt-3">
        <span className="break-words font-mono text-3xl font-bold tracking-tight text-white tabular-nums">{value}</span>
        {detail && <span className="mt-2 block text-xs text-slate-400">{detail}</span>}
      </dd>
    </div>
  );
}

function RankingPanel({ ranking, totalTokens, showCost }: { ranking: TokenTerminalRanking; totalTokens: number; showCost: boolean }): ReactElement {
  return (
    <section className={`${panel} min-w-0 overflow-hidden`}>
      <h2 className={`${label} flex items-center gap-2 border-b border-white/10 bg-black/20 p-5`}>
        <Layers aria-hidden="true" className="size-4 text-[#9b82fd]" /> {ranking.title}
      </h2>
      {ranking.items.length === 0 ? (
        <p className="p-5 text-sm text-slate-400">No usage recorded.</p>
      ) : (
        <ol className="max-h-96 space-y-2 overflow-y-auto p-2">
          {ranking.items.map((item) => (
            <li key={item.label} className="rounded-xl p-3 hover:bg-white/5">
              <div className="flex justify-between gap-2">
                <span className="min-w-0 break-words text-sm font-semibold text-slate-200">{item.label}</span>
                {showCost && item.cost !== null && <span className="shrink-0 font-mono text-sm text-emerald-400">{formatCost(item.cost)}</span>}
              </div>
              <p className="mt-1 font-mono text-xs text-slate-400">
                {number.format(item.tokens)} reported tokens · {requestCount(item.requests)}
              </p>
              <div aria-hidden="true" className="mt-2 h-1.5 overflow-hidden rounded-full bg-[#161622]">
                <div
                  className="h-full rounded-full bg-linear-to-r from-[#7c5cfc] to-[#4facfe]"
                  style={{ width: totalTokens ? `${(item.tokens / totalTokens) * 100}%` : "0%" }}
                />
              </div>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}

function UsageReport({ stats, showCost }: { stats: TokenTerminalStats; showCost: boolean }): ReactElement {
  const costCoverage = stats.totalCostUsd === null
    ? "No cost reported"
    : stats.unpricedRequests > 0
      ? `${requestCount(stats.unpricedRequests)} without pricing`
      : undefined;

  const hasTokenCounts = stats.totalRequests === 0 || stats.unmeteredRequests < stats.totalRequests;

  return (
    <div className="space-y-8">
      <dl className={`grid grid-cols-2 gap-3 ${showCost ? "lg:grid-cols-5" : "lg:grid-cols-4"}`}>
        <Metric title="Requests" value={number.format(stats.totalRequests)} />
        <Metric
          title="Total tokens"
          value={hasTokenCounts ? number.format(stats.totalTokens) : "—"}
          detail={stats.unmeteredRequests > 0 ? `${requestCount(stats.unmeteredRequests)} without token counts` : undefined}
        />
        <Metric title="Prompt tokens" value={hasTokenCounts ? number.format(stats.totalPromptTokens) : "—"} />
        <Metric title="Completion tokens" value={hasTokenCounts ? number.format(stats.totalCompletionTokens) : "—"} />
        {showCost && <Metric title="Reported cost (USD)" value={formatCost(stats.totalCostUsd)} detail={costCoverage} />}
      </dl>

      {stats.rankings.length > 0 && (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-[repeat(auto-fit,minmax(min(100%,16rem),1fr))]">
          {stats.rankings.map((ranking) => (
            <RankingPanel key={ranking.title} ranking={ranking} totalTokens={stats.totalTokens} showCost={showCost} />
          ))}
        </div>
      )}

      <section className={`${panel} overflow-hidden`}>
        <header className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 bg-black/20 p-5">
          <h2 className={`${label} flex items-center gap-2`}>
            <LayoutList aria-hidden="true" className="size-4 text-[#9b82fd]" /> Recent requests
          </h2>
          {stats.recentLogs.length > 0 && (
            <span className="font-mono text-xs text-slate-400">Latest {number.format(stats.recentLogs.length)}</span>
          )}
        </header>
        {stats.recentLogs.length === 0 ? (
          <p className="p-6 text-sm text-slate-400">No requests recorded in this period.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-slate-300 [&_td]:px-5 [&_td]:py-3 [&_th]:px-5 [&_th]:py-3">
              <thead className={`${label} border-b border-white/10 bg-black/30`}>
                <tr>
                  <th scope="col">Time</th>
                  <th scope="col">Feature</th>
                  <th scope="col">Model</th>
                  <th scope="col">Status</th>
                  <th scope="col" className="text-right">Tokens</th>
                  {showCost && <th scope="col" className="text-right">Cost (USD)</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5 font-mono text-xs">
                {stats.recentLogs.map((log) => (
                  <tr key={log.id} className="hover:bg-white/[0.02]">
                    <td className="whitespace-nowrap">
                      <time dateTime={log.createdAt}>{dateTime.format(new Date(log.createdAt))}</time>
                    </td>
                    <td><span className="inline-flex rounded-md border border-[#7c5cfc]/25 bg-[#7c5cfc]/10 px-2 py-1 text-[#b4a5ff]">{log.operation}</span></td>
                    <td>{log.model || "—"}</td>
                    <td>{log.status || "—"}</td>
                    <td className="text-right tabular-nums">{log.totalTokens === null ? "—" : number.format(log.totalTokens)}</td>
                    {showCost && <td className="text-right text-emerald-400 tabular-nums">{formatCost(log.estimatedCostUsd)}</td>}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}

type ReportState =
  | { kind: "loading" }
  | { kind: "failed" }
  | { kind: "ready"; stats: TokenTerminalStats };

function Report({ statsUrl, days, showCost }: { statsUrl: string; days: TokenTerminalDays; showCost: boolean }): ReactElement {
  const [report, setReport] = useState<ReportState>({ kind: "loading" });

  useEffect(() => {
    const abort = new AbortController();
    async function load() {
      try {
        const url = new URL(statsUrl, window.location.href);
        url.searchParams.set("days", String(days));
        const response = await fetch(url, { signal: abort.signal, cache: "no-store" });
        if (!response.ok) throw new Error("Usage report unavailable");
        const stats: TokenTerminalStats = await response.json();
        if (!Array.isArray(stats?.recentLogs) || !Array.isArray(stats?.rankings)) {
          throw new Error("Invalid usage report");
        }
        if (!abort.signal.aborted) setReport({ kind: "ready", stats });
      } catch {
        if (!abort.signal.aborted) setReport({ kind: "failed" });
      }
    }
    void load();
    return () => abort.abort();
  }, [days, statsUrl]);

  switch (report.kind) {
    case "loading":
      return <p role="status" className="py-12 text-center font-mono text-sm text-[#b4a5ff]">Loading usage…</p>;
    case "failed":
      return <p role="alert" className="rounded-xl border border-red-500/25 bg-red-500/10 p-5 text-red-300">Couldn’t load usage. Select Refresh to try again.</p>;
    case "ready":
      return <UsageReport stats={report.stats} showCost={showCost} />;
  }
}

export type TokenTerminalProps = {
  statsUrl: string;
  backHref?: string;
  subtitle?: string;
  initialDays?: TokenTerminalDays;
  showCost?: boolean;
};

export function TokenTerminal({ statsUrl, backHref, subtitle, initialDays = 30, showCost = true }: TokenTerminalProps): ReactElement {
  const [selection, setSelection] = useState<TokenTerminalDays>();
  const [refresh, setRefresh] = useState(0);
  const days = selection ?? initialDays;

  return (
    <section
      aria-label="Token Terminal"
      className="my-6 min-w-0 rounded-2xl border border-white/10 bg-[#050508] bg-radial-[at_0%_0%] from-[#170f30] via-[#050508] to-[#050508] p-4 text-slate-200 sm:p-6 lg:p-8"
    >
      <header className="mb-8 flex flex-wrap items-end justify-between gap-5">
        <div>
          {backHref && (
            <a href={backHref} className={`${label} mb-3 inline-flex items-center gap-1 text-[#b4a5ff] hover:underline`}>
              <ChevronLeft aria-hidden="true" className="size-4" /> Go back
            </a>
          )}
          <h1 className="flex flex-wrap items-center gap-x-3 font-mono text-3xl font-black uppercase tracking-tight text-white sm:text-5xl">
            <Zap aria-hidden="true" className="size-6 text-[#9b82fd] sm:size-8" />
            <span>Token <span className="text-[#9b82fd]">Terminal</span></span>
          </h1>
          {subtitle && <p className="mt-2 text-sm text-slate-400">{subtitle}</p>}
        </div>
        <div className="flex flex-wrap items-end gap-2">
          <label className="flex flex-col gap-1">
            <span className={label}>Period</span>
            <select
              className={`${control} scheme-dark`}
              value={days}
              onChange={(event) => setSelection(Number(event.currentTarget.value) as TokenTerminalDays)}
            >
              {periods.map((period) => <option key={period.days} value={period.days}>{period.label}</option>)}
            </select>
          </label>
          <button type="button" className={`${control} inline-flex cursor-pointer items-center gap-2 hover:bg-white/10`} onClick={() => setRefresh((count) => count + 1)}>
            <RefreshCw aria-hidden="true" className="size-3.5" /> Refresh
          </button>
        </div>
      </header>
      <Report key={`${statsUrl}:${days}:${refresh}`} statsUrl={statsUrl} days={days} showCost={showCost} />
    </section>
  );
}
