import { Download, Info } from "lucide-react";
import { useMemo, useState } from "react";
import { useSelector } from "react-redux";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import {
  CHART_COLORS,
  axisProps,
  formatDayLabel,
  gridProps,
  tooltipProps,
} from "../../../../../components/Charts/chartTheme";
import Button from "../../../../../components/ui/Button";
import Card from "../../../../../components/ui/Card";
import SelectMenu from "../../../../../components/ui/SelectMenu";
import StatCard from "../../../../../components/ui/StatCard";
import { EmptyState, ErrorState, Skeleton } from "../../../../../components/ui/States";
import { useGetWhatsAppStatementQuery } from "../../../../../redux/api/whatsappBusinessApi";
import { formatCount, formatMoney } from "./utils";

// The WhatsApp bill for one month: what was charged, what came back for messages that failed,
// and the bill (charged − refunded), per day, per type and per month. Amounts are saved in
// rupees and shown in the currency picked in the top bar; the download is always in rupees.

const TYPE_LABELS = {
  marketing: "Marketing",
  utility: "Utility",
  authentication: "Login codes",
  service: "Replies (service)",
  other: "Other",
};

const BILL_COLOR = CHART_COLORS[0];

const dayLabel = (day) =>
  new Date(`${day}T00:00:00`).toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short" });

const money = (n) => formatMoney(n, "INR");

