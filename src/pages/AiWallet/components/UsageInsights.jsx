import { AlertTriangle, Bot, History, IndianRupee, MessagesSquare, Receipt } from "lucide-react";
import { useMemo, useState } from "react";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import {
  USAGE_APPS,
  formatCount,
  formatCredits,
  formatPerUse,
  formatTokens,
  usageAppOf,
} from "../../../components/AiCredits/aiCredits";
import { useChatApps } from "../../../components/AiCredits/useChatApps";
import { axisProps, formatCompact, gridProps, tooltipProps } from "../../../components/Charts/chartTheme";
import Card from "../../../components/ui/Card";
import Icon from "../../../components/ui/Icon";
import Segmented from "../../../components/ui/Segmented";
import StatCard from "../../../components/ui/StatCard";
import { EmptyState, ErrorState, Skeleton } from "../../../components/ui/States";
import { getApiErrorMessage } from "../../../redux/api/baseApi";
import { useGetAiUsageActivityQuery } from "../../../redux/api/aiCreditsApi";
import { addDays, toISODate } from "../../../utils/datePresets";
import AiUsesTable from "./AiUsesTable";
import ChatUsageTable from "./ChatUsageTable";

const PERIODS = [
  { value: 7, label: "7 days" },
  { value: 30, label: "30 days" },
  { value: 90, label: "90 days" },
  { value: "all", label: "All time" },
];

const FAILED_COLOR = "var(--color-red-500, #e34948)";
const ANSWERED_COLOR = "var(--chart-1)";

// "2026-12-18" -> "Dec 18"; "2026-W51" -> "Week 51"; "2026-12" -> "Dec 2026"
const bucketLabel = (bucket, interval) => {
  if (interval === "week") return `Week ${Number(bucket.split("-W")[1])}`;
  if (interval === "month") return new Date(`${bucket}-01T00:00:00`).toLocaleDateString("en-IN", { month: "short", year: "numeric" });
  return new Date(`${bucket}T00:00:00`).toLocaleDateString("en-IN", { month: "short", day: "numeric" });
};

// every day of a short period, so quiet days show as zero instead of disappearing
const withQuietDays = (buckets, days) => {
  const byDay = new Map(buckets.map((b) => [b.bucket, b]));
  const today = new Date();
  return Array.from({ length: days }, (_, i) => {
    const day = toISODate(addDays(today, i - days + 1));
    return byDay.get(day) ?? { bucket: day, uses: 0, failed: 0, chats: 0, credits: 0, totalTokens: 0, historyUses: 0, byApp: {} };
  });
};

// ₹ per app in one bucket, the apps that are not guest chats folded into "other"
const spendByApp = (byApp = {}) => {
  const row = Object.fromEntries(USAGE_APPS.map((a) => [a.id, 0]));
  for (const [app, credits] of Object.entries(byApp)) row[usageAppOf(app)] += credits;
  return row;
};

const Legend = ({ items }) => (
  <ul className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-app-text-muted" aria-label="Legend">
    {items.map((item) => (
      <li key={item.label} className="flex items-center gap-1.5">
        <span className="size-2.5 rounded-sm" style={{ background: item.color }} aria-hidden />
        {item.label}
      </li>
    ))}
  </ul>
);

const ChartTooltip = ({ active, payload, label, interval }) => {
  if (!active || !payload?.length) return null;
  const row = payload[0].payload;
  return (
    <div style={tooltipProps.contentStyle} className="min-w-44 px-3 py-2">
      <p style={tooltipProps.labelStyle} className="mb-1">{bucketLabel(label, interval)}</p>
      <dl className="grid grid-cols-[1fr_auto] gap-x-4 gap-y-0.5 text-xs tabular-nums">
        <dt>Spent</dt>
        <dd className="text-right font-semibold">{formatCredits(row.credits)}</dd>
        <dt>AI uses</dt>
        <dd className="text-right">{formatCount(row.uses)}</dd>
        {row.failed > 0 && (
          <>
            <dt>Failed (not charged)</dt>
            <dd className="text-right">{formatCount(row.failed)}</dd>
          </>
        )}
        <dt>Chats</dt>
        <dd className="text-right">{formatCount(row.chats)}</dd>
        <dt>Tokens</dt>
        <dd className="text-right">{formatTokens(row.totalTokens)}</dd>
      </dl>
    </div>
  );
};

const BAR = { maxBarSize: 28, stroke: "var(--app-surface)", strokeWidth: 1 };

