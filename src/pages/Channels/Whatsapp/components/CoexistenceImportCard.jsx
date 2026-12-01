import { ChevronDown, Download, MessagesSquare, Pause, Play, Users } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router-dom";
import Badge from "../../../../components/ui/Badge";
import Button from "../../../../components/ui/Button";
import Card from "../../../../components/ui/Card";
import { IMPORT_TYPE, useCoexistenceImport } from "../../../../hooks/useCoexistenceImport";
import { PAGES, dashboardPath } from "../../../../routes/paths";

const STATUS = {
  not_started: { tone: "gray", label: "Not imported" },
  queued: { tone: "blue", label: "Starting…" },
  requested: { tone: "blue", label: "Waiting for Meta…" },
  in_progress: { tone: "blue", label: "Importing…" },
  paused: { tone: "amber", label: "Paused" },
  done: { tone: "green", label: "Imported" },
  declined: { tone: "amber", label: "Not shared" },
  failed: { tone: "red", label: "Failed" },
};
const RUNNING = ["queued", "requested", "in_progress"];

// one row per import; `key` is also what pause / resume takes
const ROWS = [
  { key: "contacts", label: "Contacts", unit: "contacts", icon: Users },
  {
    key: "messages",
    label: "Messages (up to 6 months)",
    unit: "messages",
    icon: MessagesSquare,
  },
];

const count = (n) => Number(n || 0).toLocaleString();

const formatEta = (seconds) => {
  if (seconds === null || seconds === undefined) return null;
  if (seconds < 60) return "less than a minute left";
  const minutes = Math.ceil(seconds / 60);
  if (minutes < 60) return `about ${minutes} min left`;
  const hours = Math.floor(minutes / 60);
  return `about ${hours} h ${minutes % 60} min left`;
};

const timeLeft = (deadlineAt) => {
  const ms = new Date(deadlineAt).getTime() - Date.now();
  if (!Number.isFinite(ms) || ms <= 0) return null;
  const hours = Math.floor(ms / 3_600_000);
  const minutes = Math.floor((ms % 3_600_000) / 60_000);
  return hours ? `${hours} h ${minutes} min` : `${minutes} min`;
};

// the line under a row's title: what has happened so far
const describe = (sync, unit) => {
  const status = sync?.status || "not_started";
  if (status === "not_started") return "Not imported yet.";
  if (sync.waitingForContacts) {
    return "Starts when the contacts are imported, so every chat goes under its contact.";
  }
  if (status === "queued") return "Asking Meta for the data…";
  if (status === "done") {
    return unit === "contacts"
      ? `${count(sync.imported)} contacts imported, each with a chat in the inbox.`
      : `${count(sync.imported)} messages imported.`;
  }
  if (status === "declined" || status === "failed") return null; // the error says it

  const parts = [`${count(sync.imported)} ${unit} saved`];
  if (sync.waiting > 0) parts.push(`${count(sync.waiting)} waiting`);
  if (sync.paused) return `Paused · ${parts.join(" · ")}. Resume to go on.`;
  if (status === "requested" && !sync.received) {
    return "Meta is preparing the data. It starts arriving in a few minutes.";
  }
  // all that came is saved; Meta sends no "last one" marker, so it waits a little for more
  if (sync.waiting === 0 && unit === "contacts") {
    return `${parts.join(" · ")} · checking whether Meta sends more…`;
  }
  const eta = formatEta(sync.etaSeconds);
  return `${parts.join(" · ")} · ${eta || "working out the time left…"}`;
};

