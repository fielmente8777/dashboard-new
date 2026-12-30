import { CalendarDays, Mail, MessageCircle, Minus, Phone, SendHorizontal, Users, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useConfirm } from "../../context/ConfirmContext";
import { useToast } from "../../context/ToastContext";
import { getApiErrorMessage } from "../../redux/api/baseApi";
import {
  useEndExecutiveChatMutation,
  useReplyExecutiveChatMutation,
} from "../../redux/api/eazbotExecutiveApi";
import { playNotificationSound } from "../Notifications/notificationAlert";
import Button from "../ui/Button";
import Icon from "../ui/Icon";
import IconButton from "../ui/IconButton";
import { endedText, lastVisitorSeq, unreadCount } from "./executiveChat";
import { readableDate } from "./visitorDates";

const MAX_LENGTH = 1000;

const chatName = (chat) => chat.visitor?.name || "Website visitor";
const time = (at) => new Date(at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });

const Fact = ({ icon, children }) => (
  <span className="inline-flex min-w-0 items-center gap-1">
    <Icon icon={icon} size="xs" className="shrink-0" />
    <span className="truncate">{children}</span>
  </span>
);

const VisitorFacts = ({ visitor = {} }) => {
  const dates = [readableDate(visitor.checkIn), readableDate(visitor.checkOut)].filter(Boolean);
  if (!visitor.phone && !visitor.email && !dates.length && !visitor.guests) return null;
  return (
    <div className="flex shrink-0 flex-wrap gap-x-3 gap-y-1 border-b border-app-border! px-4 py-2 text-xs text-app-text-muted">
      {visitor.phone && (
        <Fact icon={Phone}>
          <a href={`tel:${visitor.phone.replace(/[^\d+]/g, "")}`} className="hover:underline">
            {visitor.phone}
          </a>
        </Fact>
      )}
      {visitor.email && <Fact icon={Mail}>{visitor.email}</Fact>}
      {dates.length > 0 && <Fact icon={CalendarDays}>{dates.join(" → ")}</Fact>}
      {visitor.guests && <Fact icon={Users}>{visitor.guests} guests</Fact>}
    </div>
  );
};

const Messages = ({ chat }) => {
  const listRef = useRef(null);
  useEffect(() => {
    const list = listRef.current;
    if (list) list.scrollTop = list.scrollHeight;
  }, [chat.messages.length, chat.ended]);

  return (
    <div
      ref={listRef}
      aria-live="polite"
      className="min-h-0 flex-1 space-y-2 overflow-y-auto overscroll-contain bg-app-bg px-4 py-3"
    >
      <p className="text-center text-xs text-app-text-muted">
        You are chatting live with {chatName(chat)} on your website.
      </p>
      {chat.messages.map((message) => {
        const mine = message.from === "executive";
        return (
          <div key={message.seq} className={`flex ${mine ? "justify-end" : "justify-start"}`}>
            <div
              className={`max-w-[80%] rounded-2xl px-3 py-2 text-sm shadow-sm ${
                mine
                  ? "rounded-br-md bg-primary text-white dark:bg-blue-600"
                  : "rounded-bl-md border border-app-border! bg-app-surface text-app-text"
              }`}
            >
              <p className="whitespace-pre-wrap break-words">{message.text}</p>
              <p className={`mt-0.5 text-right text-[10px] ${mine ? "text-white/75" : "text-app-text-faint"}`}>
                {time(message.at)}
              </p>
            </div>
          </div>
        );
      })}
      {chat.ended && <p className="py-1 text-center text-xs text-app-text-muted">{endedText(chat)}</p>}
    </div>
  );
};

