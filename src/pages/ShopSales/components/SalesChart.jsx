import { Bar, CartesianGrid, ComposedChart, Line, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { CHART_COLORS, axisProps, gridProps, tooltipProps } from "../../../components/Charts/chartTheme";
import Card from "../../../components/ui/Card";
import { count, money, moneyShort } from "../shopFormat";

const SALES = CHART_COLORS[0];
const SPEND = CHART_COLORS[1];

const Key = ({ color, line = false, children }) => (
  <span className="inline-flex items-center gap-1.5 text-xs text-app-text-muted">
    <span aria-hidden className={line ? "h-0.5 w-4 rounded-full" : "size-2.5 rounded-sm"} style={{ background: color }} />
    {children}
  </span>
);

const Line2 = ({ label, value }) => (
  <p className="flex justify-between gap-6">
    <span className="text-app-text-muted">{label}</span>
    <span className="font-medium tabular-nums">{value}</span>
  </p>
);

const Tip = ({ active, payload, currency }) => {
  const row = active && payload?.[0]?.payload;
  if (!row) return null;
  return (
    <div className="space-y-0.5 px-3 py-2 text-xs" style={tooltipProps.contentStyle}>
      <p className="mb-1 font-semibold">{row.label}</p>
      <Line2 label="Shop sales" value={money(row.sales, currency)} />
      <Line2 label="Orders" value={count(row.orders)} />
      {row.google != null && <Line2 label="Google Ads spend" value={money(row.google, currency)} />}
      {row.meta != null && <Line2 label="Meta ads spend" value={money(row.meta, currency)} />}
    </div>
  );
};

// Sales (bars) and ad spend (line), both money on the same axis.
const SalesChart = ({ rows, unit, currency, waitingForMeta }) => {
  const hasSpend = rows.some((r) => r.spend != null);
  return (
    <Card
      title="Shop sales and ad spend"
      description={`Per ${unit}${waitingForMeta ? " · Meta's spend is still loading" : ""}`}
      actions={
        <div className="flex flex-wrap items-center gap-4">
          <Key color={SALES}>Shop sales</Key>
          {hasSpend && (
            <Key color={SPEND} line>
              Ad spend
            </Key>
          )}
        </div>
      }
    >
      <div className="h-72">
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart data={rows} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
            <CartesianGrid {...gridProps} />
            <XAxis dataKey="label" minTickGap={24} {...axisProps} />
            <YAxis tickFormatter={(v) => moneyShort(v, currency)} width={56} {...axisProps} />
            <Tooltip cursor={tooltipProps.cursor} content={<Tip currency={currency} />} />
            <Bar dataKey="sales" fill={SALES} radius={[4, 4, 0, 0]} maxBarSize={24} isAnimationActive={false} />
            {hasSpend && (
              <Line type="monotone" dataKey="spend" stroke={SPEND} strokeWidth={2} dot={rows.length === 1} activeDot={{ r: 4 }} isAnimationActive={false} />
            )}
          </ComposedChart>
        </ResponsiveContainer>
      </div>
    </Card>
  );
};

export default SalesChart;
