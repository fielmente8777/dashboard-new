import { CalendarDays, Mail, Phone, Users } from "lucide-react";
import { useEffect, useRef } from "react";
import Icon from "../ui/Icon";
import { chatName, endedText } from "./executiveChat";
import { readableDate } from "./visitorDates";

// What the open chat (ExecutiveChatPanel) and a saved one (LiveChatHistory) both show.

const time = (at) => new Date(at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });

const Fact = ({ icon, children }) => (
  <span className="inline-flex min-w-0 items-center gap-1">
    <Icon icon={icon} size="xs" className="shrink-0" />
    <span className="truncate">{children}</span>
  </span>
);

export const VisitorFacts = ({ visitor = {} }) => {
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

// intro and outro: the lines above and below the messages (a saved chat has its own)
export const Messages = ({ chat, intro, outro }) => {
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
        {intro ?? `You are chatting live with ${chatName(chat)} on your website.`}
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
      {(outro ?? chat.ended) && (
        <p className="py-1 text-center text-xs text-app-text-muted">{outro ?? endedText(chat)}</p>
      )}
    </div>
  );
};
