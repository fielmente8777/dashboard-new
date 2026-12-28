import { Activity, Bot, ChevronDown, FileText, Globe, Instagram, MessageCircle } from "lucide-react";
import { useState } from "react";
import { FaFacebookMessenger } from "react-icons/fa6";
import { dayStartISO, formatCredits, formatTokens, usageGroupLabel } from "../../../components/AiCredits/aiCredits";
import { chatUsageColumns, usageColumns } from "../../../components/AiCredits/columns";
import Card from "../../../components/ui/Card";
import DataTable from "../../../components/ui/DataTable";
import Icon from "../../../components/ui/Icon";
import Segmented from "../../../components/ui/Segmented";
import { EmptyState, ErrorState, Skeleton } from "../../../components/ui/States";
import TablePagination from "../../../components/ui/TablePagination";
import { getApiErrorMessage } from "../../../redux/api/baseApi";
import {
  useGetAiUsageBreakdownQuery,
  useGetAiUsageChatsQuery,
  useGetAiUsageQuery,
} from "../../../redux/api/aiCreditsApi";
import { addDays, toISODate } from "../../../utils/datePresets";

const RANGES = [
  { value: 7, label: "7 Days" },
  { value: 30, label: "30 Days" },
  { value: 90, label: "90 Days" },
  { value: "all", label: "All time" },
];

const GROUP_ICONS = {
  whatsapp: MessageCircle,
  whatsapp_template_ai: FileText,
  instagram: Instagram,
  messenger: FaFacebookMessenger,
  website_chatbot: Globe,
  chatbot: Bot,
};

const count = (n, one, many) => `${formatCredits(n)} ${n === 1 ? one : many}`;

// Under an app: the chats that used its credits. Under any other AI service:
// its individual requests.
const GroupDetails = ({ row, from }) => {
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);
  const chats = useGetAiUsageChatsQuery({ group: row.group, from, page, limit }, { skip: !row.byChat });
  const requests = useGetAiUsageQuery({ service: row.group, from, page, limit }, { skip: row.byChat });
  const { data, isFetching, error, refetch } = row.byChat ? chats : requests;

  if (error) {
    return <ErrorState message={getApiErrorMessage(error, "Couldn't load this usage.")} onRetry={refetch} />;
  }
  return (
    <div className="space-y-3">
      <DataTable
        columns={row.byChat ? chatUsageColumns : usageColumns}
        rows={data?.items ?? []}
        rowKey={(item) => (row.byChat ? (item.chatId ?? "unrecorded") : item.id)}
        loading={isFetching}
        emptyMessage="No AI usage in this period"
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
        itemLabel={row.byChat ? "chats" : "entries"}
      />
      {!row.byChat && (
        <p className="text-xs text-app-text-faint">* Estimated: the provider did not report token usage.</p>
      )}
    </div>
  );
};

const UsageGroup = ({ row, from, open, onToggle }) => {
  const panelId = `ai-usage-${row.group}`;
  return (
    <li>
      <button
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={onToggle}
        className="flex w-full items-center gap-3 px-3 py-3 text-left transition-colors hover:bg-app-surface-secondary sm:px-4"
      >
        <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-app-surface-secondary text-app-text-muted">
          <Icon icon={GROUP_ICONS[row.group] ?? Activity} />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-medium text-app-text">{usageGroupLabel(row.group)}</span>
          <span className="block text-xs text-app-text-muted">
            {formatTokens(row.totalTokens)} tokens · {count(row.requests, "AI request", "AI requests")}
            {row.chats > 0 && ` · ${count(row.chats, "chat", "chats")}`}
          </span>
        </span>
        <span className="shrink-0 text-right text-sm font-semibold tabular-nums text-app-text">
          {formatCredits(row.credits)} <span className="font-normal text-app-text-muted">credits</span>
        </span>
        <Icon icon={ChevronDown} className={`shrink-0 text-app-text-muted transition-transform ${open ? "rotate-180" : ""}`} />
      </button>
      {open && (
        <div id={panelId} className="border-t border-app-border! px-3 py-3 sm:px-4">
          <GroupDetails row={row} from={from} />
        </div>
      )}
    </li>
  );
};

// Credits used, combined per app (WhatsApp, Instagram, ...). Opening one shows
// which chats used them.
const UsageBreakdown = () => {
  const [range, setRange] = useState(30);
  const [openGroup, setOpenGroup] = useState(null);
  const from = range === "all" ? undefined : dayStartISO(toISODate(addDays(new Date(), -(range - 1))));
  const { data, isLoading, isFetching, error, refetch } = useGetAiUsageBreakdownQuery({ from });

  return (
    <Card
      title="AI usage breakdown"
      description={
        data
          ? `${formatCredits(data.totals.credits)} credits · ${formatTokens(data.totals.totalTokens)} tokens in this period`
          : "Credits used by each app. Open one to see which chats used them."
      }
      actions={<Segmented label="Period" options={RANGES} value={range} onChange={setRange} />}
    >
      {isLoading ? (
        <Skeleton className="h-48" />
      ) : error ? (
        <ErrorState message={getApiErrorMessage(error, "Couldn't load AI usage.")} onRetry={refetch} />
      ) : !data?.items?.length ? (
        <EmptyState icon={Activity} title="No AI usage in this period" description="Credits used by your AI services show up here." />
      ) : (
        <div className={`space-y-3 transition-opacity ${isFetching ? "opacity-60" : ""}`}>
          <ul className="divide-y divide-app-border overflow-hidden rounded-xl border border-app-border!">
            {data.items.map((row) => (
              <UsageGroup
                // a new period starts again at page 1
                key={`${row.group}:${range}`}
                row={row}
                from={from}
                open={openGroup === row.group}
                onToggle={() => setOpenGroup(openGroup === row.group ? null : row.group)}
              />
            ))}
          </ul>
          <p className="text-xs text-app-text-faint">
            You pay for what each AI request really uses, to 2 decimals (a short reply may cost 0.4 credits).
          </p>
        </div>
      )}
    </Card>
  );
};

export default UsageBreakdown;