// keyed by chat, so each one keeps its own draft
const Composer = ({ chat, onSent, onEnded }) => {
  const { showToast } = useToast();
  const [reply, { isLoading }] = useReplyExecutiveChatMutation();
  const [text, setText] = useState("");
  // the same text sent again after a failure keeps its id: never added twice
  const attemptRef = useRef(null);
  const fieldRef = useRef(null);

  useEffect(() => fieldRef.current?.focus(), []);

  const send = async (e) => {
    e?.preventDefault();
    const body = text.trim();
    if (!body || isLoading) return;
    if (attemptRef.current?.text !== body) {
      attemptRef.current = { text: body, clientId: `d-${Date.now()}-${Math.random().toString(36).slice(2, 10)}` };
    }
    try {
      const message = await reply({ requestId: chat.requestId, ...attemptRef.current }).unwrap();
      attemptRef.current = null;
      // keep anything typed while it was being sent
      setText((now) => (now.trim() === body ? "" : now));
      if (message) onSent(message);
    } catch (error) {
      if (error?.status === 410 || error?.status === 404) onEnded();
      else showToast({ message: getApiErrorMessage(error, "Message not sent. Please try again."), type: "error" });
    }
  };

  return (
    <form
      onSubmit={send}
      className="flex shrink-0 items-end gap-2 border-t border-app-border! bg-app-surface p-3 max-sm:pb-[max(0.75rem,env(safe-area-inset-bottom))]"
    >
      <textarea
        ref={fieldRef}
        rows={1}
        value={text}
        maxLength={MAX_LENGTH}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) send(e);
        }}
        placeholder="Type your reply…"
        aria-label={`Reply to ${chatName(chat)}`}
        className="field-sizing-content max-h-28 min-h-9 min-w-0 flex-1 resize-none rounded-lg border border-app-border! bg-app-surface-secondary px-3 py-1.5 text-sm leading-6 text-app-text outline-none focus:border-blue-500!"
      />
      <Button type="submit" icon={SendHorizontal} loading={isLoading} disabled={!text.trim()} aria-label="Send" className="px-3!" />
    </form>
  );
};

