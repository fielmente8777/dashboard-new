import { useCallback, useEffect, useRef, useState } from "react";
import WebSocketClient from "../../config/websocketClient";
import { WEBSOCKET_EVENTS, WS_BASE_URL } from "../../data/constant";
import {
  useLazyGetExecutiveChatQuery,
  useLazyGetExecutiveChatsQuery,
} from "../../redux/api/eazbotExecutiveApi";
import { mergeChat } from "./executiveChat";

// if the "closed" message is lost, the pop-up still goes away on its own
const LOCAL_TIMEOUT_MS = 20_000;
// in case a websocket message is lost (AGENTS.md: no polling faster than 30 s)
const CHAT_FALLBACK_MS = 30_000;

// Website visitors who ask for a person, and the live chats this person
// accepted. The websocket only says that something is new; the messages
// themselves are read over HTTP with the login.
//   requests: ringing, oldest first   chats: open or just ended, oldest first
export const useExecutiveDesk = (ndid) => {
  const [requests, setRequests] = useState([]);
  const [chats, setChats] = useState([]);
  const [fetchChat] = useLazyGetExecutiveChatQuery();
  const [fetchChats] = useLazyGetExecutiveChatsQuery();

  const chatsRef = useRef(chats);
  chatsRef.current = chats;
  // chats being read now -> true when something newer came in meanwhile
  const readingRef = useRef(new Map());

  const dropRequest = useCallback(
    (requestId) => setRequests((prev) => prev.filter((r) => r.requestId !== requestId)),
    [],
  );

  const putChat = useCallback((chat) => {
    setChats((prev) =>
      prev.some((c) => c.requestId === chat.requestId)
        ? prev.map((c) => (c.requestId === chat.requestId ? mergeChat(c, chat) : c))
        : [...prev, chat],
    );
  }, []);

  const dropChat = useCallback(
    (requestId) => setChats((prev) => prev.filter((c) => c.requestId !== requestId)),
    [],
  );

  // one read at a time per chat; a message that arrives during it reads again
  const refresh = useCallback(
    async (requestId) => {
      const reading = readingRef.current;
      if (reading.has(requestId)) {
        reading.set(requestId, true);
        return;
      }
      let again = true;
      while (again) {
        reading.set(requestId, false);
        const { data, error } = await fetchChat(requestId);
        // gone on the server (it was restarted): nobody is on the other side
        if (error?.status === 404) {
          setChats((prev) => prev.map((c) => (c.requestId === requestId ? { ...c, ended: true } : c)));
        } else if (data && !error && chatsRef.current.some((c) => c.requestId === requestId)) {
          putChat(data);
        }
        again = reading.get(requestId);
      }
      reading.delete(requestId);
    },
    [fetchChat, putChat],
  );

  const refreshOpen = useCallback(() => {
    chatsRef.current.filter((c) => !c.ended).forEach((c) => refresh(c.requestId));
  }, [refresh]);

  useEffect(() => {
    if (!ndid) return;
    let live = true;
    // the chats left open before a reload
    fetchChats().then(({ data }) => {
      if (live && Array.isArray(data)) data.forEach(putChat);
    });

    const client = new WebSocketClient(WS_BASE_URL);
    client.connect(({ event, data }) => {
      if (!data?.requestId || String(data.ndid) !== String(ndid)) return;
      if (event === WEBSOCKET_EVENTS.EAZBOT_EXECUTIVE_REQUEST) {
        setRequests((prev) =>
          prev.some((r) => r.requestId === data.requestId)
            ? prev
            : [...prev, { ...data, receivedAt: Date.now() }],
        );
      } else if (event === WEBSOCKET_EVENTS.EAZBOT_EXECUTIVE_CLOSED) {
        dropRequest(data.requestId);
      } else if (event === WEBSOCKET_EVENTS.EAZBOT_EXECUTIVE_CHAT) {
        if (chatsRef.current.some((c) => c.requestId === data.requestId)) refresh(data.requestId);
      }
      // on every (re)connect: what was said while the socket was down
    }, refreshOpen);

    return () => {
      live = false;
      client.close();
      setRequests([]);
      setChats([]);
    };
  }, [ndid, fetchChats, putChat, dropRequest, refresh, refreshOpen]);

  const hasOpenChat = chats.some((c) => !c.ended);
  useEffect(() => {
    if (!hasOpenChat) return;
    const timer = setInterval(() => {
      if (!document.hidden) refreshOpen();
    }, CHAT_FALLBACK_MS);
    return () => clearInterval(timer);
  }, [hasOpenChat, refreshOpen]);

  // the local fallback for a lost "closed" message
  useEffect(() => {
    if (requests.length === 0) return;
    const timer = setInterval(() => {
      const cutoff = Date.now() - LOCAL_TIMEOUT_MS;
      setRequests((prev) => {
        const next = prev.filter((r) => r.receivedAt > cutoff);
        return next.length === prev.length ? prev : next;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [requests.length]);

  return { requests, dropRequest, chats, putChat, dropChat, refresh };
};
