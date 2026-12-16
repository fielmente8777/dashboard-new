import { BarChart3, Table2 } from "lucide-react";
import { useMemo, useState } from "react";
import { Bar, BarChart, CartesianGrid, LabelList, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { CHART_COLORS, axisProps, gridProps, tooltipProps } from "../../../components/Charts/chartTheme";
import Icon from "../../../components/ui/Icon";
import IconButton from "../../../components/ui/IconButton";
import Segmented from "../../../components/ui/Segmented";
import { Skeleton } from "../../../components/ui/States";
import { Sources } from "../../../data/constant";
import { BookingReport } from "../bookingReport";
import { formatMoney } from "../../../utils/currency/CurrencyConverter.js";

// one series per chart, so one hue (checked against both chart surfaces)
const BAR_COLOR = CHART_COLORS[0];
const SOURCE_LABELS = Object.fromEntries(Sources.map((s) => [s.value, s.label]));

const RANGES = [
  { value: 6, label: "6 months" },
  { value: 12, label: "12 months" },
];
const METRICS = [
  { value: "bookings", label: "Bookings" },
  { value: "value", label: "Value" },
];

// the currency picked in the top bar
const rupees = (n) => formatMoney(Number(n || 0), { digits: 0 });
const fmt = (metric) => (metric === "value" ? (v) => formatMoney(Number(v || 0), { compact: true }) : (v) => Number(v || 0).toLocaleString("en-IN"));
const pad = (n) => String(n).padStart(2, "0");

// the last `count` months, oldest first: [{ key: "2026-07", label: "Jul" }]
const lastMonths = (count) => {
  const now = new Date();
  return Array.from({ length: count }, (_, i) => {
    const d = new Date(now.getFullYear(), now.getMonth() - (count - 1 - i), 1);
    const spansYears = count > now.getMonth() + 1;
    return {
      key: `${d.getFullYear()}-${pad(d.getMonth() + 1)}`,
      label: d.toLocaleDateString("en-IN", { month: "short", ...(spansYears && { year: "2-digit" }) }),
    };
  });
};

const MonthTooltip = ({ active, payload }) => {
  if (!active || !payload?.length) return null;
  const row = payload[0].payload;
  return (
    <div style={tooltipProps.contentStyle} className="px-3 py-2">
      <p style={tooltipProps.labelStyle}>{row.full}</p>
      <p>{row.bookings} bookings · {rupees(row.value)}</p>
      {row.cancelled > 0 && <p className="opacity-80">{row.cancelled} cancelled (not in value)</p>}
    </div>
  );
};

const RowTooltip = ({ active, payload }) => {
  if (!active || !payload?.length) return null;
  const row = payload[0].payload;
  return (
    <div style={tooltipProps.contentStyle} className="px-3 py-2">
      <p style={tooltipProps.labelStyle}>{row.name}</p>
      <p>{row.bookings} bookings · {rupees(row.value)}</p>
    </div>
  );
};

// a breakdown as horizontal bars, biggest first, at most 6 rows
const Breakdown = ({ title, rows, metric, empty }) => {
  const data = [...rows].sort((a, b) => b[metric] - a[metric]).slice(0, 6);
  return (
    <section className="min-w-0 rounded-xl border border-app-border! bg-app-surface p-4">
      <h3 className="text-sm font-semibold text-app-text">{title}</h3>
      {data.length === 0 ? (
        <p className="mt-3 text-xs text-app-text-faint">{empty}</p>
      ) : (
        <div style={{ height: 40 + data.length * 34 }} className="mt-2 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={data} layout="vertical" margin={{ top: 4, right: 56, left: 0, bottom: 4 }}>
              <XAxis type="number" hide />
              <YAxis
                type="category"
                dataKey="name"
                width={112}
                {...axisProps}
                tickFormatter={(v) => (String(v).length > 16 ? `${String(v).slice(0, 15)}…` : v)}
              />
              <Tooltip content={<RowTooltip />} cursor={{ fill: "rgba(127,127,127,0.08)" }} />
              <Bar dataKey={metric} fill={BAR_COLOR} radius={[0, 4, 4, 0]} barSize={14} isAnimationActive={false}>
                <LabelList dataKey={metric} position="right" formatter={fmt(metric)} style={{ fontSize: 11, fill: "var(--app-text-muted)" }} />
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}
    </section>
  );
};

// Booking analytics on the Reservation desk: bookings (or their value) month by month,
// then where they came from, how they were paid, who made them and who was on the lead.
// By booking date; cancelled bookings are counted but not valued.
//   bookings  the bookings in view   names  { email: team member name }
const BookingAnalytics = ({ bookings, names, loading, scope }) => {
  const [range, setRange] = useState(6);
  const [metric, setMetric] = useState("bookings");
  const [asTable, setAsTable] = useState(false);

  const months = useMemo(() => lastMonths(range), [range]);
  const inRange = useMemo(() => {
    const from = `${months[0].key}-01`;
    return BookingReport.filter(bookings, { from, dateBy: "booked" });
  }, [bookings, months]);

  const report = useMemo(
    () => BookingReport.build(inRange, { names, sourceLabels: SOURCE_LABELS }),
    [inRange, names],
  );

  const monthly = useMemo(() => {
    const byKey = Object.fromEntries(report.byMonth.map((r) => [r.name, r]));
    return months.map((m) => {
      const r = byKey[m.key];
      const [y, mo] = m.key.split("-").map(Number);
      return {
        label: m.label,
        full: new Date(y, mo - 1, 1).toLocaleDateString("en-IN", { month: "long", year: "numeric" }),
        bookings: r?.bookings ?? 0,
        cancelled: r?.cancelled ?? 0,
        value: r?.value ?? 0,
      };
    });
  }, [report.byMonth, months]);

  const asRows = (list) => list.map((r) => ({ name: r.name, bookings: r.bookings, value: r.value }));
  const s = report.summary;

  return (
    <section className="space-y-3" aria-labelledby="booking-analytics-title">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 id="booking-analytics-title" className="flex items-center gap-2 text-base font-semibold text-app-text">
            <Icon icon={BarChart3} size="sm" className="text-app-text-muted" />
            Booking analytics
          </h2>
          <p className="text-xs text-app-text-muted">
            By booking date, last {range} months {scope}. Cancelled bookings are counted but not valued.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Segmented label="Period" options={RANGES} value={range} onChange={setRange} />
          <Segmented label="Show" options={METRICS} value={metric} onChange={setMetric} />
        </div>
      </div>

      {loading ? (
        <div className="grid gap-3 lg:grid-cols-3">
          <Skeleton className="h-72 lg:col-span-3" />
        </div>
      ) : (
        <>
          <section className="rounded-xl border border-app-border! bg-app-surface p-4">
            <div className="mb-3 flex flex-wrap items-start justify-between gap-3">
              <div>
                <h3 className="text-sm font-semibold text-app-text">
                  {metric === "value" ? "Booking value" : "Bookings"} per month
                </h3>
                <p className="mt-0.5 text-2xl font-semibold tabular-nums text-app-text">
                  {metric === "value" ? rupees(s.value) : s.bookings.toLocaleString("en-IN")}
                </p>
                <p className="text-xs text-app-text-muted">
                  {[
                    `${s.cancelled} cancelled`,
                    `avg ${rupees(s.averageValue)} a booking`,
                    s.averageRate ? `${rupees(s.averageRate)} a room night` : null,
                    `${rupees(s.paidValue)} fully paid`,
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                </p>
              </div>
              <IconButton
                icon={asTable ? BarChart3 : Table2}
                label={asTable ? "Show as chart" : "Show as table"}
                onClick={() => setAsTable(!asTable)}
              />
            </div>

            {asTable ? (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="text-left text-xs text-app-text-muted">
                      <th className="py-1.5 pr-3 font-medium">Month</th>
                      <th className="py-1.5 pr-3 text-right font-medium">Bookings</th>
                      <th className="py-1.5 pr-3 text-right font-medium">Cancelled</th>
                      <th className="py-1.5 text-right font-medium">Value</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-app-border">
                    {monthly.map((m) => (
                      <tr key={m.full}>
                        <td className="py-1.5 pr-3 text-app-text">{m.full}</td>
                        <td className="py-1.5 pr-3 text-right tabular-nums">{m.bookings}</td>
                        <td className="py-1.5 pr-3 text-right tabular-nums">{m.cancelled}</td>
                        <td className="py-1.5 text-right tabular-nums">{rupees(m.value)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={monthly} margin={{ top: 8, right: 8, left: -8, bottom: 0 }}>
                    <CartesianGrid {...gridProps} />
                    <XAxis dataKey="label" {...axisProps} />
                    <YAxis {...axisProps} allowDecimals={false} tickFormatter={fmt(metric)} width={56} />
                    <Tooltip content={<MonthTooltip />} cursor={tooltipProps.cursor} />
                    <Bar dataKey={metric} fill={BAR_COLOR} radius={[4, 4, 0, 0]} maxBarSize={36} isAnimationActive={false} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </section>

          <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-4">
            <Breakdown title="By channel" rows={asRows(report.byVia)} metric={metric} empty="No bookings in this period." />
            <Breakdown title="By payment" rows={asRows(report.byPayment)} metric={metric} empty="No bookings in this period." />
            <Breakdown
              title="By team member"
              rows={asRows(report.byConvertedBy)}
              metric={metric}
              empty="No booking made in the dashboard yet. New bookings and lead conversions show here."
            />
            <Breakdown
              title="By lead Attempted by"
              rows={asRows(report.byAssignedTo)}
              metric={metric}
              empty="No booking from a lead in this period."
            />
          </div>
        </>
      )}
    </section>
  );
};

export default BookingAnalytics;
