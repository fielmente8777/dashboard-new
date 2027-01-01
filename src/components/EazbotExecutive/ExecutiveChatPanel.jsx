import { MessageCircle, Minus, SendHorizontal, X } from "lucide-react";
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
import { Messages, VisitorFacts } from "./chatParts";
import { chatName, lastVisitorSeq, unreadCount } from "./executiveChat";

const MAX_LENGTH = 1000;

// one per open chat, hidden while another is shown: each keeps its own draft
const Composer = ({ chat, shown, onSent, onEnded }) => {
  const { showToast } = useToast();
  const [reply, { isLoading }] = useReplyExecutiveChatMutation();
  const [text, setText] = useState("");
  // the same text sent again after a failure keeps its id: never added twice
  const attemptRef = useRef(null);
  const fieldRef = useRef(null);

  useEffect(() => {
    if (shown) fieldRef.current?.focus();
  }, [shown]);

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
      className={`${shown ? "flex" : "hidden"} shrink-0 items-end gap-2 border-t border-app-border! bg-app-surface p-3 max-sm:pb-[max(0.75rem,env(safe-area-inset-bottom))]`}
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

const statusDot = (chat) => (chat.ended ? "bg-gray-400" : chat.visitorAway ? "bg-amber-500" : "bg-emerald-500");

const shortTime = (at) => new Date(at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });

// every chat of this person beside the open one (wide screens; narrow ones have the row of names)
const ChatList = ({ chats, activeId, unread, onSelect }) => (
  <nav aria-label="Your live chats" className="hidden w-72 shrink-0 flex-col border-r border-app-border! lg:flex">
    <h2 className="shrink-0 border-b border-app-border! px-4 py-3 text-sm font-semibold">Your chats ({chats.length})</h2>
    <ul className="min-h-0 flex-1 divide-y divide-app-border overflow-y-auto">
      {chats.map((chat) => {
        const last = chat.messages[chat.messages.length - 1];
        const count = unread(chat);
        return (
          <li key={chat.requestId}>
            <button
              type="button"
              aria-pressed={chat.requestId === activeId}
              onClick={() => onSelect(chat.requestId)}
              className={`flex w-full items-center gap-3 px-4 py-3 text-left transition-colors ${
                chat.requestId === activeId ? "bg-blue-500/10" : "hover:bg-app-surface-secondary"
              }`}
            >
              <span className={`size-2 shrink-0 rounded-full ${statusDot(chat)}`} />
              <span className="min-w-0 flex-1">
                <span className="flex items-baseline gap-2">
                  <span className="min-w-0 flex-1 truncate text-sm font-semibold">{chatName(chat)}</span>
                  {last && <span className="shrink-0 text-[10px] text-app-text-faint">{shortTime(last.at)}</span>}
                </span>
                <span className={`block truncate text-xs ${count > 0 ? "font-semibold text-app-text" : "text-app-text-muted"}`}>
                  {chat.ended
                    ? "Chat ended"
                    : last
                      ? `${last.from === "executive" ? "You: " : ""}${last.text}`
                      : chat.visitor?.phone || "No messages yet"}
                </span>
              </span>
              {count > 0 && (
                <span className="shrink-0 rounded-full bg-emerald-600 px-1.5 text-xs text-white" aria-label={`${count} new messages`}>
                  {count}
                </span>
              )}
            </button>
          </li>
        );
      })}
    </ul>
  </nav>
);

// The live chats this person accepted: a panel that stays open while they use
// the rest of the dashboard. It keeps clear of the AI assistant's corner; on a
// phone it fills the screen. Minimised, it is a small button under the top bar.
// Inline (the Website live chat page) the other chats are listed beside the open one.
//   openRequest: { requestId } of the chat just accepted (shown at once)
const ExecutiveChatPanel = ({ chats, openRequest, putChat, dropChat, refresh, inline = false, visible = true }) => {
  const { confirm } = useConfirm();
  const { showToast } = useToast();
  const [endChat, { isLoading: isEnding }] = useEndExecutiveChatMutation();
  const [activeId, setActiveId] = useState(null);
  const [minimised, setMinimised] = useState(false);
  const outOfSight = minimised || !visible;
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
    if (!active || outOfSight) return;
    setSeen((prev) =>
      prev[active.requestId] === activeSeq ? prev : { ...prev, [active.requestId]: activeSeq },
    );
  }, [active?.requestId, activeSeq, outOfSight]); // eslint-disable-line react-hooks/exhaustive-deps

  // a sound for a visitor message the person is not looking at
  useEffect(() => {
    let ring = false;
    chats.forEach((chat) => {
      const seq = lastVisitorSeq(chat);
      const looking = !outOfSight && !document.hidden && chat.requestId === active?.requestId;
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
        ? "flex h-full min-h-72 min-w-0 flex-1 flex-col"
        : "anim-pop fixed inset-0 z-[9995] flex flex-col overflow-hidden bg-app-surface text-app-text shadow-2xl sm:inset-auto sm:bottom-6 sm:right-24 sm:z-[9994] sm:h-[min(32rem,calc(100dvh-7rem))] sm:w-96 sm:rounded-xl sm:border sm:border-app-border!"}
    >
      <header className="flex shrink-0 items-center gap-2 border-b border-app-border! px-4 py-2.5">
        <span className={`size-2 shrink-0 rounded-full ${statusDot(active)}`} />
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
        <nav aria-label="Live chats" className={`flex shrink-0 gap-1.5 overflow-x-auto border-b border-app-border! px-3 py-2 ${inline ? "lg:hidden" : ""}`}>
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
      {chats.filter((chat) => !chat.ended).map((chat) => (
        <Composer
          key={chat.requestId}
          chat={chat}
          shown={chat.requestId === active.requestId}
          onSent={(message) => putChat({ requestId: chat.requestId, messages: [message] })}
          onEnded={() => refresh(chat.requestId)}
        />
      ))}
    </section>
  );
  if (!inline) return createPortal(panel, document.body);
  return (
    <div className="flex h-full min-h-72 overflow-hidden rounded-xl border border-app-border! bg-app-surface text-app-text">
      <ChatList chats={chats} activeId={active.requestId} unread={unread} onSelect={setActiveId} />
      {panel}
    </div>
  );
};

export default ExecutiveChatPanel;