// The live chats this person accepted: a panel that stays open while they use
// the rest of the dashboard. It keeps clear of the AI assistant's corner; on a
// phone it fills the screen. Minimised, it is a small button under the top bar.
//   openRequest: { requestId } of the chat just accepted (shown at once)
const ExecutiveChatPanel = ({ chats, openRequest, putChat, dropChat, refresh, inline = false }) => {
  const { confirm } = useConfirm();
  const { showToast } = useToast();
  const [endChat, { isLoading: isEnding }] = useEndExecutiveChatMutation();
  const [activeId, setActiveId] = useState(null);
  const [minimised, setMinimised] = useState(false);
  // requestId -> the last visitor message seen
  const [seen, setSeen] = useState({});
  const heardRef = useRef({});

  const active = chats.find((c) => c.requestId === activeId) || chats[0] || null;
  const activeSeq = active ? lastVisitorSeq(active) : 0;

  useEffect(() => {
    if (!openRequest) return;
    setActiveId(openRequest.requestId);
    setMinimised(false);
  }, [openRequest]);

  useEffect(() => {
    if (!active || minimised) return;
    setSeen((prev) =>
      prev[active.requestId] === activeSeq ? prev : { ...prev, [active.requestId]: activeSeq },
    );
  }, [active?.requestId, activeSeq, minimised]); // eslint-disable-line react-hooks/exhaustive-deps

  // a sound for a visitor message the person is not looking at
  useEffect(() => {
    let ring = false;
    chats.forEach((chat) => {
      const seq = lastVisitorSeq(chat);
      const looking = !minimised && !document.hidden && chat.requestId === active?.requestId;
      if (seq > (heardRef.current[chat.requestId] || 0) && !looking) ring = true;
      heardRef.current[chat.requestId] = seq;
    });
    if (ring) playNotificationSound();
  }, [chats]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!active) {
    if (!inline) return null;
    return (
      <section className="flex h-full min-h-72 flex-col overflow-hidden rounded-xl border border-app-border! bg-app-surface text-app-text">
        <header className="flex shrink-0 items-center gap-2 border-b border-app-border! px-4 py-3">
          <span className="size-2 rounded-full bg-gray-400" />
          <h2 className="text-sm font-semibold">Website live chat</h2>
        </header>
        <div className="flex flex-1 flex-col items-center justify-center p-8 text-center">
          <Icon icon={MessageCircle} size={28} className="text-app-text-faint" />
          <p className="mt-3 text-sm font-semibold">No active website chats</p>
          <p className="mt-1 max-w-sm text-sm text-app-text-muted">
            When a visitor asks to speak to an executive, accept their request and the conversation will appear here.
          </p>
        </div>
      </section>
    );
  }

  const unread = (chat) => unreadCount(chat, seen[chat.requestId]);
  const totalUnread = chats.reduce((sum, chat) => sum + unread(chat), 0);

  const handleEnd = async () => {
    const ok = await confirm(`${chatName(active)} will be told that the chat has ended.`, {
      title: "End this chat?",
      confirmText: "End chat",
    });
    if (!ok) return;
    try {
      const chat = await endChat(active.requestId).unwrap();
      if (chat) putChat(chat);
    } catch (error) {
      if (error?.status === 404) putChat({ ...active, ended: true });
      else showToast({ message: getApiErrorMessage(error, "Could not end the chat. Please try again."), type: "error" });
    }
  };

  if (minimised && !inline) {
    return createPortal(
      <button
        type="button"
        onClick={() => setMinimised(false)}
        className="anim-pop fixed right-4 top-[4.5rem] z-[9994] flex max-w-[70vw] items-center gap-2 rounded-full bg-emerald-600 py-2 pl-3 pr-4 text-sm font-semibold text-white shadow-xl transition hover:bg-emerald-500"
      >
        <Icon icon={MessageCircle} size="md" />
        <span className="truncate">{chats.length > 1 ? `${chats.length} live chats` : chatName(active)}</span>
        {totalUnread > 0 && (
          <span className="rounded-full bg-white px-1.5 text-xs text-emerald-700" aria-label={`${totalUnread} new messages`}>
            {totalUnread}
          </span>
        )}
      </button>,
      document.body,
    );
  }

  const panel = (
    <section
      aria-label="Live chat with website visitors"
      className={inline
        ? "flex h-full min-h-72 flex-col overflow-hidden rounded-xl border border-app-border! bg-app-surface text-app-text"
        : "anim-pop fixed inset-0 z-[9995] flex flex-col overflow-hidden bg-app-surface text-app-text shadow-2xl sm:inset-auto sm:bottom-6 sm:right-24 sm:z-[9994] sm:h-[min(32rem,calc(100dvh-7rem))] sm:w-96 sm:rounded-xl sm:border sm:border-app-border!"}
    >
      <header className="flex shrink-0 items-center gap-2 border-b border-app-border! px-4 py-2.5">
        <span className={`size-2 shrink-0 rounded-full ${active.ended ? "bg-gray-400" : active.visitorAway ? "bg-amber-500" : "bg-emerald-500"}`} />
        <div className="min-w-0 flex-1">
          <h2 className="truncate text-sm font-semibold">{chatName(active)}</h2>
          <p className="text-xs text-app-text-muted">{active.ended ? "Chat ended" : active.visitorAway ? "The visitor may have left" : "Live chat"}</p>
        </div>
        {!active.ended && (
          <Button variant="secondary" size="sm" onClick={handleEnd} loading={isEnding}>
            End chat
          </Button>
        )}
        {!inline && <IconButton icon={Minus} label="Minimise" onClick={() => setMinimised(true)} />}
        {active.ended && <IconButton icon={X} label="Close chat" onClick={() => dropChat(active.requestId)} />}
      </header>

      {chats.length > 1 && (
        <nav aria-label="Live chats" className="flex shrink-0 gap-1.5 overflow-x-auto border-b border-app-border! px-3 py-2">
          {chats.map((chat) => (
            <button
              key={chat.requestId}
              type="button"
              aria-pressed={chat.requestId === active.requestId}
              onClick={() => setActiveId(chat.requestId)}
              className={`flex max-w-36 shrink-0 items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium ${
                chat.requestId === active.requestId
                  ? "bg-blue-500/15 text-blue-700 dark:text-blue-300"
                  : "bg-app-surface-secondary text-app-text-muted"
              }`}
            >
              <span className="truncate">{chatName(chat)}</span>
              {unread(chat) > 0 && (
                <span className="rounded-full bg-emerald-600 px-1.5 text-[10px] text-white">{unread(chat)}</span>
              )}
            </button>
          ))}
        </nav>
      )}

      <VisitorFacts visitor={active.visitor} />
      <Messages key={`messages-${active.requestId}`} chat={active} />
      {!active.ended && (
        <Composer
          key={active.requestId}
          chat={active}
          onSent={(message) => putChat({ requestId: active.requestId, messages: [message] })}
          onEnded={() => refresh(active.requestId)}
        />
      )}
    </section>
  );
  return inline ? panel : createPortal(panel, document.body);
};

export default ExecutiveChatPanel;
