import Badge from "../../../components/ui/Badge";
import { describeLeadChat, leadChatLine } from "../leadChat";

// Where a lead's WhatsApp chat stands, in the leads list, with the guest's
// messages nobody has read yet. Hover it for the reason or the next step.
const LeadChatCell = ({ chat }) => {
  const badge = describeLeadChat(chat);
  if (!badge) return <span className="text-app-text-faint">—</span>;

  return (
    <span className="inline-flex items-center gap-1.5" title={leadChatLine(chat)}>
      <Badge tone={badge.tone}>{badge.label}</Badge>
      {chat.unread > 0 && (
        <span className="rounded-full bg-emerald-600 px-1.5 text-[11px] font-semibold tabular-nums text-white">
          {chat.unread}
          <span className="sr-only"> new messages</span>
        </span>
      )}
    </span>
  );
};

export default LeadChatCell;
