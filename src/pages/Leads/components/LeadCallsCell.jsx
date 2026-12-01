import { PhoneIncoming, PhoneOutgoing } from "lucide-react";
import Icon from "../../../components/ui/Icon";
import { getCallOutcome, isOutgoing } from "../../Calls/callUtils";
import { timeAgo } from "../../../utils/formateDate";

const OUTCOME_TEXT = {
  green: "text-emerald-600 dark:text-emerald-400",
  amber: "text-amber-600 dark:text-amber-400",
  red: "text-red-600 dark:text-red-400",
};

// "2026-10-26 23:31:17" (Exotel, India time) -> a Date the browser reads the same way
const callTime = (value) => {
  if (!value) return null;
  const date = new Date(String(value).replace(" ", "T"));
  return Number.isNaN(date.getTime()) ? null : date;
};

// The lead's calls through Exotel, from `lead.calls` (gian adds it to every lead):
// how many, which way the last one went, how it ended and when.
const LeadCallsCell = ({ calls, compact = false }) => {
  if (!calls?.count) return <span className="text-app-text-faint">—</span>;
  const last = calls.last;
  const outgoing = last && isOutgoing(last);
  const outcome = last ? getCallOutcome(last) : null;
  const when = callTime(last?.startTime);

  return (
    <span
      className="block whitespace-nowrap leading-tight"
      title={`${calls.incoming} from the guest, ${calls.outgoing} by the team${calls.unanswered ? `, ${calls.unanswered} not answered` : ""}`}
    >
      <span className="flex items-center gap-1.5 text-app-text">
        <Icon icon={outgoing ? PhoneOutgoing : PhoneIncoming} size="xs" tone="faint" />
        <span className="font-medium tabular-nums">
          {calls.count} {calls.count === 1 ? "call" : "calls"}
        </span>
        {when && !compact && (
          <span className="text-xs text-app-text-faint">· {timeAgo(when)}</span>
        )}
      </span>
      {outcome && !compact && (
        <span className={`block max-w-48 truncate text-xs ${OUTCOME_TEXT[outcome.tone] || "text-app-text-muted"}`}>
          {outcome.label}
        </span>
      )}
    </span>
  );
};

export default LeadCallsCell;
