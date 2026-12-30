import { useEffect, useRef } from "react";
import WebSocketClient from "../../../../config/websocketClient";
import { WEBSOCKET_EVENTS, WS_BASE_URL } from "../../../../data/constant";
import useNotificationSound from "../../../../hooks/useNotificationSound";
import { useMarkConversationReadMutation } from "../../../../redux/api/whatsappApi";
import { samePhone } from "../chatUtils";
import { rememberEarlyStatus } from "../sendFailure";
import { useChatCache } from "./useChatCache";

const sameMessage = (a, b) =>
  (a._id && a._id === b._id) || (a.messageId && a.messageId === b.messageId);

// Keeps the chat live: new conversations, incoming messages, replies sent by
// the AI and delivery ticks, as they are pushed over the websocket.
// `openConversation` is the one on screen (or null).
//
// One socket is opened for the life of the page. The handler reads the
// latest props through a ref, so the socket is never reopened when they
// change (reopening would drop whatever arrives in between).
// `onUnknownChat()` reloads the conversation list; called (at most every 10 s)
// when a message arrives for a chat that isn't in it.
// The lead page shows one chat only: `quiet` leaves out the sound (the
// notifications play theirs), and `onEvent(event, data)` gets every event of
// this account first.
export const useChatSocket = ({ hid, ndid, openConversation, onUnknownChat, quiet = false, onEvent }) => {
  const cache = useChatCache(hid);
  const playSound = useNotificationSound("/notification-sound/Sound1.mp3");
  const [markRead] = useMarkConversationReadMutation();

  const latest = useRef();
  latest.current = { ndid, openConversation, cache, playSound, markRead, onUnknownChat, quiet, onEvent };
  const lastReload = useRef(0);

  useEffect(() => {
    const client = new WebSocketClient(WS_BASE_URL);

    client.connect(({ event, data }) => {
      const { ndid, openConversation, cache, markRead, onUnknownChat, quiet, onEvent } =
        latest.current;
      if (!data) return;
      const playSound = () => !quiet && latest.current.playSound();
      if (data.ndid === ndid) onEvent?.(event, data);

      // a burst of messages for unknown chats reloads the list once
      const reloadList = () => {
        if (Date.now() - lastReload.current < 10_000) return;
        lastReload.current = Date.now();
        onUnknownChat?.();
      };

      const appendToOpenChat = (message) =>
        cache.patchMessages(openConversation._id, (messages) => {
          if (!messages.some((item) => sameMessage(item, message))) {
            messages.push(message);
          }
        });

      switch (event) {
        case WEBSOCKET_EVENTS.WHATSAPP_NEW_CONVERSATION: {
          if (data.ndid !== ndid) return;
          playSound();
          cache.patchConversations((conversations) => {
            if (conversations.some((item) => item._id === data._id)) return;
            conversations.unshift({
              _id: data._id,
              phone: data.phone,
              name: data.name,
              waUsername: data.waUsername,
              profile_image: data.profile_image,
              last_message: data.last_message,
              // the guest wrote first: the 24-hour window is open
              lastInboundAt: data.lastInboundAt || new Date().toISOString(),
              status: data.status,
              unread_count: 0,
              updatedAt: new Date().toISOString(),
              createdAt: data.createdAt,
            });
          });
          return;
        }

        case WEBSOCKET_EVENTS.WHATSAPP_NEW_MESSAGE: {
          if (data.ndid !== ndid) return;
          playSound();

          const isOpen =
            openConversation && samePhone(data.from, openConversation.phone);
          const time = data.createdAt || new Date().toISOString();
          let missing = false;

          cache.patchConversations((conversations) => {
            const conversation = conversations.find((item) =>
              samePhone(item.phone, data.from),
            );
            if (!conversation) {
              // not in the list yet (e.g. its "new conversation" event was
              // missed): load the list again so the chat shows up
              missing = true;
              return;
            }

            conversation.last_message = {
              text: data.body || data.text,
              sender: "contact",
              created_at: time,
              updated_at: data.updatedAt || time,
            };
            // an incoming message (re)opens the 24-hour window: "Active"
            conversation.lastInboundAt = time;
            conversation.updatedAt = time;
            if (!isOpen) {
              conversation.unread_count = (conversation.unread_count || 0) + 1;
            }
          });

          if (missing) reloadList();

          if (isOpen) {
            appendToOpenChat(data);
            // it is being read right now
            markRead(openConversation._id);
          }
          return;
        }

        // a message sent by the business: an AI / auto reply, or one typed
        // in the WhatsApp Business app on the phone (source "business_app")
        case WEBSOCKET_EVENTS.WHATSAPP_AUTO_NEW_MESSAGE: {
          if (data.ndid !== ndid) return;
          const time = data.createdAt || new Date().toISOString();

          cache.patchConversations((conversations) => {
            const conversation = conversations.find((item) =>
              samePhone(item.phone, data.to),
            );
            if (!conversation) return;
            conversation.last_message = {
              text: data.body || data.text || data.messageType,
              sender: "me",
              created_at: time,
              updated_at: data.updatedAt || time,
            };
            conversation.updatedAt = time;
            // answered on the phone: read there
            if (data.source === "business_app") conversation.unread_count = 0;
          });

          if (openConversation && samePhone(data.to, openConversation.phone)) {
            appendToOpenChat(data);
          }
          return;
        }

        case WEBSOCKET_EVENTS.WHATSAPP_MESSAGE_STATUS: {
          const update = {
            status: data.status,
            ...(data.failure && { failure: data.failure }),
          };
          let found = false;
          if (openConversation) {
            cache.patchMessages(openConversation._id, (messages) => {
              const message = messages.find(
                (item) => item.messageId === data.messageId,
              );
              if (message) {
                Object.assign(message, update);
                found = true;
              }
            });
          }
          // may be a message whose send hasn't answered yet
          if (!found) rememberEarlyStatus(data.messageId, update);
          return;
        }

        default:
      }
    });

    return () => client.close();
  }, []);
};
