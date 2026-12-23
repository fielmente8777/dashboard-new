import { useState } from "react";
import { Link } from "react-router-dom";
import { Bar, BarChart, CartesianGrid, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import {
  formatCount,
  formatCredits,
  formatDateTime,
  formatPerUse,
  formatTokens,
  failureText,
  serviceLabel,
} from "../../../components/AiCredits/aiCredits";
import { axisProps, gridProps, tooltipProps } from "../../../components/Charts/chartTheme";
import Badge from "../../../components/ui/Badge";
import DataTable from "../../../components/ui/DataTable";
import Drawer from "../../../components/ui/Drawer";
import { ErrorState, Skeleton } from "../../../components/ui/States";
import TablePagination from "../../../components/ui/TablePagination";
import { getApiErrorMessage } from "../../../redux/api/baseApi";
import { useGetAiUsesQuery } from "../../../redux/api/aiCreditsApi";
import { leadViewPath } from "../../../routes/paths";

const FAILED_COLOR = "var(--color-red-500, #e34948)";

const Stat = ({ label, value }) => (
  <div className="rounded-lg border border-app-border! p-3">
    <p className="text-xs text-app-text-muted">{label}</p>
    <p className="mt-0.5 text-lg font-semibold tabular-nums text-app-text">{value}</p>
  </div>
);

export const UseStatus = ({ use }) =>
  use.status === "failed" ? (
    <Badge tone="red">{failureText(use.error)}</Badge>
  ) : use.history ? (
    <Badge tone="gray">Before billing</Badge>
  ) : (
    <Badge tone="green">Answered</Badge>
  );

const ReplyTooltip = ({ active, payload }) => {
  if (!active || !payload?.length) return null;
  const use = payload[0].payload;
  return (
    <div style={tooltipProps.contentStyle} className="px-3 py-2 text-xs">
      <p style={tooltipProps.labelStyle}>{formatDateTime(use.at)}</p>
      <p className="mt-1 tabular-nums">
        {formatPerUse(use.credits)} · {formatTokens(use.totalTokens)} tokens · {use.calls} AI step{use.calls === 1 ? "" : "s"}
      </p>
      <p className="text-app-text-muted">{use.status === "failed" ? `${failureText(use.error)}: not charged` : serviceLabel(use.service)}</p>
    </div>
  );
};

const columns = [
  { key: "at", header: "Time", className: "whitespace-nowrap text-app-text-muted", render: (u) => formatDateTime(u.at) },
  { key: "service", header: "What", render: (u) => serviceLabel(u.service) },
  { key: "credits", header: "Cost", className: "text-right tabular-nums font-medium", render: (u) => formatPerUse(u.credits) },
  { key: "tokens", header: "Tokens", className: "text-right tabular-nums text-app-text-muted", render: (u) => formatTokens(u.totalTokens) },
  { key: "status", header: "Status", render: (u) => <UseStatus use={u} /> },
];

// One lead's chat: its totals, a link to the lead, a bar per AI reply (what each cost), and the list of replies.
const ChatUsageDrawer = ({ chat, from, onClose }) => {
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(25);
  const { data, isLoading, isFetching, error, refetch } = useGetAiUsesQuery(
    { chatId: chat?.chatId, group: chat?.group, from, page, limit },
    { skip: !chat },
  );
  const uses = data?.items ?? [];
  // oldest first on the chart, so it reads left to right like the chat
  const bars = [...uses].reverse().map((u, i) => ({ ...u, n: i + 1 }));

  return (
    <Drawer
      open={Boolean(chat)}
      title={chat?.lead?.name || chat?.name || chat?.contact || "Chat"}
      description={[chat?.contact, chat?.lead?.stage, chat?.lead?.source].filter(Boolean).join(" · ")}
      header={
        chat?.lead ? (
          <Link
            to={leadViewPath(chat.lead.id, { hid: chat.lead.hid, query: { hid: chat.lead.hid } })}
            className="text-sm font-medium text-blue-600 hover:underline dark:text-blue-400"
          >
            Open this lead
          </Link>
        ) : null
      }
      onClose={() => {
        setPage(1);
        onClose();
      }}
    >
      {chat && (
        <div className="space-y-5">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <Stat label="AI replies" value={formatCount(chat.requests - (chat.failed ?? 0))} />
            <Stat label="Credits used" value={formatPerUse(chat.credits)} />
            <Stat label="Per reply" value={chat.requests > (chat.failed ?? 0) ? formatPerUse(chat.credits / (chat.requests - (chat.failed ?? 0))) : "—"} />
            <Stat label="Tokens" value={formatTokens(chat.totalTokens)} />
          </div>

          {error ? (
            <ErrorState message={getApiErrorMessage(error, "Couldn't load this chat's replies.")} onRetry={refetch} />
          ) : isLoading ? (
            <Skeleton className="h-48" />
          ) : (
            <>
              <div>
                <p className="mb-1 text-sm font-medium text-app-text">Cost of each reply</p>
                <p className="mb-2 text-xs text-app-text-muted">
                  The {formatCount(bars.length)} replies on this page, oldest first. Failed replies (red) cost nothing.
                </p>
                <div className="h-44" role="img" aria-label="Cost of each AI reply in this chat; the same numbers are in the list below">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={bars} margin={{ top: 4, right: 4, left: 0, bottom: 0 }}>
                      <CartesianGrid {...gridProps} />
                      <XAxis dataKey="n" {...axisProps} minTickGap={8} />
                      <YAxis {...axisProps} width={48} tickFormatter={(v) => formatCredits(v)} />
                      <Tooltip content={<ReplyTooltip />} cursor={tooltipProps.cursor} />
                      <Bar dataKey={(u) => (u.status === "failed" ? 0.02 : u.credits)} radius={[4, 4, 0, 0]} maxBarSize={18}>
                        {bars.map((u) => (
                          <Cell key={u.requestId} fill={u.status === "failed" ? FAILED_COLOR : "var(--chart-1)"} />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>

              <DataTable columns={columns} rows={uses} rowKey={(u) => u.requestId} loading={isFetching} emptyMessage="No replies in this period" />
              <TablePagination
                page={page}
                limit={limit}
                total={data?.pagination?.total ?? 0}
                totalPages={data?.pagination?.totalPages}
                onPageChange={setPage}
                onLimitChange={(value) => {
                  setLimit(value);
                  setPage(1);
                }}
                itemLabel="replies"
              />
            </>
          )}
        </div>
      )}
    </Drawer>
  );
};

export default ChatUsageDrawer;
