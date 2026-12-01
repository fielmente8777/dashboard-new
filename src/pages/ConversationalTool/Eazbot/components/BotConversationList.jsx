import { Bot, MessagesSquare, Search } from "lucide-react";
import { useMemo, useState } from "react";
import Badge from "../../../../components/ui/Badge";
import { Input } from "../../../../components/ui/Field";
import Icon from "../../../../components/ui/Icon";
import { EmptyState } from "../../../../components/ui/States";
import ChannelTabs from "../../Inbox/ChannelTabs";
import ContactAvatar from "../../WhatsApp/components/ContactAvatar";
import { formatListTime } from "../../WhatsApp/chatUtils";
import {
  BOT_TABS,
  byLatestActivity,
  getLastActivity,
  isConverted,
  isInTab,
  matchesSearch,
  previewText,
  visitorName,
} from "../botUtils";

const ConversationRow = ({ chat, open, onOpen }) => {
  const name = visitorName(chat);
  const fromBot = chat.lastMessage?.role === "assistant";

  return (
    <li
      onClick={onOpen}
      className={`relative mx-2 my-0.5 flex cursor-pointer items-center gap-3 rounded-xl px-2.5 py-2.5 transition-colors ${
        open
          ? "bg-blue-500/10 before:absolute before:inset-y-2 before:left-0 before:w-1 before:rounded-full before:bg-blue-500"
          : "hover:bg-app-surface-secondary"
      }`}
    >
      <ContactAvatar name={chat.visitor?.name} />

      <div className="min-w-0 flex-1">
        <div className="flex items-baseline justify-between gap-2">
          <p className="truncate text-sm font-medium capitalize text-app-text">
            {name}
          </p>
          <span className="shrink-0 text-[11px] text-app-text-muted">
            {formatListTime(getLastActivity(chat))}
          </span>
        </div>

        <p className="mt-0.5 flex min-w-0 items-center gap-1 text-xs text-app-text-muted">
          {fromBot && (
            <Icon icon={Bot} size="xs" className="shrink-0 text-blue-500" />
          )}
          <span className="truncate">{previewText(chat.lastMessage)}</span>
        </p>

        <div className="mt-1 flex items-center gap-2">
          <span className="truncate text-[11px] tabular-nums text-app-text-faint">
            {chat.visitor?.phone || chat.visitor?.email || "No contact yet"}
          </span>
          {isConverted(chat) && (
            <Badge tone="green" className="px-1.5! py-0! text-[10px]!">
              Lead
            </Badge>
          )}
          <span className="ml-auto shrink-0 text-[10px] text-app-text-faint">
            {chat.messageCount} msgs
          </span>
        </div>
      </div>
    </li>
  );
};

// The chatbot chats: search, the three tabs, the list. Read only: the bot
// answers the visitors, the team reads along.
//   onOpen(chat)  onTabChange(tab)
const BotConversationList = ({
  conversations,
  hasMore,
  openId,
  tab,
  onTabChange,
  onOpen,
}) => {
  const [search, setSearch] = useState("");

  const counts = useMemo(
    () =>
      Object.fromEntries(
        BOT_TABS.map(({ value }) => [
          value,
          conversations.filter(
            (chat) => isInTab(chat, value) && matchesSearch(chat, search),
          ).length,
        ]),
      ),
    [conversations, search],
  );

  const visible = useMemo(
    () =>
      conversations
        .filter((chat) => isInTab(chat, tab) && matchesSearch(chat, search))
        .sort(byLatestActivity),
    [conversations, tab, search],
  );

  return (
    <div className="flex min-h-0 w-full flex-col bg-app-surface">
      <div className="shrink-0 space-y-3 border-b border-app-border! p-3">
        <div className="min-w-0">
          <h2 className="text-base font-semibold text-app-text">Inbox</h2>
          <p className="text-xs text-app-text-muted">
            {conversations.length.toLocaleString()}
            {hasMore ? "+" : ""} Chatbot conversations
          </p>
        </div>

        <div className="relative">
          <Icon
            icon={Search}
            size="sm"
            tone="faint"
            className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2"
          />
          <Input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search name, number, email or message"
            aria-label="Search conversations"
            className="rounded-full! bg-app-surface-secondary! pl-9!"
          />
        </div>

        <ChannelTabs />

        <div
          role="tablist"
          className="grid grid-cols-3 gap-1 rounded-lg bg-app-surface-secondary p-1"
        >
          {BOT_TABS.map((item) => {
            const active = item.value === tab;
            return (
              <button
                key={item.value}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => onTabChange(item.value)}
                className={`flex items-center justify-center gap-1.5 rounded-md px-2 py-1.5 text-xs font-medium transition ${
                  active
                    ? "bg-app-surface text-app-text shadow-sm"
                    : "text-app-text-muted hover:text-app-text"
                }`}
              >
                {item.label}
                <span
                  className={`rounded-full px-1.5 text-[10px] tabular-nums ${
                    active
                      ? "bg-blue-500/15 text-blue-700 dark:text-blue-300"
                      : "bg-app-surface/60 text-app-text-faint"
                  }`}
                >
                  {counts[item.value]}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {visible.length === 0 ? (
        <div className="p-4">
          <EmptyState
            icon={MessagesSquare}
            title={search ? "No conversations match" : "No conversations here"}
            description={
              search
                ? "Try a different name, number or email."
                : "Chats with your website chatbot will appear here."
            }
          />
        </div>
      ) : (
        <ul className="min-h-0 flex-1 overflow-y-auto py-1">
          {visible.map((chat) => (
            <ConversationRow
              key={chat._id}
              chat={chat}
              open={chat._id === openId}
              onOpen={() => onOpen(chat)}
            />
          ))}
        </ul>
      )}
    </div>
  );
};

export default BotConversationList;
