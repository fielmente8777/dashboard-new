import { useState } from "react";
import { formatDateTime, formatPerUse, formatTokens, serviceLabel } from "../../../components/AiCredits/aiCredits";
import Card from "../../../components/ui/Card";
import DataTable from "../../../components/ui/DataTable";
import Segmented from "../../../components/ui/Segmented";
import { ErrorState } from "../../../components/ui/States";
import TablePagination from "../../../components/ui/TablePagination";
import { getApiErrorMessage } from "../../../redux/api/baseApi";
import { useGetAiUsesQuery } from "../../../redux/api/aiCreditsApi";
import { UseStatus } from "./ChatUsageDrawer";

const STATUS = [
  { value: "all", label: "All" },
  { value: "completed", label: "Answered" },
  { value: "failed", label: "Failed" },
];

const columns = [
  { key: "at", header: "Time", className: "whitespace-nowrap text-app-text-muted", render: (u) => formatDateTime(u.at) },
  {
    key: "what",
    header: "AI feature",
    render: (u) => (
      <span>
        {serviceLabel(u.service)}
        {u.units > 1 && <span className="text-app-text-muted"> · {u.units} files</span>}
      </span>
    ),
  },
  {
    key: "chat",
    header: "Chat",
    render: (u) =>
      u.chatId ? (
        <span className="block max-w-48 truncate">{u.chatName || u.chatContact || "Guest"}</span>
      ) : (
        <span className="text-app-text-muted">—</span>
      ),
  },
  { key: "credits", header: "Cost", className: "text-right tabular-nums font-medium", render: (u) => formatPerUse(u.credits) },
  { key: "tokens", header: "Tokens", className: "text-right tabular-nums text-app-text-muted", render: (u) => formatTokens(u.totalTokens) },
  { key: "status", header: "Status", render: (u) => <UseStatus use={u} /> },
];

// Every AI use, newest first: a reply, a voice note, an email draft, a photo import.
const AiUsesTable = ({ from, app }) => {
  const [status, setStatus] = useState("all");
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);
  const group = app === "all" || app === "other" ? undefined : app;
  const { data, isLoading, isFetching, error, refetch } = useGetAiUsesQuery({ from, group, status, page, limit });

  return (
    <Card
      title="Every AI use"
      description="Each reply and AI tool use with its cost. Failed ones are listed too and never charged."
      actions={
        <Segmented
          label="Status"
          options={STATUS}
          value={status}
          onChange={(value) => {
            setStatus(value);
            setPage(1);
          }}
        />
      }
    >
      {error ? (
        <ErrorState message={getApiErrorMessage(error, "Couldn't load AI uses.")} onRetry={refetch} />
      ) : (
        <div className="space-y-3">
          <DataTable
            columns={columns}
            rows={data?.items ?? []}
            rowKey={(u) => u.requestId}
            loading={isLoading || isFetching}
            emptyMessage={status === "failed" ? "No failed AI uses in this period" : "No AI uses in this period"}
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
            itemLabel="uses"
          />
        </div>
      )}
    </Card>
  );
};

export default AiUsesTable;
