import { ExternalLink, NotebookPen } from "lucide-react";
import { Link } from "react-router-dom";
import Badge from "../../../components/ui/Badge";
import Icon from "../../../components/ui/Icon";
import Tabs from "../../../components/ui/Tabs";
import { PAGES, dashboardPath } from "../../../routes/paths";
import NotesCard from "../../Enquiry/ViewAndManageLead/NotesCard";
import { LEAD_CHAT_STEPS, describeLeadChat, leadChatLine, leadChatProgress } from "../leadChat";
import LeadChat from "./LeadChat";

// Lead received → message sent → read → guest replied
const ChatSteps = ({ chat }) => {
  const done = leadChatProgress(chat);
  return (
    <ol className="grid grid-cols-4 gap-2" aria-label="Where the chat stands">
      {LEAD_CHAT_STEPS.map((step, index) => {
        const reached = index < done;
        const failed = index === 1 && chat.state === "failed";
        return (
          <li key={step} className="min-w-0">
            <span
              className={`block h-1.5 rounded-full ${reached ? "bg-emerald-500" : failed ? "bg-red-500" : "bg-app-text-faint/25"}`}
              aria-hidden="true"
            />
            <span className={`mt-1 block text-xs ${reached ? "text-app-text" : "text-app-text-muted"}`}>
              {step}
              {reached && <span className="sr-only"> (done)</span>}
            </span>
          </li>
        );
      })}
    </ol>
  );
};

// Notes & activity on a lead: the guest's WhatsApp chat and the team's notes.
// Instagram and Messenger leads have their own chats, so they show notes only.
//   tab, onTabChange   "chat" | "notes"
//   leadChat           from useLeadChat
const LeadActivityCard = ({ lead, setLead, hid, ndid, leadChat, tab, onTabChange, onSaveNote, onTakeOver }) => {
  const { chat, conversation, loading } = leadChat;
  const hasChat = Boolean(chat) || loading || leadChat.failed;
  const badge = describeLeadChat(chat);
  const shown = hasChat ? tab : "notes";

  return (
    <section id="lead-activity" className="scroll-mt-4 overflow-hidden rounded-xl border border-app-border! bg-app-surface">
      <div className="space-y-3 border-b border-app-border! p-4 sm:px-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <span className="flex size-8 items-center justify-center rounded-lg bg-blue-500/10 text-blue-600 dark:text-blue-300">
              <Icon icon={NotebookPen} size="sm" />
            </span>
            <h3 className="text-sm font-semibold text-app-text">Notes & activity</h3>
          </div>
          {badge && <Badge tone={badge.tone}>{badge.label}</Badge>}
        </div>
        {chat && (
          <>
            <ChatSteps chat={chat} />
            {chat.started && chat.state !== "none" && (
              <p
                className={`text-xs ${chat.state === "failed" ? "text-red-700 dark:text-red-300" : "text-app-text-muted"}`}
              >
                {leadChatLine(chat)}
              </p>
            )}
          </>
        )}
        {hasChat && (
          <div className="flex flex-wrap items-center justify-between gap-2">
            <Tabs
              tabs={[
                { value: "chat", label: "WhatsApp chat", count: shown === "chat" ? 0 : conversation?.unread_count },
                { value: "notes", label: `Notes (${lead.notes?.length || 0})` },
              ]}
              value={shown}
              onChange={onTabChange}
            />
            {conversation && (
              <Link
                to={dashboardPath(PAGES.CHAT_WHATSAPP, {
                  hid,
                  query: { conversationId: conversation._id, phone: conversation.phone, leadId: lead._id },
                })}
                className="flex items-center gap-1 text-xs font-medium text-blue-600 hover:underline dark:text-blue-300"
              >
                Open in Live Chat <Icon icon={ExternalLink} size="xs" />
              </Link>
            )}
          </div>
        )}
      </div>

      {shown === "chat" ? (
        <LeadChat lead={lead} hid={hid} ndid={ndid} leadChat={leadChat} onSaveNote={onSaveNote} onTakeOver={onTakeOver} />
      ) : (
        <NotesCard bare lead={lead} setLead={setLead} />
      )}
    </section>
  );
};

export default LeadActivityCard;