const csvCell = (value) => {
  const text = String(value ?? "");
  return /[",\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
};

// the month as a spreadsheet, one row a day and a total, in rupees
const downloadCsv = (statement) => {
  const head = ["Date", "Messages sent", "Failed (refunded)", "Free", "Charged (INR)", "Refunded (INR)", "Bill (INR)", "Added to wallet (INR)"];
  const row = (label, l) => [label, l.sent, l.failed, l.free, l.charged, l.refunded, l.bill, l.added ?? ""];
  const lines = [
    head,
    ...statement.days.map((d) => row(d.day, d)),
    row(`Total ${statement.label}`, statement.totals),
    [],
    ["Type", "Messages sent", "Failed (refunded)", "Free", "Charged (INR)", "Refunded (INR)", "Bill (INR)"],
    ...statement.categories.map((c) => row(TYPE_LABELS[c.category] || c.category, { ...c, added: undefined }).slice(0, 7)),
  ];
  const csv = lines.map((l) => l.map(csvCell).join(",")).join("\r\n");
  const url = URL.createObjectURL(new Blob([`\ufeff${csv}`], { type: "text/csv;charset=utf-8" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = `whatsapp-bill-${statement.month}.csv`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
};

const Th = ({ children, end }) => (
  <th className={`whitespace-nowrap px-3 py-2 text-xs font-medium text-app-text-muted ${end ? "text-right" : "text-left"}`}>
    {children}
  </th>
);
const Td = ({ children, end, strong }) => (
  <td
    className={`whitespace-nowrap px-3 py-2 tabular-nums ${end ? "text-right" : "text-left"} ${
      strong ? "font-semibold text-app-text" : "text-app-text"
    }`}
  >
    {children}
  </td>
);

// one line of numbers: sent, failed, charged, refunded, bill
const LineCells = ({ line, strong }) => (
  <>
    <Td end strong={strong}>{formatCount(line.sent)}</Td>
    <Td end strong={strong}>{line.failed ? formatCount(line.failed) : "—"}</Td>
    <Td end strong={strong}>{money(line.charged)}</Td>
    <Td end strong={strong}>
      <span className={line.refunded ? "text-green-600 dark:text-green-400" : ""}>
        {line.refunded ? `−${money(line.refunded)}` : "—"}
      </span>
    </Td>
    <Td end strong>{money(line.bill)}</Td>
  </>
);

const LineHead = ({ first }) => (
  <tr className="border-b border-app-border!">
    <Th>{first}</Th>
    <Th end>Sent</Th>
    <Th end>Failed</Th>
    <Th end>Charged</Th>
    <Th end>Refunded</Th>
    <Th end>Bill</Th>
  </tr>
);

const Table = ({ children }) => (
  <div className="-mx-4 overflow-x-auto sm:-mx-5">
    <table className="w-full min-w-[560px] text-sm">{children}</table>
  </div>
);

const DailyChart = ({ days }) => (
  <div style={{ height: 220 }} className="w-full">
    <ResponsiveContainer width="100%" height="100%">
      <BarChart data={days} margin={{ top: 8, right: 8, left: -4, bottom: 0 }}>
        <CartesianGrid {...gridProps} />
        <XAxis dataKey="day" tickFormatter={formatDayLabel} {...axisProps} minTickGap={16} />
        <YAxis {...axisProps} width={56} tickFormatter={(v) => money(v)} />
        <Tooltip
          {...tooltipProps}
          labelFormatter={dayLabel}
          formatter={(value, _name, item) => [
            `${money(value)} · ${formatCount(item.payload.sent)} sent${
              item.payload.failed ? `, ${formatCount(item.payload.failed)} failed (${money(item.payload.refunded)} back)` : ""
            }`,
            "Bill",
          ]}
        />
        <Bar dataKey="bill" fill={BILL_COLOR} radius={[4, 4, 0, 0]} maxBarSize={28} />
      </BarChart>
    </ResponsiveContainer>
  </div>
);

const WhatsAppStatement = ({ month, onMonthChange }) => {
  const hid = useSelector((state) => state.userProfile.hid);
  const { data: statement, isFetching, isError, error, refetch } = useGetWhatsAppStatementQuery(
    { hid, month },
    { skip: !hid },
  );
  const [everyDay, setEveryDay] = useState(false);

  const monthOptions = useMemo(
    () => (statement?.months || []).map((m) => ({ value: m.month, label: m.label })),
    [statement?.months],
  );
  const shownDays = useMemo(() => {
    const days = [...(statement?.days || [])].reverse(); // newest first
    return everyDay ? days : days.filter((d) => d.sent || d.added);
  }, [statement?.days, everyDay]);

  if (isError) {
    return <ErrorState message={error?.data?.message || "Couldn't load the statement."} onRetry={refetch} />;
  }
  if (!statement) {
    return (
      <div className="space-y-4">
        <div className="grid gap-3 sm:grid-cols-4">
          {[0, 1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-24" />
          ))}
        </div>
        <Skeleton className="h-64" />
      </div>
    );
  }

  const { totals } = statement;

  return (
    <div className={`space-y-4 ${isFetching ? "opacity-70" : ""}`}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="w-56">
          <SelectMenu
            options={monthOptions}
            value={statement.month}
            onChange={(value) => onMonthChange(value)}
            label="Month"
          />
        </div>
        <Button icon={Download} variant="secondary" onClick={() => downloadCsv(statement)}>
          Download {statement.label}
        </Button>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Messages sent" value={formatCount(totals.sent)} caption={`${formatCount(totals.free)} free`} />
        <StatCard label="Charged" value={money(totals.charged)} />
        <StatCard
          label="Refunded"
          value={money(totals.refunded)}
          caption={`${formatCount(totals.failed)} failed messages, money back`}
        />
        <StatCard label={`Bill for ${statement.label}`} value={money(totals.bill)} caption="Charged − refunded" />
      </div>

      <Card title="Bill per day" description="What each day's messages cost after refunds.">
        {totals.sent ? <DailyChart days={statement.days} /> : <EmptyState title="No messages this month" />}
      </Card>

      {statement.categories.length > 0 && (
        <Card title="By message type">
          <Table>
            <thead>
              <LineHead first="Type" />
            </thead>
            <tbody className="divide-y divide-app-border!">
              {statement.categories.map((c) => (
                <tr key={c.category}>
                  <Td>{TYPE_LABELS[c.category] || c.category}</Td>
                  <LineCells line={c} />
                </tr>
              ))}
              <tr className="border-t border-app-border!">
                <Td strong>Total</Td>
                <LineCells line={totals} strong />
              </tr>
            </tbody>
          </Table>
        </Card>
      )}

      <Card
        title="Day by day"
        actions={
          <Button size="sm" variant="ghost" onClick={() => setEveryDay((v) => !v)}>
            {everyDay ? "Only days with messages" : "Show every day"}
          </Button>
        }
      >
        {shownDays.length ? (
          <Table>
            <thead>
              <tr className="border-b border-app-border!">
                <Th>Date</Th>
                <Th end>Sent</Th>
                <Th end>Failed</Th>
                <Th end>Charged</Th>
                <Th end>Refunded</Th>
                <Th end>Bill</Th>
                <Th end>Added to wallet</Th>
              </tr>
            </thead>
            <tbody className="divide-y divide-app-border!">
              {shownDays.map((d) => (
                <tr key={d.day}>
                  <Td>{dayLabel(d.day)}</Td>
                  <LineCells line={d} />
                  <Td end>{d.added ? `${d.added > 0 ? "+" : "−"}${money(Math.abs(d.added))}` : "—"}</Td>
                </tr>
              ))}
            </tbody>
          </Table>
        ) : (
          <EmptyState title="No messages this month" />
        )}
      </Card>

      {statement.money.length > 0 && (
        <Card title="Added to the wallet" description={`Recharges and changes made by Eazotel in ${statement.label}.`}>
          <ul className="-my-2 divide-y divide-app-border!">
            {statement.money.map((m, i) => (
              <li key={`${m.day}-${i}`} className="flex items-center justify-between gap-3 py-2.5 text-sm">
                <div className="min-w-0">
                  <p className="truncate text-app-text">{m.kind === "recharge" ? "Recharge (paid online)" : m.note}</p>
                  <p className="text-xs text-app-text-faint">{dayLabel(m.day)}</p>
                </div>
                <span
                  className={`shrink-0 font-medium ${m.amount >= 0 ? "text-green-600 dark:text-green-400" : "text-red-600 dark:text-red-400"}`}
                >
                  {m.amount >= 0 ? "+" : "−"}
                  {money(Math.abs(m.amount))}
                </span>
              </li>
            ))}
          </ul>
        </Card>
      )}

      {statement.months.length > 1 && (
        <Card title="Month by month" description="Pick a month to see its days.">
          <Table>
            <thead>
              <LineHead first="Month" />
            </thead>
            <tbody className="divide-y divide-app-border!">
              {statement.months.map((m) => (
                <tr
                  key={m.month}
                  onClick={() => onMonthChange(m.month)}
                  className={`cursor-pointer hover:bg-app-surface-secondary ${m.month === statement.month ? "bg-app-surface-secondary" : ""}`}
                >
                  <Td strong={m.month === statement.month}>{m.label}</Td>
                  <LineCells line={m} />
                </tr>
              ))}
            </tbody>
          </Table>
        </Card>
      )}

      <p className="flex items-start gap-1.5 text-xs text-app-text-faint">
        <Info className="size-3.5 shrink-0 translate-y-0.5" />
        A message that WhatsApp reports as failed gives its money back to the wallet by itself. Wrong numbers
        and campaign messages that were never sent are not charged at all. Days and months are India time.
      </p>
    </div>
  );
};

export default WhatsAppStatement;
