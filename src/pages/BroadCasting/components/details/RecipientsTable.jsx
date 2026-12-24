import { ExternalLink, Loader2, RotateCw, Search } from "lucide-react";
import { useEffect, useRef } from "react";
import Button from "../../../../components/ui/Button";
import Badge from "../../../../components/ui/Badge";
import Card from "../../../../components/ui/Card";
import DataTable from "../../../../components/ui/DataTable";
import { Input } from "../../../../components/ui/Field";
import Icon from "../../../../components/ui/Icon";
import Tabs from "../../../../components/ui/Tabs";
import { timeAgo } from "../../../../utils/formateDate";
import { formatNumber } from "../../broadcastUtils";
import { canResend, metaHelpLink, recipientFailure, rowState } from "../../recipientFailure";
import MetaText from "./MetaText";

// The columns each tab needs (owner, 2026-12-25): no column that would be "—" for everyone in it.
// All shows everything; Delivered has no failure; Failed has no sent / delivered / read times.
const TAB_COLUMNS = {
  all: ["select", "number", "name", "status", "sentAt", "deliveredAt", "readAt", "response", "error", "resend"],
  sent: ["number", "name", "status", "sentAt", "deliveredAt", "readAt", "response"],
  delivered: ["number", "name", "status", "deliveredAt", "readAt", "response"],
  read: ["number", "name", "readAt", "response"],
  waiting: ["number", "name", "status"],
  failed: ["select", "number", "name", "status", "error", "resend"],
  not_sent: ["select", "number", "name", "status", "error", "resend"],
  wrong: ["number", "name", "error"],
  replied: ["number", "name", "readAt", "response"],
  tapped: ["number", "name", "response"],
  clicked: ["number", "name", "response"],
};

// what the reason column is called on each tab
const REASON_HEADER = { failed: "Why it failed", not_sent: "Why it wasn't sent", wrong: "What's wrong with the number" };

const when = (date) => (date ? timeAgo(date) : "—");

const stop = (event) => event.stopPropagation(); // the row itself opens the chat

// WhatsApp's own times (the owner's team, 2026-12-25): "Sent" is when WhatsApp said sent, not when
// our side handed it to Meta; a message WhatsApp failed shows no times, only why it failed
const waTime = (row, field) => {
  if (row.status === "failed") return "—";
  if (field === "sent") return when(row.waSentAt || row.deliveredAt || row.readAt);
  return when(row[field]);
};

