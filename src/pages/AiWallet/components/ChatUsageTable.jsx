import { ChevronRight, Search } from "lucide-react";
import { useEffect, useState } from "react";
import {
  CHAT_APPS,
  formatCount,
  formatDateTime,
  formatPerUse,
  formatTokens,
} from "../../../components/AiCredits/aiCredits";
import { useChatApps } from "../../../components/AiCredits/useChatApps";
import Card from "../../../components/ui/Card";
import DataTable from "../../../components/ui/DataTable";
import Icon from "../../../components/ui/Icon";
import Segmented from "../../../components/ui/Segmented";
import { ErrorState } from "../../../components/ui/States";
import TablePagination from "../../../components/ui/TablePagination";
import useDebounce from "../../../hooks/useDebounce";
import { getApiErrorMessage } from "../../../redux/api/baseApi";
import { useGetAiUsageChatsQuery } from "../../../redux/api/aiCreditsApi";
import ChatUsageDrawer from "./ChatUsageDrawer";

const appOf = (id) => CHAT_APPS.find((a) => a.id === id);
const answered = (chat) => chat.requests - (chat.failed ?? 0);

// "12%", or "<1%" for a small share that isn't nothing
const shareText = (part, whole) => {
  if (!whole || !part) return "—";
  const share = (part / whole) * 100;
  return share < 1 ? "<1%" : `${Math.round(share)}%`;
};

// One row per lead (guest chat): the replies it got from the AI and exactly what they cost, dearest
// first. Opening a row shows every reply in that chat, each with its own cost.
const ChatUsageTable = ({ from, app }) => {
  const [picked, setPicked] = useState("all");
  const chatApps = useChatApps();
  const appTabs = [{ value: "all", label: "All" }, ...chatApps.map((a) => ({ value: a.id, label: a.label }))];
  const pageApp = app !== "all" && app !== "other" ? app : null;
  const group = pageApp ?? (picked === "all" ? undefined : picked);
  const [text, setText] = useState("");
  const search = useDebounce(text.trim(), 400);
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);
  const [open, setOpen] = useState(null);
  // a new period, app or search starts again from the first page
  useEffect(() => setPage(1), [from, group, search]);

  const { data, isLoading, isFetching, error, refetch } = useGetAiUsageChatsQuery({ group, from, search, page, limit });
  const items = data?.items ?? [];
  const spent = data?.totals?.credits ?? 0;

  const columns = [
    {
      key: "lead",
      header: "Lead",
      render: (c) => {
        if (!c.chatId) return <span className="text-app-text-muted">Older replies, not linked to a chat</span>;
        const name = c.lead?.name || c.name || c.contact || "Guest";
        const about = [c.contact !== name && c.contact, c.lead ? c.lead.stage : "Not in Leads"].filter(Boolean);
        return (
          <span className="block min-w-0">
            <span className="block truncate font-medium text-app-text">{name}</span>
            {about.length > 0 && <span className="block truncate text-xs text-app-text-muted">{about.join(" · ")}</span>}
          </span>
        );
      },
    },
    {
      key: "app",
      header: "App",
      className: "whitespace-nowrap",
      render: (c) => (
        <span className="flex items-center gap-1.5">
          <span className="size-2 rounded-sm" style={{ background: appOf(c.app)?.color }} aria-hidden />
          {appOf(c.app)?.label ?? "—"}
        </span>
      ),
    },
    {
      key: "replies",
      header: "AI replies",
      className: "text-right tabular-nums",
      render: (c) => (
        <span>
          {formatCount(answered(c))}
          {c.failed > 0 && <span className="block text-xs text-app-text-muted">{formatCount(c.failed)} failed, free</span>}
        </span>
      ),
    },
    { key: "credits", header: "Credits used", className: "text-right tabular-nums font-medium", render: (c) => formatPerUse(c.credits) },
    { key: "share", header: "Share", className: "text-right tabular-nums text-app-text-muted", render: (c) => shareText(c.credits, spent) },
    {
      key: "avg",
      header: "Per reply",
      className: "text-right tabular-nums",
      render: (c) => (answered(c) > 0 ? formatPerUse(c.credits / answered(c)) : "—"),
    },
    { key: "tokens", header: "Tokens", className: "text-right tabular-nums text-app-text-muted", render: (c) => formatTokens(c.totalTokens) },
    { key: "last", header: "Last reply", className: "text-app-text-muted whitespace-nowrap", render: (c) => formatDateTime(c.lastUsedAt) },
    {
      key: "open",
      header: <span className="sr-only">Open</span>,
      className: "w-8",
      render: (c) => (c.chatId ? <Icon icon={ChevronRight} size="sm" tone="faint" /> : null),
    },
  ];

  return (
    <Card
      title="Credits per lead"
      description={`What the AI's replies to each lead cost (1 credit = ₹1).${
        data?.totals ? ` All leads in this period: ${formatPerUse(spent)}.` : ""
      } Open a lead to see every reply.`}
      actions={
        pageApp ? null : <Segmented label="Leads from" options={appTabs} value={picked} onChange={setPicked} />
      }
    >
      {error ? (
        <ErrorState message={getApiErrorMessage(error, "Couldn't load credits per lead.")} onRetry={refetch} />
      ) : (
        <div className="space-y-3">
          <label className="flex h-9 max-w-xs items-center gap-2 rounded-lg border border-app-border! bg-app-surface px-3 focus-within:border-blue-500!">
            <Icon icon={Search} size="sm" tone="faint" />
            <input
              type="search"
              aria-label="Search leads by chat name or phone"
              placeholder="Chat name or phone"
              value={text}
              onChange={(e) => setText(e.target.value)}
              className="w-full bg-transparent text-sm text-app-text outline-none placeholder:text-app-text-muted"
            />
          </label>
          <DataTable
            columns={columns}
            rows={items}
            rowKey={(c) => `${c.app}:${c.chatId ?? "none"}`}
            loading={isLoading || isFetching}
            onRowClick={(c) => c.chatId && setOpen({ ...c, group: c.app })}
            emptyMessage={search ? "No lead matches this search" : "No AI replies to leads in this period"}
          />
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
            itemLabel="leads"
          />
        </div>
      )}
      <ChatUsageDrawer chat={open} from={from} onClose={() => setOpen(null)} />
    </Card>
  );
};

export default ChatUsageTable;
