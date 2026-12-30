import {
  CalendarCheck,
  Clock,
  Loader2,
  Mail,
  MessageCircle,
  Phone,
} from "lucide-react";
import Badge from "../../../components/ui/Badge";
import { turnAwayLabel } from "../../../data/constant";
import Button from "../../../components/ui/Button";
import Icon from "../../../components/ui/Icon";
import { useContactActions } from "../../../components/ContactActions/useContactActions";
import { formatDateTime, timeAgo } from "../../../utils/formateDate";
import LeadAvatar from "../components/LeadAvatar";
import LeadNameEditor from "../components/LeadNameEditor";
import { describeLeadChat } from "../leadChat";
import {
  getFollowUpState,
  getLeadCreatedAt,
  getLeadEmail,
  getLeadName,
  canWhatsAppLead,
  getLeadPhone,
  getLeadSourceLabel,
  getSourceStyle,
  getStageTone,
} from "../leadUtils";

const FOLLOW_UP_BADGES = {
  overdue: { tone: "red", label: "Follow-up overdue" },
  today: { tone: "amber", label: "Follow up today" },
  upcoming: { tone: "sky", label: "Follow-up scheduled" },
};

// The top of a lead: who it is, where it stands, and the ways to reach them.
// Actions are passed in: onWhatsApp()  onCall()  onConvert()  onRename(name)
// `chat` is where the guest's WhatsApp chat stands (leadChat.js), or null.
const LeadHeader = ({ lead, chat, checkingWhatsApp, onWhatsApp, onCall, onConvert, onRename }) => {
  const phone = getLeadPhone(lead);
  const email = getLeadEmail(lead);
  const createdAt = getLeadCreatedAt(lead);
  const { emailGuest } = useContactActions();
  const followUp = FOLLOW_UP_BADGES[getFollowUpState(lead)];
  const chatBadge = describeLeadChat(chat);

  return (
    <section className="relative overflow-hidden rounded-xl border border-app-border! bg-app-surface">
      <div
        className="absolute inset-x-0 top-0 h-20 bg-gradient-to-r from-blue-500/20 via-indigo-500/15 to-emerald-500/20 dark:from-blue-500/25 dark:via-indigo-500/20 dark:to-emerald-500/20"
        aria-hidden="true"
      />
      <div className="relative flex flex-wrap items-end justify-between gap-4 p-4 pt-8 sm:p-5 sm:pt-10">
        <div className="flex min-w-0 items-center gap-4">
          {/* a solid base under the tinted avatar, so the banner does not show through */}
          <span
            className="shrink-0 rounded-2xl bg-app-surface p-1 shadow-sm"
            aria-hidden="true"
          >
            <LeadAvatar lead={lead} size="lg" />
          </span>
          <div className="min-w-0">
            <h1 className="min-w-0">
              <LeadNameEditor lead={lead} size="header" onSave={onRename} />
            </h1>
            <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
              {lead.status && (
                <Badge tone={getStageTone(lead.status)}>{lead.status}</Badge>
              )}
              <span
                className={`inline-flex rounded-md px-2 py-0.5 text-xs font-medium capitalize ${getSourceStyle(lead)}`}
              >
                {getLeadSourceLabel(lead).replace(/_/g, " ")}
              </span>
              {lead.status === "Converted" && lead.convertedAt && (
                <Badge tone="green">
                  Converted {formatDateTime(lead.convertedAt)}
                  {lead.convertedBy ? ` by ${lead.convertedBy}` : ""}
                </Badge>
              )}
              {lead.turnAwayCode && (
                <Badge tone="red">{turnAwayLabel(lead.turnAwayCode)}</Badge>
              )}
              {followUp && <Badge tone={followUp.tone}>{followUp.label}</Badge>}
              {chatBadge && <Badge tone={chatBadge.tone}>{chatBadge.label}</Badge>}
            </div>
            <p className="mt-1.5 flex items-center gap-1.5 text-xs text-app-text-muted">
              <Icon icon={Clock} size="xs" />
              {formatDateTime(createdAt)} · {timeAgo(createdAt)}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {canWhatsAppLead(lead) && (
            <Button
              icon={checkingWhatsApp ? Loader2 : MessageCircle}
              disabled={checkingWhatsApp}
              className={`bg-emerald-600! text-white hover:bg-emerald-500! ${checkingWhatsApp ? "[&_svg]:animate-spin" : ""}`}
              onClick={onWhatsApp}
            >
              WhatsApp
            </Button>
          )}
          {phone && (
            <Button variant="secondary" icon={Phone} onClick={onCall}>
              Call
            </Button>
          )}
          {email && (
            <Button
              variant="secondary"
              icon={Mail}
              onClick={() => emailGuest({ email, name: getLeadName(lead) })}
            >
              Email
            </Button>
          )}
          <Button icon={CalendarCheck} onClick={onConvert}>
            Convert to booking
          </Button>
        </div>
      </div>
    </section>
  );
};

export default LeadHeader;
