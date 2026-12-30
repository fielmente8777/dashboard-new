import { useCallback, useEffect, useRef, useState } from "react";
import {
  useLazyGetExecutiveChatQuery,
  useLazyGetExecutiveChatsQuery,
  useLazyGetRingingExecutiveQuery,
} from "../../redux/api/eazbotExecutiveApi";
import { mergeChat } from "./executiveChat";
import { openLiveChatStream } from "./liveChatStream";

// if the "closed" message is lost, the pop-up still goes away on its own
const LOCAL_TIMEOUT_MS = 5_000;
// in case a live update is lost (AGENTS.md: no polling faster than 30 s)
const CHAT_FALLBACK_MS = 30_000;

// Website visitors who ask for a person, and the live chats this person
// accepted. The event stream only says that something is new; who is waiting and
// the messages themselves are read over HTTP with the login.
//   requests: ringing, oldest first   chats: open or just ended, oldest first
export const useExecutiveDesk = (ndid) => {
  const [requests, setRequests] = useState([]);
  const [chats, setChats] = useState([]);
  const [fetchChat] = useLazyGetExecutiveChatQuery();
  const [fetchChats] = useLazyGetExecutiveChatsQuery();
  const [fetchRinging] = useLazyGetRingingExecutiveQuery();

  const chatsRef = useRef(chats);
  chatsRef.current = chats;
  // chats being read now -> true when something newer came in meanwhile
  const readingRef = useRef(new Map());

  // closed, or "Not now": a slow answer must not bring their pop-up back
  const droppedRef = useRef(new Set());

  const dropRequest = useCallback((requestId) => {
    droppedRef.current.add(requestId);
    setRequests((prev) => prev.filter((r) => r.requestId !== requestId));
  }, []);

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

  // the chats this person has open on the server (a reload, a lost answer)
  const ndidRef = useRef(ndid);
  ndidRef.current = ndid;
  const loadChats = useCallback(async () => {
    const askedFor = ndidRef.current;
    const { data } = await fetchChats();
    if (Array.isArray(data) && ndidRef.current === askedFor) data.forEach(putChat);
  }, [fetchChats, putChat]);

  useEffect(() => {
    if (!ndid) return;
    let live = true;
    loadChats();

    // one read at a time; a ring that comes in during it reads again
    let reading = false;
    let again = false;
    const loadRinging = async () => {
      if (reading) {
        again = true;
        return;
      }
      reading = true;
      const { data } = await fetchRinging();
      reading = false;
      if (!live) return;
      if (again) {
        again = false;
        loadRinging();
      }
      if (!Array.isArray(data)) return;
      const now = Date.now();
      setRequests((prev) => {
        const known = new Set([...droppedRef.current, ...prev.map((r) => r.requestId)]);
        const fresh = data.filter((r) => !known.has(r.requestId));
        // the time left is counted on this device: the server's clock may differ
        return fresh.length ? [...prev, ...fresh.map((r) => ({ ...r, endsAt: now + r.msLeft }))] : prev;
      });
    };

    const closeStream = openLiveChatStream({
      onEvent: (event, { requestId }) => {
        if (event === "ring") loadRinging();
        else if (event === "closed") dropRequest(requestId);
        else if (event === "chat" && chatsRef.current.some((c) => c.requestId === requestId)) refresh(requestId);
      },
      // on every (re)connect: who rang and what was said while it was down
      onOpen: () => {
        loadRinging();
        refreshOpen();
      },
    });

    return () => {
      live = false;
      closeStream();
      setRequests([]);
      setChats([]);
    };
  }, [ndid, fetchRinging, loadChats, dropRequest, refresh, refreshOpen]);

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
        const next = prev.filter((r) => r.endsAt > cutoff);
        return next.length === prev.length ? prev : next;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [requests.length]);

  return { requests, dropRequest, chats, loadChats, putChat, dropChat, refresh };
};
