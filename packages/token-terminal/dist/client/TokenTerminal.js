"use client";
import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { ChevronLeft, Layers, LayoutList, RefreshCw, Zap } from "lucide-react";
import { useEffect, useState } from "react";
const periods = [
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
function formatCost(value) {
    return value === null ? "—" : cost.format(value);
}
function requestCount(count) {
    return `${number.format(count)} ${count === 1 ? "request" : "requests"}`;
}
function Metric({ title, value, detail }) {
    return (_jsxs("div", { className: `${panel} min-w-0 p-5`, children: [_jsx("dt", { className: label, children: title }), _jsxs("dd", { className: "mt-3", children: [_jsx("span", { className: "break-words font-mono text-3xl font-bold tracking-tight text-white tabular-nums", children: value }), detail && _jsx("span", { className: "mt-2 block text-xs text-slate-400", children: detail })] })] }));
}
function RankingPanel({ ranking, totalTokens, showCost }) {
    return (_jsxs("section", { className: `${panel} min-w-0 overflow-hidden`, children: [_jsxs("h2", { className: `${label} flex items-center gap-2 border-b border-white/10 bg-black/20 p-5`, children: [_jsx(Layers, { "aria-hidden": "true", className: "size-4 text-[#9b82fd]" }), " ", ranking.title] }), ranking.items.length === 0 ? (_jsx("p", { className: "p-5 text-sm text-slate-400", children: "No usage recorded." })) : (_jsx("ol", { className: "max-h-96 space-y-2 overflow-y-auto p-2", children: ranking.items.map((item) => (_jsxs("li", { className: "rounded-xl p-3 hover:bg-white/5", children: [_jsxs("div", { className: "flex justify-between gap-2", children: [_jsx("span", { className: "min-w-0 break-words text-sm font-semibold text-slate-200", children: item.label }), showCost && item.cost !== null && _jsx("span", { className: "shrink-0 font-mono text-sm text-emerald-400", children: formatCost(item.cost) })] }), _jsxs("p", { className: "mt-1 font-mono text-xs text-slate-400", children: [number.format(item.tokens), " reported tokens \u00B7 ", requestCount(item.requests)] }), _jsx("div", { "aria-hidden": "true", className: "mt-2 h-1.5 overflow-hidden rounded-full bg-[#161622]", children: _jsx("div", { className: "h-full rounded-full bg-linear-to-r from-[#7c5cfc] to-[#4facfe]", style: { width: totalTokens ? `${(item.tokens / totalTokens) * 100}%` : "0%" } }) })] }, item.label))) }))] }));
}
function UsageReport({ stats, showCost }) {
    const costCoverage = stats.totalCostUsd === null
        ? "No cost reported"
        : stats.unpricedRequests > 0
            ? `${requestCount(stats.unpricedRequests)} without pricing`
            : undefined;
    const hasTokenCounts = stats.totalRequests === 0 || stats.unmeteredRequests < stats.totalRequests;
    return (_jsxs("div", { className: "space-y-8", children: [_jsxs("dl", { className: `grid grid-cols-2 gap-3 ${showCost ? "lg:grid-cols-5" : "lg:grid-cols-4"}`, children: [_jsx(Metric, { title: "Requests", value: number.format(stats.totalRequests) }), _jsx(Metric, { title: "Total tokens", value: hasTokenCounts ? number.format(stats.totalTokens) : "—", detail: stats.unmeteredRequests > 0 ? `${requestCount(stats.unmeteredRequests)} without token counts` : undefined }), _jsx(Metric, { title: "Prompt tokens", value: hasTokenCounts ? number.format(stats.totalPromptTokens) : "—" }), _jsx(Metric, { title: "Completion tokens", value: hasTokenCounts ? number.format(stats.totalCompletionTokens) : "—" }), showCost && _jsx(Metric, { title: "Reported cost (USD)", value: formatCost(stats.totalCostUsd), detail: costCoverage })] }), stats.rankings.length > 0 && (_jsx("div", { className: "grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-[repeat(auto-fit,minmax(min(100%,16rem),1fr))]", children: stats.rankings.map((ranking) => (_jsx(RankingPanel, { ranking: ranking, totalTokens: stats.totalTokens, showCost: showCost }, ranking.title))) })), _jsxs("section", { className: `${panel} overflow-hidden`, children: [_jsxs("header", { className: "flex flex-wrap items-center justify-between gap-2 border-b border-white/10 bg-black/20 p-5", children: [_jsxs("h2", { className: `${label} flex items-center gap-2`, children: [_jsx(LayoutList, { "aria-hidden": "true", className: "size-4 text-[#9b82fd]" }), " Recent requests"] }), stats.recentLogs.length > 0 && (_jsxs("span", { className: "font-mono text-xs text-slate-400", children: ["Latest ", number.format(stats.recentLogs.length)] }))] }), stats.recentLogs.length === 0 ? (_jsx("p", { className: "p-6 text-sm text-slate-400", children: "No requests recorded in this period." })) : (_jsx("div", { className: "overflow-x-auto", children: _jsxs("table", { className: "w-full border-collapse text-left text-slate-300 [&_td]:px-5 [&_td]:py-3 [&_th]:px-5 [&_th]:py-3", children: [_jsx("thead", { className: `${label} border-b border-white/10 bg-black/30`, children: _jsxs("tr", { children: [_jsx("th", { scope: "col", children: "Time" }), _jsx("th", { scope: "col", children: "Feature" }), _jsx("th", { scope: "col", children: "Model" }), _jsx("th", { scope: "col", children: "Status" }), _jsx("th", { scope: "col", className: "text-right", children: "Tokens" }), showCost && _jsx("th", { scope: "col", className: "text-right", children: "Cost (USD)" })] }) }), _jsx("tbody", { className: "divide-y divide-white/5 font-mono text-xs", children: stats.recentLogs.map((log) => (_jsxs("tr", { className: "hover:bg-white/[0.02]", children: [_jsx("td", { className: "whitespace-nowrap", children: _jsx("time", { dateTime: log.createdAt, children: dateTime.format(new Date(log.createdAt)) }) }), _jsx("td", { children: _jsx("span", { className: "inline-flex rounded-md border border-[#7c5cfc]/25 bg-[#7c5cfc]/10 px-2 py-1 text-[#b4a5ff]", children: log.operation }) }), _jsx("td", { children: log.model || "—" }), _jsx("td", { children: log.status || "—" }), _jsx("td", { className: "text-right tabular-nums", children: log.totalTokens === null ? "—" : number.format(log.totalTokens) }), showCost && _jsx("td", { className: "text-right text-emerald-400 tabular-nums", children: formatCost(log.estimatedCostUsd) })] }, log.id))) })] }) }))] })] }));
}
function Report({ statsUrl, days, showCost }) {
    const [report, setReport] = useState({ kind: "loading" });
    useEffect(() => {
        const abort = new AbortController();
        async function load() {
            try {
                const url = new URL(statsUrl, window.location.href);
                url.searchParams.set("days", String(days));
                const response = await fetch(url, { signal: abort.signal, cache: "no-store" });
                if (!response.ok)
                    throw new Error("Usage report unavailable");
                const stats = await response.json();
                if (!Array.isArray(stats?.recentLogs) || !Array.isArray(stats?.rankings)) {
                    throw new Error("Invalid usage report");
                }
                if (!abort.signal.aborted)
                    setReport({ kind: "ready", stats });
            }
            catch {
                if (!abort.signal.aborted)
                    setReport({ kind: "failed" });
            }
        }
        void load();
        return () => abort.abort();
    }, [days, statsUrl]);
    switch (report.kind) {
        case "loading":
            return _jsx("p", { role: "status", className: "py-12 text-center font-mono text-sm text-[#b4a5ff]", children: "Loading usage\u2026" });
        case "failed":
            return _jsx("p", { role: "alert", className: "rounded-xl border border-red-500/25 bg-red-500/10 p-5 text-red-300", children: "Couldn\u2019t load usage. Select Refresh to try again." });
        case "ready":
            return _jsx(UsageReport, { stats: report.stats, showCost: showCost });
    }
}
export function TokenTerminal({ statsUrl, backHref, subtitle, initialDays = 30, showCost = true }) {
    const [selection, setSelection] = useState();
    const [refresh, setRefresh] = useState(0);
    const days = selection ?? initialDays;
    return (_jsxs("section", { "aria-label": "Token Terminal", className: "my-6 min-w-0 rounded-2xl border border-white/10 bg-[#050508] bg-radial-[at_0%_0%] from-[#170f30] via-[#050508] to-[#050508] p-4 text-slate-200 sm:p-6 lg:p-8", children: [_jsxs("header", { className: "mb-8 flex flex-wrap items-end justify-between gap-5", children: [_jsxs("div", { children: [backHref && (_jsxs("a", { href: backHref, className: `${label} mb-3 inline-flex items-center gap-1 text-[#b4a5ff] hover:underline`, children: [_jsx(ChevronLeft, { "aria-hidden": "true", className: "size-4" }), " Go back"] })), _jsxs("h1", { className: "flex flex-wrap items-center gap-x-3 font-mono text-3xl font-black uppercase tracking-tight text-white sm:text-5xl", children: [_jsx(Zap, { "aria-hidden": "true", className: "size-6 text-[#9b82fd] sm:size-8" }), _jsxs("span", { children: ["Token ", _jsx("span", { className: "text-[#9b82fd]", children: "Terminal" })] })] }), subtitle && _jsx("p", { className: "mt-2 text-sm text-slate-400", children: subtitle })] }), _jsxs("div", { className: "flex flex-wrap items-end gap-2", children: [_jsxs("label", { className: "flex flex-col gap-1", children: [_jsx("span", { className: label, children: "Period" }), _jsx("select", { className: `${control} scheme-dark`, value: days, onChange: (event) => setSelection(Number(event.currentTarget.value)), children: periods.map((period) => _jsx("option", { value: period.days, children: period.label }, period.days)) })] }), _jsxs("button", { type: "button", className: `${control} inline-flex cursor-pointer items-center gap-2 hover:bg-white/10`, onClick: () => setRefresh((count) => count + 1), children: [_jsx(RefreshCw, { "aria-hidden": "true", className: "size-3.5" }), " Refresh"] })] })] }), _jsx(Report, { statsUrl: statsUrl, days: days, showCost: showCost }, `${statsUrl}:${days}:${refresh}`)] }));
}
