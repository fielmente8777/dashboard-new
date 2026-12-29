import { MessageCircle, Send, Settings } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { useSelector } from "react-redux";
import { useNavigate } from "react-router-dom";
import TemplateChooser from "../../../components/WhatsApp/TemplateChooser";
import {
  buildTemplatePayload,
  getTemplateDefaults,
  isTemplateFilled,
} from "../../../components/WhatsApp/templateValues";
import Button from "../../../components/ui/Button";
import Icon from "../../../components/ui/Icon";
import { ErrorState, Skeleton } from "../../../components/ui/States";
import { useToast } from "../../../context/ToastContext";
import { useGetWhatsAppTemplatesQuery } from "../../../redux/api/callsApi";
import {
  useMarkConversationReadMutation,
  useSendMessageMutation,
} from "../../../redux/api/whatsappApi";
import { selectCurrentLocation } from "../../../redux/slice/UserSlice";
import { settingsPath } from "../../../routes/paths";
import { isViewerSession } from "../../../utils/session";
import ChatPanel from "../../ConversationalTool/WhatsApp/components/ChatPanel";
import { useChatCache } from "../../ConversationalTool/WhatsApp/hooks/useChatCache";
import { leadChatLine, leadTemplateValues, toWhatsAppNumber } from "../leadChat";
import { getLeadPhone } from "../leadUtils";

const NO_VALUES = { body: [], header: [] };
const NO_NOTES = [];

// No chat yet, or our message did not arrive: why, and a template to start it.
const StartChat = ({ lead, hid, chat, onSent }) => {
  const navigate = useNavigate();
  const { showToast } = useToast();
  const accountName = useSelector((state) => state.userProfile.user?.Profile?.hotelName) || "";
  const hotelName = useSelector(selectCurrentLocation)?.local || accountName;
  const [sendMessage, { isLoading }] = useSendMessageMutation();
  const notConnected = chat.reason === "not_connected";
  const phone = toWhatsAppNumber(getLeadPhone(lead));
  const canSend = Boolean(phone) && !notConnected && !isViewerSession();

  const templatesQuery = useGetWhatsAppTemplatesQuery(hid, { skip: !hid || !canSend });
  const templates = useMemo(
    () => (templatesQuery.data || []).filter((item) => !item.status || item.status === "APPROVED"),
    [templatesQuery.data],
  );
  const [template, setTemplate] = useState(null);
  const [values, setValues] = useState(NO_VALUES);

  const pick = (picked) => {
    setTemplate(picked);
    setValues(leadTemplateValues(getTemplateDefaults(picked), { name: lead.Name || lead.name, hotelName }));
  };

  // the thank-you is ready to send when there is one
  useEffect(() => {
    if (template) return;
    const thanks = templates.find((item) => /thank/i.test(item.name));
    if (thanks) pick(thanks);
    // only when the templates arrive
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [templates]);

  const send = async () => {
    const result = await sendMessage({ hid, payload: buildTemplatePayload(phone, template, values) });
    if (result.data?.success) {
      showToast({ message: "Message sent", type: "success" });
      onSent();
      return;
    }
    showToast({ message: result.data?.responseMessage || "Could not send the message.", type: "error" });
  };

  return (
    <div className="space-y-4 p-4 sm:p-5">
      <div className="flex items-start gap-3">
        <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-300">
          <Icon icon={MessageCircle} size="lg" />
        </span>
        <div className="min-w-0">
          <h4 className="text-sm font-semibold text-app-text">
            {chat.state === "failed" ? "The message did not reach the guest" : "Start the chat"}
          </h4>
          <p className="mt-0.5 text-sm text-app-text-muted">{leadChatLine(chat)}</p>
        </div>
      </div>

      {notConnected && (
        <Button variant="secondary" icon={Settings} onClick={() => navigate(settingsPath("whatsapp", undefined, { hid }))}>
          Connect WhatsApp
        </Button>
      )}

      {canSend && (
        <>
          <p className="text-sm text-app-text-muted">
            WhatsApp allows only an approved template as the first message.
          </p>
          {templatesQuery.isLoading ? (
            <Skeleton className="h-40 w-full rounded-lg" />
          ) : (
            <TemplateChooser
              templates={templates}
              selected={template}
              values={values}
              onSelect={pick}
              onValuesChange={setValues}
            />
          )}
          {!templatesQuery.isLoading && templates.length === 0 && (
            <Button
              variant="secondary"
              icon={Settings}
              onClick={() => navigate(settingsPath("whatsapp", "auto-message", { hid }))}
            >
              Set up the thank-you
            </Button>
          )}
          {templates.length > 0 && (
            <Button icon={Send} loading={isLoading} disabled={!template || !isTemplateFilled(values)} onClick={send}>
              Send template
            </Button>
          )}
        </>
      )}
    </div>
  );
};

// The lead's WhatsApp chat, inside Notes & activity: the same chat as in Live
// Chat (messages, templates, quick replies, take over from the AI), or, while
// there is none, a template to start it.
//   leadChat               from useLeadChat
//   onSaveNote(message)    onTakeOver()
const LeadChat = ({ lead, hid, ndid, leadChat, onSaveNote, onTakeOver }) => {
  const { chat, conversation, loading, failed, reload } = leadChat;
  const notes = lead.notes || NO_NOTES;
  const savedNoteIds = useMemo(() => notes.map((note) => note?.messageId).filter(Boolean), [notes]);

  // opened here is read, as in Live Chat
  const cache = useChatCache(hid);
  const [markRead] = useMarkConversationReadMutation();
  const unreadId = conversation?.unread_count > 0 && !isViewerSession() ? conversation._id : null;
  useEffect(() => {
    if (!unreadId) return;
    cache.patchConversation(unreadId, { unread_count: 0 });
    markRead(unreadId);
  }, [unreadId, cache, markRead]);

  if (loading) {
    return (
      <div className="space-y-3 p-4 sm:p-5" aria-label="Loading the chat">
        <Skeleton className="h-12 w-2/3 rounded-2xl" />
        <Skeleton className="ml-auto h-10 w-1/2 rounded-2xl" />
        <Skeleton className="h-16 w-3/5 rounded-2xl" />
      </div>
    );
  }
  if (failed) {
    return (
      <div className="p-4 sm:p-5">
        <ErrorState message="Could not load the WhatsApp chat." onRetry={reload} />
      </div>
    );
  }
  if (chat?.state === "sending") {
    return <p className="p-6 text-center text-sm text-app-text-muted">{leadChatLine(chat)}</p>;
  }
  // a chat without any message yet (the first one was refused) has nothing to show
  if (!conversation || !chat?.started) return <StartChat key={lead._id} lead={lead} hid={hid} chat={chat || { state: "none" }} onSent={reload} />;

  return (
    <div className="flex h-[min(36rem,75dvh)] min-h-96 flex-col">
      <ChatPanel
        key={conversation._id}
        embedded
        conversation={conversation}
        hid={hid}
        ndid={ndid}
        knownLeadId={lead._id}
        savedNoteIds={savedNoteIds}
        autoMessageId={lead.welcome?.messageId}
        onSaveNote={isViewerSession() ? undefined : onSaveNote}
        onTakeOver={onTakeOver}
        onSend={reload}
      />
    </div>
  );
};

export default LeadChat;
