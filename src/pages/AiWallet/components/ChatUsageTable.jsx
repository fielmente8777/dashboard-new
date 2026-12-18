import { ChevronRight } from "lucide-react";
import { useState } from "react";
import { CHAT_APPS, formatCount, formatCredits, formatDateTime, formatPerUse, formatTokens } from "../../../components/AiCredits/aiCredits";
import Card from "../../../components/ui/Card";
import DataTable from "../../../components/ui/DataTable";
import Icon from "../../../components/ui/Icon";
import Segmented from "../../../components/ui/Segmented";
import { ErrorState } from "../../../components/ui/States";
import TablePagination from "../../../components/ui/TablePagination";
import { getApiErrorMessage } from "../../../redux/api/baseApi";
import { useGetAiUsageChatsQuery } from "../../../redux/api/aiCreditsApi";
import ChatUsageDrawer from "./ChatUsageDrawer";

const APP_TABS = CHAT_APPS.map((a) => ({ value: a.id, label: a.label }));

// One row per guest chat: how many AI replies it got and what they cost. The bar shows each
// chat's spend against the busiest chat on the page. Opening a chat shows every reply in it.
const ChatUsageTable = ({ from, app }) => {
  const [picked, setPicked] = useState("whatsapp");
  const group = app !== "all" && app !== "other" ? app : picked;
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);
  const [open, setOpen] = useState(null);
  const { data, isLoading, isFetching, error, refetch } = useGetAiUsageChatsQuery({ group, from, page, limit });
  const items = data?.items ?? [];
  const top = Math.max(...items.map((c) => c.requests), 1);

  const columns = [
    {
      key: "chat",
      header: "Chat",
      render: (c) =>
        c.chatId ? (
          <span className="block min-w-0">
            <span className="block truncate font-medium text-app-text">{c.name || c.contact || "Guest"}</span>
            {c.name && c.contact && <span className="block truncate text-xs text-app-text-muted">{c.contact}</span>}
          </span>
        ) : (
          <span className="text-app-text-muted">Not linked to a chat</span>
        ),
    },
    {
      key: "requests",
      header: "AI replies",
      className: "tabular-nums",
      render: (c) => (
        <span className="flex items-center gap-2">
          <span className="w-8 text-right">{formatCount(c.requests)}</span>
          <span className="hidden h-1.5 w-24 overflow-hidden rounded-full bg-app-surface-secondary sm:block" aria-hidden>
            <span className="block h-full rounded-full bg-[var(--chart-1)]" style={{ width: `${(c.requests / top) * 100}%` }} />
          </span>
        </span>
      ),
    },
    { key: "credits", header: "Spent", className: "text-right tabular-nums font-medium", render: (c) => formatCredits(c.credits) },
    {
      key: "avg",
      header: "Per reply",
      className: "text-right tabular-nums",
      render: (c) => (c.requests ? formatPerUse(c.credits / c.requests) : "—"),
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
      title="Usage per chat"
      description="Which guests the AI answered, and what each chat cost. Open a chat to see every reply."
      actions={
        app === "all" || app === "other" ? (
          <Segmented
            label="Chats from"
            options={APP_TABS}
            value={picked}
            onChange={(value) => {
              setPicked(value);
              setPage(1);
            }}
          />
        ) : null
      }
    >
      {error ? (
        <ErrorState message={getApiErrorMessage(error, "Couldn't load chats.")} onRetry={refetch} />
      ) : (
        <div className="space-y-3">
          <DataTable
            columns={columns}
            rows={items}
            rowKey={(c) => c.chatId ?? "none"}
            loading={isLoading || isFetching}
            onRowClick={(c) => c.chatId && setOpen({ ...c, group })}
            emptyMessage="No AI replies in chats in this period"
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
            itemLabel="chats"
          />
        </div>
      )}
      <ChatUsageDrawer chat={open} from={from} onClose={() => setOpen(null)} />
    </Card>
  );
};

export default ChatUsageTable;
