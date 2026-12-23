import { RotateCw, Search } from "lucide-react";
import Button from "../../../../components/ui/Button";
import TablePagination from "../../../../components/ui/TablePagination";
import Badge from "../../../../components/ui/Badge";
import Card from "../../../../components/ui/Card";
import DataTable from "../../../../components/ui/DataTable";
import { Input } from "../../../../components/ui/Field";
import Icon from "../../../../components/ui/Icon";
import Tabs from "../../../../components/ui/Tabs";
import { timeAgo } from "../../../../utils/formateDate";
import { formatNumber, recipientStatus } from "../../broadcastUtils";
import { recipientFailure } from "../../recipientFailure";

const when = (date) => (date ? timeAgo(date) : "—");

// onResend(row) adds a Resend button to failed rows; resendingId is the one in progress
const getColumns = ({ onResend, resendingId }) => [
  {
    key: "name",
    header: "Contact",
    render: (row) => (
      <div className="flex items-center gap-3">
        <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-blue-500/10 text-xs font-semibold text-blue-600 dark:text-blue-400">
          {row.name?.[0]?.toUpperCase() || "?"}
        </span>
        <div className="min-w-0">
          <p className="truncate font-medium">
            {row.name || <span className="text-app-text-faint">Unknown</span>}
          </p>
          <p className="font-mono text-xs text-app-text-muted">{row.phone}</p>
        </div>
      </div>
    ),
  },
  {
    key: "status",
    header: "Status",
    render: (row) => {
      const { tone, label } = recipientStatus(row.status);
      return <Badge tone={tone}>{label}</Badge>;
    },
  },
  { key: "sentAt", header: "Sent", className: "whitespace-nowrap text-app-text-muted!", render: (row) => when(row.sentAt) },
  { key: "deliveredAt", header: "Delivered", className: "whitespace-nowrap text-app-text-muted!", render: (row) => when(row.deliveredAt) },
  { key: "readAt", header: "Read", className: "whitespace-nowrap text-app-text-muted!", render: (row) => when(row.readAt) },
  {
    key: "response",
    header: "Response",
    render: (row) => {
      const parts = [
        row.repliedAt && { tone: "blue", label: "Replied", title: row.replyText || "" },
        row.tappedAt && { tone: "purple", label: row.tappedButton ? `Tapped "${row.tappedButton}"` : "Tapped", title: "" },
        row.clickedAt && { tone: "green", label: row.clickCount > 1 ? `Opened link ×${row.clickCount}` : "Opened link", title: "" },
      ].filter(Boolean);
      return parts.length ? (
        <div className="flex max-w-xs flex-wrap gap-1">
          {parts.map((p) => (
            <span key={p.label} title={p.title}>
              <Badge tone={p.tone}>{p.label}</Badge>
            </span>
          ))}
        </div>
      ) : (
        <span className="text-app-text-faint">—</span>
      );
    },
  },
  {
    key: "error",
    header: "Failure",
    render: (row) => {
      if (row.status !== "failed") return <span className="text-app-text-faint">—</span>;
      const failure = recipientFailure(row);
      return (
        <div className="max-w-xs text-xs">
          <p className="text-red-500">{when(row.failedAt)}</p>
          <p className="line-clamp-2 text-app-text" title={row.error || failure.reason}>
            {failure.reason}
          </p>
          {failure.next && (
            <p className={failure.final ? "text-app-text-faint" : "text-blue-600 dark:text-blue-400"}>{failure.next}</p>
          )}
        </div>
      );
    },
  },
  ...(onResend
    ? [
        {
          key: "resend",
          header: "",
          render: (row) =>
            // a genuine failure (no WhatsApp, opted out, blocked) is never sent again
            row.status === "failed" && !recipientFailure(row).final && (
              <Button
                variant="secondary"
                size="sm"
                icon={RotateCw}
                loading={resendingId === row._id}
                disabled={Boolean(resendingId)}
                onClick={(event) => {
                  event.stopPropagation(); // the row itself opens the chat
                  onResend(row);
                }}
              >
                Resend
              </Button>
            ),
        },
      ]
    : []),
];

// Server-paged list of who the campaign went to. Clicking a row opens the
// WhatsApp chat with that number.
const RecipientsTable = ({
  tabs,
  status,
  onStatusChange,
  search,
  onSearchChange,
  recipients,
  loading,
  page,
  totalPages,
  total,
  onPageChange,
  onOpen,
  onResend,
  resendingId,
}) => (
  <Card
    title="Recipients"
    description={`${formatNumber(total)} ${status === "all" ? "in total" : "match this filter"}`}
  >
    <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
      <Tabs tabs={tabs} value={status} onChange={onStatusChange} />
      <div className="relative w-full sm:w-64">
        <Icon
          icon={Search}
          size="sm"
          tone="faint"
          className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2"
        />
        <Input
          value={search}
          onChange={(e) => onSearchChange(e.target.value)}
          placeholder="Search name or phone"
          aria-label="Search recipients"
          className="pl-9"
        />
      </div>
    </div>

    <DataTable
      columns={getColumns({ onResend, resendingId })}
      rows={recipients}
      rowKey={(row) => row._id}
      loading={loading}
      onRowClick={onOpen}
      emptyMessage="No recipients match these filters"
    />

    <div className="mt-3">
      <TablePagination
        page={page}
        total={total}
        totalPages={totalPages}
        itemLabel="recipients"
        onPageChange={onPageChange}
      />
    </div>
  </Card>
);

export default RecipientsTable;