const ImportRow = ({ row, sync, busy, onPause, compact }) => {
  const status = sync?.status || "not_started";
  const running = RUNNING.includes(status);
  const state = sync?.paused
    ? STATUS.paused
    : sync?.waitingForContacts
      ? { tone: "gray", label: "Waiting" }
      : STATUS[status] || STATUS.not_started;
  const percent = Math.min(Math.max(Number(sync?.percent) || 0, 0), 100);
  const text = describe(sync, row.unit);
  const Icon = row.icon;
  // nothing to pause while the messages wait for the contacts, or once all contacts that
  // came are saved (only the "any more?" wait is left)
  const canPause =
    running &&
    !sync?.waitingForContacts &&
    (sync?.paused || row.key === "messages" || sync?.waiting > 0 || !sync?.received);

  return (
    <div className="rounded-lg border border-app-border! p-3">
      <div className="flex items-center justify-between gap-2">
        <span className="flex min-w-0 items-center gap-2 text-sm font-medium text-app-text">
          <Icon className="size-4 shrink-0 text-app-text-muted" />
          <span className="truncate">{row.label}</span>
        </span>
        <Badge tone={state.tone}>
          {running && !sync?.paused && percent > 0 ? `${percent}%` : state.label}
        </Badge>
      </div>

      {running && !sync?.waitingForContacts && (
        <div
          className="mt-2 h-1.5 overflow-hidden rounded-full bg-app-surface-secondary"
          role="progressbar"
          aria-valuenow={percent}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label={`${row.label} import`}
        >
          <div
            className={`h-full rounded-full transition-all ${sync?.paused ? "bg-amber-500" : "bg-blue-500"}`}
            style={{ width: `${Math.max(percent, 3)}%` }}
          />
        </div>
      )}

      {text && <p className="mt-1.5 text-xs text-app-text-muted">{text}</p>}
      {sync?.error && (
        <p className="mt-1 text-xs text-red-600 dark:text-red-400">{sync.error}</p>
      )}
      {row.key === "contacts" && sync?.imported > 0 && (
        <Link
          to={dashboardPath(PAGES.CONTACTS, { query: "source=whatsapp_business_app" })}
          className="mt-1 inline-block text-xs font-medium text-blue-600 hover:underline dark:text-blue-400"
        >
          See them on the Contacts page
        </Link>
      )}
      {canPause && (
        <div className="mt-2.5 [&>button]:w-full sm:[&>button]:w-auto">
          <Button
            size={compact ? "sm" : "md"}
            variant="secondary"
            icon={sync?.paused ? Play : Pause}
            loading={busy === `pause:${row.key}`}
            disabled={Boolean(busy)}
            onClick={() => onPause(row.key, !sync?.paused)}
          >
            {sync?.paused ? "Resume" : "Pause"}
          </Button>
        </div>
      )}
    </div>
  );
};

// Import contacts and up to 6 months of chats from the WhatsApp Business app.
// Only for a coexistence number, and only in the first 24 hours after
// connecting (Meta's limit); afterwards it shows only an import still running.
// Each import runs in the background on the server and can be paused.
// `compact`: the short version for the top of the chat page.
// `enabled` false skips the status request (a number known not to be coexistence).
const COLLAPSED_KEY = "wa-import-card-collapsed";

// one line for the collapsed card: "Contacts 100% · Messages not imported"
const summaryOf = (sync, label) => {
  const status = sync?.status || "not_started";
  if (sync?.paused) return `${label} paused`;
  if (sync?.waitingForContacts) return `${label} waiting`;
  if (RUNNING.includes(status)) return `${label} ${sync?.percent ? `${sync.percent}%` : "starting"}`;
  return `${label} ${(STATUS[status] || STATUS.not_started).label.toLowerCase()}`;
};

