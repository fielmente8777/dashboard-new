import { AlertTriangle, Ban, Info, Play, RefreshCw, X } from "lucide-react";
import Button from "../../../../components/ui/Button";
import { formatNumber } from "../../broadcastUtils";

const LOOK = {
  block: { icon: Ban, box: "bg-red-500/10 text-red-700 dark:text-red-400", label: "Must be fixed first" },
  warn: { icon: AlertTriangle, box: "bg-amber-500/10 text-amber-800 dark:text-amber-300", label: "Check before restarting" },
  info: { icon: Info, box: "bg-blue-500/10 text-blue-800 dark:text-blue-300", label: "Good to know" },
};

// What gian's restart check found for a stopped campaign (services/whatsappCampaign/campaignRestart.ts):
// problems that block it (red), warnings to accept first (amber), notes (blue). Shown on the page,
// never as a browser pop-up.
const RestartPanel = ({ review, restarting, checking, onRestart, onCheckAgain, onClose }) => {
  if (!review) return null;
  const blocked = !review.ok;
  return (
    <div className="rounded-xl border border-app-border! bg-app-surface p-4">
      <div className="mb-3 flex items-start justify-between gap-3">
        <div>
          <p className="font-semibold text-app-text">{blocked ? "This campaign can't restart yet" : "Before it restarts"}</p>
          <p className="text-xs text-app-text-muted">
            {blocked
              ? "Fix what is marked red, then check again."
              : `It sends again to ${formatNumber(review.willSend)} ${review.willSend === 1 ? "person" : "people"} (about ₹${formatNumber(review.cost)}).`}
          </p>
        </div>
        <button type="button" onClick={onClose} className="rounded p-1 text-app-text-muted hover:bg-app-surface-secondary" aria-label="Close">
          <X className="size-4" />
        </button>
      </div>

      <ol className="space-y-2">
        {review.problems.map((p, i) => {
          const look = LOOK[p.level] || LOOK.info;
          const PIcon = look.icon;
          return (
            <li key={`${p.code}-${i}`} className={`flex items-start gap-2 rounded-lg px-3 py-2 text-sm ${look.box}`}>
              <span className="w-5 shrink-0 text-right font-semibold tabular-nums">{i + 1}.</span>
              <PIcon className="mt-0.5 size-4 shrink-0" aria-hidden />
              <span className="min-w-0 flex-1">
                <span className="block text-[11px] font-semibold uppercase tracking-wide opacity-80">{look.label}</span>
                {p.message}
              </span>
            </li>
          );
        })}
      </ol>

      <div className="mt-3 flex flex-wrap justify-end gap-2">
        <Button variant="ghost" size="sm" onClick={onClose}>
          Cancel
        </Button>
        <Button variant="secondary" size="sm" icon={RefreshCw} loading={checking} onClick={onCheckAgain}>
          Check again
        </Button>
        {!blocked && (
          <Button size="sm" icon={Play} loading={restarting} onClick={onRestart}>
            {review.needsConfirm ? "I've checked, restart" : "Restart"}
          </Button>
        )}
      </div>
    </div>
  );
};

export default RestartPanel;