// The wallet's usage: what was spent, on how many AI uses and chats, per day, per app, per
// chat and per reply. Everything below follows the period and app picked here.
const UsageInsights = () => {
  const [period, setPeriod] = useState(30);
  const [app, setApp] = useState("all");
  const chatApps = useChatApps();
  const appFilters = [{ value: "all", label: "All apps" }, ...chatApps.map((a) => ({ value: a.id, label: a.label }))];

  const from = period === "all" ? undefined : new Date(`${toISODate(addDays(new Date(), -(period - 1)))}T00:00:00`).toISOString();
  const interval = period === "all" || period === 90 ? "week" : "day";
  const filters = { from, group: app === "all" ? undefined : app };
  const { data, isLoading, isFetching, error, refetch } = useGetAiUsageActivityQuery({ ...filters, interval });

  const rows = useMemo(() => {
    const buckets = data?.buckets ?? [];
    const filled = interval === "day" && typeof period === "number" ? withQuietDays(buckets, period) : buckets;
    return filled.map((b) => ({ ...b, answered: b.uses - b.failed, ...spendByApp(b.byApp) }));
  }, [data, interval, period]);

  const totals = data?.totals;
  const appsShown = app === "all" ? USAGE_APPS.filter((a) => rows.some((r) => r[a.id] > 0)) : USAGE_APPS.filter((a) => a.id === app);
  const failedShare = totals?.uses ? Math.round((totals.failed / totals.uses) * 100) : 0;

  return (
    <section aria-labelledby="ai-usage-title" className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 id="ai-usage-title" className="text-base font-semibold text-app-text">AI usage</h3>
          <p className="text-sm text-app-text-muted">Every AI reply and tool use, what it cost, and for which chat.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Segmented label="Period" options={PERIODS} value={period} onChange={setPeriod} />
          <Segmented label="App" options={appFilters} value={app} onChange={setApp} />
        </div>
      </div>

      {error ? (
        <ErrorState message={getApiErrorMessage(error, "Couldn't load your AI usage.")} onRetry={refetch} />
      ) : isLoading ? (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
          {Array.from({ length: 5 }, (_, i) => <Skeleton key={i} className="h-28" />)}
        </div>
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
            <StatCard label="Spent" value={formatCredits(totals.credits)} icon={IndianRupee} caption={`${formatTokens(totals.totalTokens)} tokens`} />
            <StatCard label="AI uses" value={formatCount(totals.uses)} icon={Bot} caption="replies, drafts and other AI work" />
            <StatCard label="Chats served" value={formatCount(totals.chats)} icon={MessagesSquare} caption="guests the AI answered" />
            <StatCard
              label="Average per use"
              value={formatPerUse(totals.avgCreditsPerUse)}
              icon={Receipt}
              caption={totals.maxCreditsPerUse ? `highest ${formatPerUse(totals.maxCreditsPerUse)}` : "of charged uses"}
            />
            <StatCard
              label="Failed"
              value={formatCount(totals.failed)}
              icon={AlertTriangle}
              caption={totals.failed ? `${failedShare}% of uses · never charged` : "none in this period"}
            />
          </div>

          {totals.historyUses > 0 && (
            <p className="flex items-start gap-2 rounded-lg bg-app-surface-secondary px-3 py-2 text-xs text-app-text-muted">
              <Icon icon={History} size="sm" className="mt-0.5 shrink-0" />
              {formatCount(totals.historyUses)} of these uses are from before every AI use was charged. They are shown
              for your records at ₹0 and were never taken from your wallet.
            </p>
          )}

          {totals.uses === 0 ? (
            <Card>
              <EmptyState icon={Bot} title="No AI usage in this period" description="AI replies and tools used in this period show up here." />
            </Card>
          ) : (
            <div className={`grid gap-4 xl:grid-cols-2 ${isFetching ? "opacity-70" : ""}`}>
              <Card
                title="Spent per day"
                description={app === "all" ? "Taken from the wallet, by app" : "Taken from the wallet"}
                actions={appsShown.length > 1 ? <Legend items={appsShown} /> : null}
              >
                <div className="h-64" role="img" aria-label="Rupees spent per period; the same numbers are in the tables below">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={rows} margin={{ top: 8, right: 4, left: 0, bottom: 0 }}>
                      <CartesianGrid {...gridProps} />
                      <XAxis dataKey="bucket" {...axisProps} tickFormatter={(b) => bucketLabel(b, interval)} minTickGap={16} />
                      <YAxis {...axisProps} width={52} tickFormatter={(v) => formatCredits(v)} />
                      <Tooltip content={<ChartTooltip interval={interval} />} cursor={tooltipProps.cursor} />
                      {appsShown.map((a, i) => (
                        <Bar
                          key={a.id}
                          dataKey={a.id}
                          name={a.label}
                          stackId="spend"
                          fill={a.color}
                          radius={i === appsShown.length - 1 ? [4, 4, 0, 0] : 0}
                          {...BAR}
                        />
                      ))}
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </Card>

              <Card
                title="AI uses per day"
                description="Each reply or tool use; failed ones are never charged"
                actions={<Legend items={[{ label: "Answered", color: ANSWERED_COLOR }, { label: "Failed", color: FAILED_COLOR }]} />}
              >
                <div className="h-64" role="img" aria-label="AI uses per period, answered and failed; the same numbers are in the tables below">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={rows} margin={{ top: 8, right: 4, left: 0, bottom: 0 }}>
                      <CartesianGrid {...gridProps} />
                      <XAxis dataKey="bucket" {...axisProps} tickFormatter={(b) => bucketLabel(b, interval)} minTickGap={16} />
                      <YAxis {...axisProps} width={40} allowDecimals={false} tickFormatter={formatCompact} />
                      <Tooltip content={<ChartTooltip interval={interval} />} cursor={tooltipProps.cursor} />
                      <Bar dataKey="answered" name="Answered" stackId="uses" fill={ANSWERED_COLOR} {...BAR} />
                      <Bar dataKey="failed" name="Failed" stackId="uses" fill={FAILED_COLOR} radius={[4, 4, 0, 0]} {...BAR} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </Card>
            </div>
          )}

          <ChatUsageTable from={from} app={app} />
          <AiUsesTable from={from} app={app} />
        </>
      )}
    </section>
  );
};

export default UsageInsights;
