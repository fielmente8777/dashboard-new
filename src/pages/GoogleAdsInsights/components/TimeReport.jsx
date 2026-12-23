import { Clock } from "lucide-react";
import { useMemo, useState } from "react";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import {
  CHART_COLORS,
  axisProps,
  formatCompact,
  gridProps,
  tooltipProps,
} from "../../../components/Charts/chartTheme";
import Card from "../../../components/ui/Card";
import Segmented from "../../../components/ui/Segmented";
import { EmptyState, ErrorState, Skeleton } from "../../../components/ui/States";
import { useAdsInsights } from "../hooks/useAdsInsights";
import { WEEKDAYS, formatCurrency, formatCurrencyCompact, formatNumber } from "../googleAdsUtils";
import { NotSynced } from "./InsightTable";
import { WholeCampaignNote } from "./InsightReports";

const METRICS = [
  { value: "clicks", label: "Clicks", format: formatNumber, axis: formatCompact },
  { value: "impressions", label: "Impr.", format: formatNumber, axis: formatCompact },
  { value: "cost", label: "Cost", format: formatCurrency, axis: formatCurrencyCompact },
  { value: "conversions", label: "Conv.", format: formatNumber, axis: formatCompact },
];

// "0" -> "12 am", "13" -> "1 pm"
const hourLabel = (h) => `${h % 12 || 12} ${h < 12 ? "am" : "pm"}`;

const Bars = ({ data, dataKey, metric, color, height = 220 }) => (
  <div style={{ height }}>
    <ResponsiveContainer width="100%" height="100%">
      <BarChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
        <CartesianGrid {...gridProps} />
        <XAxis dataKey={dataKey} {...axisProps} interval="preserveStartEnd" minTickGap={8} />
        <YAxis {...axisProps} width={52} tickFormatter={metric.axis} />
        <Tooltip {...tooltipProps} formatter={(value) => [metric.format(value), metric.label]} />
        <Bar dataKey="value" fill={color} radius={[4, 4, 0, 0]} maxBarSize={36} />
      </BarChart>
    </ResponsiveContainer>
  </div>
);

// When ads ran: per hour of the day and per day of the week, as in Google
// Ads' "When ads showed" report.
const TimeReport = ({ selection, range, onSync, syncing }) => {
  const query = useAdsInsights("hour", selection, range);
  const [metricKey, setMetricKey] = useState("clicks");
  const metric = METRICS.find((m) => m.value === metricKey);

  const { hours, days, best, empty } = useMemo(() => {
    const h = (query.data?.hours || []).map((row) => ({ name: hourLabel(row.hour), value: row[metricKey] || 0 }));
    const d = (query.data?.days || []).map((row) => ({ name: WEEKDAYS[row.day - 1], value: row[metricKey] || 0 }));
    const top = (list) => list.reduce((a, b) => (b.value > (a?.value || 0) ? b : a), null);
    return { hours: h, days: d, best: { hour: top(h), day: top(d) }, empty: !h.some((x) => x.value) };
  }, [query.data, metricKey]);

  if (query.isError) return <ErrorState message="Couldn't load the hours." onRetry={query.refetch} />;
  if (query.isLoading) return <Skeleton className="h-72" />;
  if (!query.synced) return <NotSynced what="Hours and days" onSync={onSync} syncing={syncing} />;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-app-text-muted">
          {empty
            ? "Nothing in these dates."
            : `Best hour: ${best.hour?.name} · best day: ${best.day?.name} (by ${metric.label.toLowerCase()})`}
        </p>
        <Segmented label="Metric" options={METRICS} value={metricKey} onChange={setMetricKey} />
      </div>
      <WholeCampaignNote show={query.wholeCampaign} />
      {empty ? (
        <EmptyState icon={Clock} title="No activity in these dates" />
      ) : (
        <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
          <Card title="Hour of the day" description="In the account's time zone" className="xl:col-span-2">
            <Bars data={hours} dataKey="name" metric={metric} color={CHART_COLORS[0]} />
          </Card>
          <Card title="Day of the week">
            <Bars data={days} dataKey="name" metric={metric} color={CHART_COLORS[2]} />
          </Card>
        </div>
      )}
    </div>
  );
};

export default TimeReport;
