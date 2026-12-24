import { ExternalLink, RotateCw, Search } from "lucide-react";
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
import { canResend, metaHelpLink, recipientFailure } from "../../recipientFailure";

const when = (date) => (date ? timeAgo(date) : "—");

const stop = (event) => event.stopPropagation(); // the row itself opens the chat

// onResend(row) adds a Resend button to failed rows; resendingId is the one in progress.
// selected (Set of ids) + onToggle(row) + onTogglePage() add the tick boxes. firstNumber is
// the number of the first row on this page (page 2 of 20 starts at 21).
const getColumns = ({ onResend, resendingId, selected, onToggle, onTogglePage, pageState, firstNumber }) => [
  ...(selected
    ? [
        {
          key: "select",
          header: (
            <input
              type="checkbox"
              aria-label="Tick every failed person on this page"
              className="size-4 accent-ternary"
              checked={pageState === "all"}
              ref={(el) => {
                if (el) el.indeterminate = pageState === "some";
              }}
              disabled={pageState === "none-possible"}
              onChange={onTogglePage}
            />
          ),
          render: (row) =>
            canResend(row) ? (
              <input
                type="checkbox"
                aria-label={`Tick ${row.name || row.phone}`}
                className="size-4 accent-ternary"
                checked={selected.has(row._id)}
                onClick={stop}
                onChange={() => onToggle(row)}
              />
            ) : null,
        },
      ]
    : []),
  {
    key: "number",
    header: "#",
    className: "w-10 text-right tabular-nums text-app-text-muted!",
    render: (row, index) => firstNumber + index,
  },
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
      const metaLink = metaHelpLink(row);
      return (
        <div className="max-w-sm text-xs">
          <p className="text-red-500">
            {when(row.failedAt)}
            {row.errorCode && !/^bad_phone$/.test(row.errorCode) ? ` · Meta code ${row.errorCode}` : ""}
          </p>
          <p className="line-clamp-2 text-app-text" title={row.error || failure.reason}>
            {failure.reason}
          </p>
          {/* Meta's own words, when it sent more than the short reason */}
          {(row.errorDetails || row.errorTitle) && (
            <p className="line-clamp-3 text-app-text-muted" title={row.errorDetails || row.errorTitle}>
              Meta: {row.errorDetails || row.errorTitle}
            </p>
          )}
          {failure.next && (
            <p className={failure.final ? "text-app-text-faint" : "text-blue-600 dark:text-blue-400"}>{failure.next}</p>
          )}
          <p className="flex flex-wrap gap-x-3">
            {failure.link && (
              <a href={failure.link} target="_blank" rel="noreferrer" onClick={stop} className="inline-flex items-center gap-1 text-blue-600 underline dark:text-blue-400">
                {failure.linkLabel || "Open"} <ExternalLink size={11} aria-hidden />
              </a>
            )}
            {metaLink && (
              <a href={metaLink} target="_blank" rel="noreferrer" onClick={stop} className="inline-flex items-center gap-1 text-blue-600 underline dark:text-blue-400">
                Meta's explanation <ExternalLink size={11} aria-hidden />
              </a>
            )}
          </p>
          {row.fbtraceId && <p className="font-mono text-[10px] text-app-text-faint" title="Give this to Meta support">Meta trace id: {row.fbtraceId}</p>}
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
            canResend(row) && (
              <Button
                variant="secondary"
                size="sm"
                icon={RotateCw}
                loading={resendingId === row._id}
                disabled={Boolean(resendingId)}
                onClick={(event) => {
                  stop(event);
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
  selected,
  onToggle,
  onTogglePage,
  onClearSelection,
  onResendSelected,
  resendingSelected,
  pageSize = 20,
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
}) => {
  const possible = recipients.filter(canResend);
  const ticked = possible.filter((row) => selected?.has(row._id)).length;
  const pageState = !possible.length ? "none-possible" : ticked === possible.length ? "all" : ticked ? "some" : "none";
  const firstNumber = (page - 1) * pageSize + 1;

  return (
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

    {selected?.size > 0 && (
      <div className="mb-3 flex flex-wrap items-center gap-3 rounded-lg bg-blue-500/10 px-3 py-2 text-sm">
        <span className="font-medium text-app-text">{formatNumber(selected.size)} ticked</span>
        <Button size="sm" icon={RotateCw} loading={resendingSelected} onClick={onResendSelected}>
          Resend {formatNumber(selected.size)}
        </Button>
        <Button size="sm" variant="ghost" onClick={onClearSelection}>
          Clear
        </Button>
      </div>
    )}

    <DataTable
      columns={getColumns({ onResend, resendingId, selected, onToggle, onTogglePage, pageState, firstNumber })}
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
};

export default RecipientsTable;
