import { useCallback, useEffect, useMemo, useRef } from "react";
import { WEBSOCKET_EVENTS } from "../../../data/constant";
import { useGetLeadChatQuery } from "../../../redux/api/leadsApi";
import { useGetConversationsQuery } from "../../../redux/api/whatsappApi";
import { getWindowStart, isWindowClosed, samePhone } from "../../ConversationalTool/WhatsApp/chatUtils";
import { useChatSocket } from "../../ConversationalTool/WhatsApp/hooks/useChatSocket";
import { chatFromConversation } from "../leadChat";
import { getLeadPhone } from "../leadUtils";

// events that can change where a lead's chat stands
const CHAT_EVENTS = [
  WEBSOCKET_EVENTS.WHATSAPP_NEW_CONVERSATION,
  WEBSOCKET_EVENTS.WHATSAPP_NEW_MESSAGE,
  WEBSOCKET_EVENTS.WHATSAPP_AUTO_NEW_MESSAGE,
];
// several messages at once reload it once
const RELOAD_DELAY = 800;

// The WhatsApp chat of the lead on screen, kept live.
//   lead     the lead, or null while it loads
//   visible  the chat is being looked at: new messages are marked as read
// Returns { chat, conversation, loading, failed, reload }; see leadChat.js for `chat`.
export const useLeadChat = ({ hid, ndid, lead, visible }) => {
  const leadHid = lead?.hId || hid;
  const phone = lead ? getLeadPhone(lead) : "";
  const skip = !lead?._id || !leadHid;

  const query = useGetLeadChatQuery({ hid: leadHid, leadId: lead?._id }, { skip, refetchOnMountOrArgChange: true });

  // a server without /leads/:id/chat: find the chat in the client's list, as the
  // WhatsApp button always did
  const oldServer = (query.error?.originalStatus ?? query.error?.status) === 404;
  const list = useGetConversationsQuery(leadHid, { skip: skip || !oldServer || !phone });
  const listed = useMemo(() => {
    if (!oldServer) return null;
    const chats = list.data || [];
    return (
      chats.find((item) => String(item._id) === String(lead?.conversationId)) ||
      chats.find((item) => samePhone(item.phone, phone)) ||
      null
    );
  }, [oldServer, list.data, lead?.conversationId, phone]);

  const conversation = oldServer ? listed : query.currentData?.conversation || null;
  const chat = oldServer
    ? chatFromConversation(listed, listed ? !isWindowClosed(getWindowStart(listed)) : false) || { state: "none", reason: null }
    : (query.currentData?.chat ?? null);

  const { refetch } = query;
  const refetchList = list.refetch;
  const timer = useRef(null);
  const reload = useCallback(() => {
    clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      if (oldServer) refetchList();
      else if (!skip) refetch();
    }, RELOAD_DELAY);
  }, [oldServer, refetch, refetchList, skip]);
  useEffect(() => () => clearTimeout(timer.current), []);

  useChatSocket({
    hid: leadHid,
    ndid,
    quiet: true,
    openConversation: visible ? conversation : null,
    onEvent: (event, data) => {
      if (!CHAT_EVENTS.includes(event)) return;
      // a guest who hides their number is recognised by the chat itself
      if (lead?.conversationId && String(data.conversationId) === String(lead.conversationId)) reload();
      else if (phone && [data.from, data.to, data.phone].some((number) => samePhone(number, phone))) reload();
    },
  });

  return {
    chat,
    conversation,
    loading: !skip && (oldServer ? list.isLoading : query.isLoading || (query.isFetching && !query.currentData)),
    failed: oldServer ? list.isError : query.isError,
    reload,
  };
};