const CoexistenceImportCard = ({ compact = false, enabled = true, className = "" }) => {
  const { status, visible, start, pause, busy } = useCoexistenceImport({ enabled });
  // the chat page's card folds to one line (remembered on this browser)
  const [collapsed, setCollapsed] = useState(() => {
    try {
      return localStorage.getItem(COLLAPSED_KEY) === "1";
    } catch {
      return false;
    }
  });
  const toggle = () =>
    setCollapsed((value) => {
      try {
        localStorage.setItem(COLLAPSED_KEY, value ? "0" : "1");
      } catch {
        // private mode: just not remembered
      }
      return !value;
    });
  if (!visible) return null;

  const can = status.can || {};
  const left = timeLeft(status.deadlineAt);
  const note = status.open && left
    ? `Available for ${left} more. Meta allows each import once, within 24 hours of connecting. It runs in the background; you can keep working or pause it.`
    : "Running in the background. You can keep working.";

  const rows = ROWS.map((row) => (
    <ImportRow
      key={row.key}
      row={row}
      sync={status[row.key]}
      busy={busy}
      onPause={pause}
      compact={compact}
    />
  ));

  // the three buttons: shown while Meta still allows them, "Import messages" only after the
  // contacts import was started
  const size = compact ? "sm" : "md";
  const contactsStatus = status.contacts?.status || "not_started";
  const messagesStartable = ["not_started", "failed"].includes(status.messages?.status || "not_started");
  const startButton = (type, label, icon, variant, enabled, title) => (
    <Button
      key={type}
      size={size}
      variant={variant}
      icon={icon}
      loading={busy === `start:${type}`}
      disabled={Boolean(busy) || !enabled}
      title={title}
      onClick={() => start(type)}
    >
      {label}
    </Button>
  );
  const startButtons = status.open && (can.contacts || can.messages || can.all || messagesStartable) && (
    <div className={compact ? "flex flex-col gap-2" : "flex flex-col gap-2 sm:flex-row sm:flex-wrap"}>
      {(can.contacts || can.all) &&
        startButton(IMPORT_TYPE.all, "Import contacts & messages", Download, "primary", can.all)}
      {can.contacts &&
        startButton(
          IMPORT_TYPE.contacts,
          contactsStatus === "failed" ? "Try contacts again" : "Import contacts",
          Users,
          "secondary",
          true,
        )}
      {messagesStartable &&
        startButton(
          IMPORT_TYPE.messages,
          "Import messages",
          MessagesSquare,
          can.contacts ? "secondary" : "primary",
          can.messages,
          can.messages ? undefined : "Import your contacts first",
        )}
    </div>
  );

  if (compact) {
    return (
      <div className={`rounded-xl border border-blue-500/30 bg-blue-500/5 ${className}`}>
        <button
          type="button"
          onClick={toggle}
          aria-expanded={!collapsed}
          className="flex w-full items-start justify-between gap-2 rounded-xl p-3 text-left hover:bg-blue-500/5"
        >
          <span className="min-w-0">
            <span className="block text-sm font-medium text-app-text">
              Bring your WhatsApp Business app chats here
            </span>
            <span className="mt-0.5 block truncate text-xs text-app-text-muted">
              {collapsed
                ? `${summaryOf(status.contacts, "Contacts")} · ${summaryOf(status.messages, "Messages")}`
                : status.open && left
                  ? `Available for ${left} more.`
                  : "Running in the background."}
            </span>
          </span>
          <ChevronDown
            className={`mt-0.5 size-4 shrink-0 text-app-text-muted transition-transform ${collapsed ? "" : "rotate-180"}`}
            aria-hidden
          />
        </button>
        {!collapsed && (
          <div className="px-3 pb-3">
            <div className="flex flex-col gap-2">{rows}</div>
            {startButtons && <div className="mt-2">{startButtons}</div>}
          </div>
        )}
      </div>
    );
  }

  return (
    <Card
      className={className}
      title="Import from WhatsApp Business app"
      description="Contacts: everyone saved in the app, with their names, added to Contacts and to the WhatsApp inbox. Messages: up to 6 months of chats, saved into those conversations (after the contacts)."
    >
      <div className="grid gap-3 sm:grid-cols-2">{rows}</div>
      {startButtons && <div className="mt-4">{startButtons}</div>}
      <p className="mt-3 text-xs text-app-text-muted">{note}</p>
    </Card>
  );
};

export default CoexistenceImportCard;
