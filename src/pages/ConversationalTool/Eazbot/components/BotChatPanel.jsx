import { ArrowLeft, Bot, PanelRight } from "lucide-react";
import { Fragment, useEffect, useRef } from "react";
import Icon from "../../../../components/ui/Icon";
import IconButton from "../../../../components/ui/IconButton";
import { ErrorState } from "../../../../components/ui/States";
import ContactAvatar from "../../WhatsApp/components/ContactAvatar";
import { formatDayLabel, formatTime } from "../../WhatsApp/chatUtils";
import { splitOptions, visitorName } from "../botUtils";

const sameDay = (a, b) =>
  new Date(a).toDateString() === new Date(b).toDateString();

// one message: the visitor on the right, the bot on the left with its
// quick-reply chips
const Bubble = ({ message }) => {
  const fromVisitor = message.role === "user";
  const { text, options } = fromVisitor
    ? { text: message.content, options: [] }
    : splitOptions(message.content);

  return (
    <div className={`flex ${fromVisitor ? "justify-end" : "justify-start"}`}>
      <div className="flex max-w-[85%] items-end gap-2 sm:max-w-[70%]">
        {!fromVisitor && (
          <span className="mb-1 flex size-6 shrink-0 items-center justify-center rounded-full bg-blue-600 text-white">
            <Icon icon={Bot} size={13} />
          </span>
        )}
        <div
          className={`rounded-2xl px-3 py-2 text-sm shadow-sm ${
            fromVisitor
              ? "rounded-br-md bg-emerald-600 text-white"
              : "rounded-bl-md border border-app-border! bg-app-surface text-app-text"
          }`}
        >
          {text && <p className="whitespace-pre-wrap break-words">{text}</p>}
          {options.length > 0 && (
            <div className={`flex flex-wrap gap-1.5 ${text ? "mt-2" : ""}`}>
              {options.map((option) => (
                <span
                  key={option}
                  className="rounded-full border border-blue-500/30! bg-blue-500/10 px-2.5 py-0.5 text-xs text-blue-700 dark:text-blue-300"
                >
                  {option}
                </span>
              ))}
            </div>
          )}
          <p
            className={`mt-1 text-right text-[10px] ${fromVisitor ? "text-white/75" : "text-app-text-faint"}`}
          >
            {formatTime(message.createdAt)}
          </p>
        </div>
      </div>
    </div>
  );
};

// The open chatbot chat, read only (the bot replies on the website).
//   query: the RTK Query result for the chat  onBack()  onShowProfile()
const BotChatPanel = ({ chat, query, onBack, onShowProfile }) => {
  const messages = query.data?.messages || [];
  const endRef = useRef(null);

  // open at the newest message, and follow new ones
  useEffect(() => {
    endRef.current?.scrollIntoView({ block: "end" });
  }, [messages.length]);

  return (
    <div className="flex min-h-0 w-full flex-col bg-app-surface">
      <div className="flex shrink-0 items-center gap-3 border-b border-app-border! px-3 py-2.5">
        <IconButton
          icon={ArrowLeft}
          label="Back to chats"
          className="lg:hidden"
          onClick={onBack}
        />
        <ContactAvatar name={chat.visitor?.name} />
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold capitalize text-app-text">
            {visitorName(chat)}
          </p>
          <p className="truncate text-xs text-app-text-muted">
            Website chatbot · {chat.messageCount} messages
          </p>
        </div>
        <IconButton
          icon={PanelRight}
          label="Visitor details"
          className="xl:hidden"
          onClick={onShowProfile}
        />
      </div>

      <div className="chat-backdrop min-h-0 flex-1 overflow-y-auto px-3 py-4 sm:px-6">
        {query.isError ? (
          <ErrorState
            message="Could not load this chat."
            onRetry={query.refetch}
          />
        ) : query.isLoading ? (
          <p className="py-10 text-center text-sm text-app-text-muted">
            Loading messages…
          </p>
        ) : (
          <div className="space-y-2">
            {messages.map((message, index) => (
              <Fragment key={`${message.createdAt}-${index}`}>
                {(index === 0 ||
                  !sameDay(messages[index - 1].createdAt, message.createdAt)) && (
                  <p className="py-2 text-center">
                    <span className="rounded-full bg-app-surface px-3 py-1 text-[11px] font-medium text-app-text-muted shadow-sm">
                      {formatDayLabel(message.createdAt)}
                    </span>
                  </p>
                )}
                <Bubble message={message} />
              </Fragment>
            ))}
            <div ref={endRef} />
          </div>
        )}
      </div>

      <div className="shrink-0 border-t border-app-border! bg-app-surface-secondary px-4 py-2.5 text-center text-xs text-app-text-muted">
        The chatbot answers this visitor on your website. Replies from here
        are not available yet.
      </div>
    </div>
  );
};

export default BotChatPanel;