// onResend(row) adds a Resend button to failed rows; resendingId is the one in progress.
// selected (Set of ids) + onToggle(row) + onTogglePage() add the tick boxes (the header box
// ticks every failed person loaded so far).
const getColumns = ({ onResend, resendingId, selected, onToggle, onTogglePage, pageState, tab }) => [
  ...(selected
    ? [
        {
          key: "select",
          header: (
            <input
              type="checkbox"
              aria-label="Tick every failed person in the list"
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
    render: (row, index) => index + 1,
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
          {row.phoneWas && (
            <p className="text-[11px] text-blue-600 dark:text-blue-400" title="Fixed before sending">
              Saved as {row.phoneWas}
            </p>
          )}
        </div>
      </div>
    ),
  },
  {
    key: "status",
    header: "Status",
    // the same word as the tab the person is listed under
    render: (row) => {
      const { tone, label } = rowState(row);
      return <Badge tone={tone}>{label}</Badge>;
    },
  },
  { key: "sentAt", header: "Sent", className: "whitespace-nowrap text-app-text-muted!", render: (row) => waTime(row, "sent") },
  { key: "deliveredAt", header: "Delivered", className: "whitespace-nowrap text-app-text-muted!", render: (row) => waTime(row, "deliveredAt") },
  { key: "readAt", header: "Read", className: "whitespace-nowrap text-app-text-muted!", render: (row) => waTime(row, "readAt") },
  {
    key: "response",
    header: "Response",
    render: (row) => {
      // a failed message never reached them, so nothing they wrote is a reply to it (gian agrees)
      if (row.status === "failed") return <span className="text-app-text-faint">—</span>;
      const parts = [
        row.repliedAt && { tone: "blue", label: "Replied", title: row.replyText || "" },
        row.tappedAt && { tone: "purple", label: row.tappedButton ? `Tapped "${row.tappedButton}"` : "Tapped", title: "" },
        row.clickedAt && { tone: "green", label: row.clickCount > 1 ? `Opened link ×${row.clickCount}` : "Opened link", title: "" },
      ].filter(Boolean);
      return parts.length ? (
        <div className="max-w-xs">
          <div className="flex flex-wrap gap-1">
            {parts.map((p) => (
              <span key={p.label} title={p.title}>
                <Badge tone={p.tone}>{p.label}</Badge>
              </span>
            ))}
          </div>
          {/* on the Replied tab: what they wrote */}
          {tab === "replied" && row.replyText && <p className="mt-1 line-clamp-2 text-xs text-app-text-muted">"{row.replyText}"</p>}
        </div>
      ) : (
        <span className="text-app-text-faint">—</span>
      );
    },
  },
  {
    key: "error",
    header: REASON_HEADER[tab] || "Failure",
    render: (row) => {
      if (row.status !== "failed") return <span className="text-app-text-faint">—</span>;
      const failure = recipientFailure(row);
      const metaLink = metaHelpLink(row);
      return (
        <div className="max-w-sm text-xs">
          <p className="text-red-500">
            {when(row.failedAt)}
            {/^\d+$/.test(String(row.errorCode || "")) ? ` · Meta code ${row.errorCode}` : ""}
          </p>
          <p className="line-clamp-2 text-app-text" title={row.error || failure.reason}>
            {failure.reason}
          </p>
          {/* Meta's own words, when it sent more than the short reason */}
          {(row.errorDetails || row.errorTitle) && (
            <p className="text-app-text-muted" title={row.errorDetails || row.errorTitle}>
              Meta: <MetaText text={row.errorDetails || row.errorTitle} />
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

// Who the campaign went to, as an endless list: the next people load when its end comes into
// view (a "Load more" button does the same). Clicking a row opens the WhatsApp chat with that number.
const RecipientsTable = ({
  selected,
  onToggle,
  onTogglePage,
  onClearSelection,
  onResendSelected,
  resendingSelected,
  tabs,
  status,
  onStatusChange,
  search,
  onSearchChange,
  recipients,
  loading,
  loadingMore,
  hasMore,
  onLoadMore,
  total,
  onOpen,
  onResend,
  resendingId,
}) => {
  const possible = recipients.filter(canResend);
  const ticked = possible.filter((row) => selected?.has(row._id)).length;
  const pageState = !possible.length ? "none-possible" : ticked === possible.length ? "all" : ticked ? "some" : "none";
  const keep = TAB_COLUMNS[status] || TAB_COLUMNS.all;
  const columns = getColumns({ onResend, resendingId, selected, onToggle, onTogglePage, pageState, tab: status }).filter((c) =>
    keep.includes(c.key),
  );
  const hint = tabs?.find((t) => t.value === status)?.hint;

  // the end of the list came into view: the next people (gian answers 20 at a time)
  const end = useRef(null);
  useEffect(() => {
    const node = end.current;
    if (!node || !hasMore || !onLoadMore) return undefined;
    const watcher = new IntersectionObserver((entries) => entries[0]?.isIntersecting && onLoadMore(), { rootMargin: "400px 0px" });
    watcher.observe(node);
    return () => watcher.disconnect();
  }, [hasMore, onLoadMore, recipients.length]);

  return (
  <Card
    title="Recipients"
    description={`${formatNumber(total)} ${status === "all" ? "in total" : "in this tab"}`}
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

    {hint && <p className="mb-3 text-xs text-app-text-muted">{hint}</p>}

    <DataTable
      columns={columns}
      rows={recipients}
      rowKey={(row) => row._id}
      loading={loading}
      onRowClick={onOpen}
      emptyMessage="No recipients match these filters"
    />

    <div ref={end} className="mt-3 flex flex-wrap items-center justify-center gap-3 text-xs text-app-text-muted">
      {recipients.length > 0 && (
        <span>
          Showing {formatNumber(recipients.length)} of {formatNumber(total)}
        </span>
      )}
      {loadingMore ? (
        <span className="inline-flex items-center gap-1.5">
          <Loader2 className="size-3.5 animate-spin" aria-hidden /> Loading more…
        </span>
      ) : (
        hasMore && (
          <Button size="sm" variant="secondary" onClick={onLoadMore}>
            Load more
          </Button>
        )
      )}
    </div>
  </Card>
  );
};

export default RecipientsTable;
