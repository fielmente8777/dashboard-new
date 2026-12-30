import { useCallback, useMemo } from "react";
import { useDispatch } from "react-redux";
import { useGetIntegrationStatusQuery, whatsappApi } from "../../../redux/api/whatsappApi";
import { INSTAGRAM, MESSENGER } from "../../ConversationalTool/InstagramDM/dmChannels";
import { MAX_CHATS, exchangesOf, lastActivity, lessonsFrom, pickChats, startOf } from "../utils/learnFromChats";

// chats read at the same time
const AT_ONCE = 4;

const connectedTo = (accounts) => accounts.data?.enabled !== false && accounts.data?.accounts?.length > 0;

// Reads the hotel's recent guest chats on every connected channel.
// Only reads: chats are not marked as read and nothing is sent.
export const useChatLessons = ({ hid, open }) => {
  const dispatch = useDispatch();
  const skip = !hid || !open;
  const whatsapp = useGetIntegrationStatusQuery(hid, { skip });
  const instagram = INSTAGRAM.useAccounts(hid, { skip });
  const messenger = MESSENGER.useAccounts(hid, { skip });

  const onWhatsApp = Boolean(whatsapp.data?.metaWhatsapp);
  const onInstagram = connectedTo(instagram);
  const onMessenger = connectedTo(messenger);

  const channels = useMemo(
    () =>
      [
        onWhatsApp && { name: "WhatsApp", api: whatsappApi, lists: { conversations: "getConversations", messages: "getMessages" } },
        onInstagram && INSTAGRAM,
        onMessenger && MESSENGER,
      ].filter(Boolean),
    [onWhatsApp, onInstagram, onMessenger],
  );

  // -> { answers, unanswered, chats, skipped, until }
  // `until`: how far this run read, or null when it left chats out
  const read = useCallback(
    async ({ since, faqs, onProgress }) => {
      const from = startOf(since);
      const get = (channel, list, arg) =>
        dispatch(channel.api.endpoints[channel.lists[list]].initiate(arg, { subscribe: false, forceRefetch: true })).unwrap();

      const lists = await Promise.all(
        channels.map(async (channel) =>
          pickChats(await get(channel, "conversations", hid), from).map((conversation) => ({ channel, conversation })),
        ),
      );
      const all = lists.flat().sort((a, b) => lastActivity(b.conversation) - lastActivity(a.conversation));
      const chats = all.slice(0, MAX_CHATS);

      const exchanges = [];
      const queue = [...chats];
      let done = 0;
      let failed = 0;
      const worker = async () => {
        for (let next = queue.shift(); next; next = queue.shift()) {
          try {
            const messages = await get(next.channel, "messages", next.conversation._id);
            exchanges.push(...exchangesOf(messages, next.conversation.name || next.conversation.username));
          } catch {
            failed += 1; // one chat that does not load must not stop the others
          }
          done += 1;
          onProgress?.({ done, total: chats.length });
        }
      };
      onProgress?.({ done: 0, total: chats.length });
      await Promise.all(Array.from({ length: AT_ONCE }, worker));
      if (chats.length && failed === chats.length) throw new Error("Could not read your chats. Please try again.");

      const skipped = all.length - chats.length + failed;
      const newest = exchanges.reduce((latest, exchange) => Math.max(latest, exchange.at), 0);
      return {
        ...lessonsFrom(exchanges, { from, faqs }),
        chats: chats.length - failed,
        skipped,
        until: skipped ? null : newest || null,
      };
    },
    [channels, dispatch, hid],
  );

  return {
    channels: channels.map((channel) => channel.name),
    checking: [whatsapp, instagram, messenger].some((query) => query.isLoading),
    read,
  };
};
