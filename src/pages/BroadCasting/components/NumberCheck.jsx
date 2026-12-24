import { AlertTriangle, ChevronDown, Gauge, Wrench } from "lucide-react";
import { useState } from "react";
import { formatNumber } from "../broadcastUtils";

// Meta's 24-hour limit for the hotel's number: how many different people it may message, how
// many it has today, and what is left. `limits` is gian's /campaign/limits answer.
export const MetaDailyLimit = ({ limits, className = "" }) => {
  if (!limits) return null;
  const unlimited = limits.dailyLimit === -1;
  const used = limits.usedToday || 0;
  const left = unlimited ? null : Math.max(0, limits.dailyLimit - used);
  const share = unlimited ? 0 : Math.min(100, Math.round((used / (limits.dailyLimit || 1)) * 100));
  return (
    <div className={`rounded-lg border border-app-border! px-3 py-2.5 text-xs ${className}`}>
      <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-app-text-muted">
        <Gauge className="size-3.5 shrink-0" aria-hidden />
        <span>
          Meta lets your number message{" "}
          <b className="text-app-text">{unlimited ? "unlimited" : formatNumber(limits.dailyLimit)}</b> different people in
          24 hours.
        </span>
        {!unlimited && (
          <span>
            Used <b className="text-app-text">{formatNumber(used)}</b> · left today{" "}
            <b className={left === 0 ? "text-red-600 dark:text-red-400" : "text-emerald-700 dark:text-emerald-400"}>{formatNumber(left)}</b>
          </span>
        )}
      </p>
      {!unlimited && (
        <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-app-surface-secondary">
          <div className={`h-full ${share >= 90 ? "bg-red-500" : share >= 60 ? "bg-amber-500" : "bg-emerald-500"}`} style={{ width: `${share}%` }} />
        </div>
      )}
    </div>
  );
};

// Numbers WhatsApp can't deliver to (left out before sending) and numbers gian fixed: from
// gian's preview ({ wrong, wrongNumbers, fixed }) or a saved campaign ({ wrongCount, wrongNumbers, fixedCount }).
export const WrongNumbers = ({ wrong = 0, list = [], fixed = 0, sent = false }) => {
  const [open, setOpen] = useState(false);
  if (!wrong && !fixed) return null;
  return (
    <div className="space-y-2 text-xs">
      {wrong > 0 && (
        <div className="rounded-lg bg-amber-500/10 px-3 py-2.5 text-amber-800 dark:text-amber-300">
          <p className="flex items-start gap-2">
            <AlertTriangle className="mt-px size-4 shrink-0" aria-hidden />
            <span className="min-w-0 flex-1">
              <b>{formatNumber(wrong)}</b> {wrong === 1 ? "number" : "numbers"} can't get WhatsApp, so{" "}
              {sent ? "they were left out" : "they are left out and not charged"}: no country code, too short, not a mobile
              number, or placeholder digits. Fix them in Leads or Contacts to reach these people.
            </span>
            {list.length > 0 && (
              <button
                type="button"
                onClick={() => setOpen((v) => !v)}
                className="inline-flex shrink-0 items-center gap-1 font-medium underline"
                aria-expanded={open}
              >
                {open ? "Hide" : "Show them"}
                <ChevronDown className={`size-3.5 transition-transform ${open ? "rotate-180" : ""}`} aria-hidden />
              </button>
            )}
          </p>
          {open && (
            <ol className="mt-2 max-h-56 space-y-1 overflow-y-auto rounded-md bg-app-surface px-2 py-1.5 text-app-text">
              {list.map((n, i) => (
                <li key={`${n.phone}-${i}`} className="flex gap-2">
                  <span className="w-6 shrink-0 text-right tabular-nums text-app-text-faint">{i + 1}.</span>
                  <span className="w-36 shrink-0 font-mono">{n.phone || "(empty)"}</span>
                  <span className="min-w-0 flex-1 truncate text-app-text-muted" title={n.name}>
                    {n.name || "—"}
                  </span>
                  <span className="min-w-0 flex-[2] text-app-text-muted">{n.reason}</span>
                </li>
              ))}
              {wrong > list.length && (
                <li className="text-app-text-faint">… and {formatNumber(wrong - list.length)} more</li>
              )}
            </ol>
          )}
        </div>
      )}
      {fixed > 0 && (
        <p className="flex items-start gap-2 rounded-lg bg-blue-500/10 px-3 py-2 text-blue-800 dark:text-blue-300">
          <Wrench className="mt-px size-3.5 shrink-0" aria-hidden />
          <span>
            <b>{formatNumber(fixed)}</b> {fixed === 1 ? "number was" : "numbers were"} fixed before sending: +91 added to
            Indian mobiles saved without it, or an Indian mobile saved with another country's code.
          </span>
        </p>
      )}
    </div>
  );
};
