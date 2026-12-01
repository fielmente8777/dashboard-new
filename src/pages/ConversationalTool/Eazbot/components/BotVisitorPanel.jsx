import {
  ArrowLeft,
  CalendarDays,
  Clock,
  Fingerprint,
  Mail,
  MessageSquare,
  Phone,
  Users,
} from "lucide-react";
import Badge from "../../../../components/ui/Badge";
import Icon from "../../../../components/ui/Icon";
import IconButton from "../../../../components/ui/IconButton";
import ContactAvatar from "../../WhatsApp/components/ContactAvatar";
import { formatDayLabel, formatTime } from "../../WhatsApp/chatUtils";
import { getLastActivity, isConverted, visitorName } from "../botUtils";

const when = (date) =>
  date ? `${formatDayLabel(date)}, ${formatTime(date)}` : "";

const Row = ({ icon, label, value, href }) => (
  <div className="flex items-start gap-3 py-2">
    <Icon icon={icon} size="sm" tone="faint" className="mt-0.5 shrink-0" />
    <div className="min-w-0">
      <p className="text-[11px] uppercase tracking-wide text-app-text-faint">
        {label}
      </p>
      {href ? (
        <a
          href={href}
          className="break-all text-sm text-blue-600 hover:underline dark:text-blue-400"
        >
          {value}
        </a>
      ) : (
        <p className="break-all text-sm text-app-text">{value || "—"}</p>
      )}
    </div>
  </div>
);

// What the visitor told the chatbot (name, contact, dates) and when they chatted.
//   onBack()
const BotVisitorPanel = ({ chat, onBack }) => {
  const visitor = chat.visitor || {};
  const stay = [visitor.checkIn, visitor.checkOut].filter(Boolean).join(" → ");

  return (
    <div className="flex min-h-0 w-full flex-col overflow-y-auto bg-app-surface">
      <div className="flex shrink-0 items-center gap-2 border-b border-app-border! px-3 py-2.5 xl:hidden">
        <IconButton icon={ArrowLeft} label="Back to chat" onClick={onBack} />
        <p className="text-sm font-semibold text-app-text">Visitor details</p>
      </div>

      <div className="flex flex-col items-center gap-2 border-b border-app-border! px-4 py-6 text-center">
        <ContactAvatar name={visitor.name} size="lg" />
        <p className="text-base font-semibold capitalize text-app-text">
          {visitorName(chat)}
        </p>
        <Badge tone={isConverted(chat) ? "green" : "gray"}>
          {isConverted(chat) ? "Lead captured" : "Anonymous visitor"}
        </Badge>
      </div>

      <div className="divide-y divide-app-border px-4 py-2">
        <Row
          icon={Phone}
          label="Phone"
          value={visitor.phone}
          href={visitor.phone ? `tel:${visitor.phone}` : undefined}
        />
        <Row
          icon={Mail}
          label="Email"
          value={visitor.email}
          href={visitor.email ? `mailto:${visitor.email}` : undefined}
        />
        <Row icon={CalendarDays} label="Dates" value={stay} />
        <Row icon={Users} label="Guests" value={visitor.guests} />
        <Row
          icon={MessageSquare}
          label="Messages"
          value={String(chat.messageCount ?? 0)}
        />
        <Row icon={Clock} label="First message" value={when(chat.createdAt)} />
        <Row
          icon={Clock}
          label="Last message"
          value={when(getLastActivity(chat))}
        />
        {/* the widget's visitor id: search it in EazbotWebConversations.sessionId */}
        <Row icon={Fingerprint} label="Visitor ID" value={chat.sessionId} />
      </div>
    </div>
  );
};

export default BotVisitorPanel;
