import { Bot } from "lucide-react";
import { useState } from "react";
import Icon from "../../../components/ui/Icon";
import { ErrorState } from "../../../components/ui/States";
import { useTenant } from "../../../hooks/useTenant";
import {
  useGetBotConversationQuery,
  useGetBotConversationsQuery,
} from "../../../redux/api/eazbotInboxApi";
import { ChannelBar } from "../Inbox/ChannelTabs";
import ChatSkeleton from "../WhatsApp/components/ChatSkeleton";
import BotChatPanel from "./components/BotChatPanel";
import BotConversationList from "./components/BotConversationList";
import BotVisitorPanel from "./components/BotVisitorPanel";

const FRAME = "flex h-[calc(100dvh-8vh)] overflow-hidden bg-app-surface";
const NO_CONVERSATIONS = [];

// No websocket for chatbot chats: the list is reloaded every minute and the
// open chat every 30 s, only while this browser tab is in view (AGENTS.md:
// no polling faster than 30 s, stop when the page is hidden).
const LIST_POLL_MS = 60_000;
const CHAT_POLL_MS = 30_000;

// Inbox > Chatbot: the visitors who chatted with the website chatbot, their
// messages, and what they told the bot. Read only.
// Data: gian /api/v1/eazbot-inbox (redux/api/eazbotInboxApi.js).
// On a narrow screen `pane` says which of the three parts shows.
const EazbotChat = () => {
  const { hid } = useTenant();
  const [openId, setOpenId] = useState(null);
  const [tab, setTab] = useState("active");
  const [pane, setPane] = useState("list"); // "list" | "chat" | "profile"

  const list = useGetBotConversationsQuery(hid, {
    skip: !hid,
    pollingInterval: LIST_POLL_MS,
    skipPollingIfUnfocused: true,
    refetchOnMountOrArgChange: true,
  });
  const conversations = list.data?.conversations || NO_CONVERSATIONS;
  const openChat = conversations.find((chat) => chat._id === openId) || null;

  const messages = useGetBotConversationQuery(openId, {
    skip: !openChat,
    pollingInterval: CHAT_POLL_MS,
    skipPollingIfUnfocused: true,
  });

  if (!hid || list.isLoading) return <ChatSkeleton />;

  if (list.isError) {
    return (
      <div className={`${FRAME} flex-col`}>
        <ChannelBar />
        <div className="w-full p-4">
          <ErrorState
            message="Could not load your chatbot conversations."
            onRetry={list.refetch}
          />
        </div>
      </div>
    );
  }

  const showOn = (name) => (pane === name ? "flex" : "hidden");

  return (
    <div className={FRAME}>
      <div
        className={`${showOn("list")} min-h-0 w-full shrink-0 border-app-border! lg:flex lg:w-80 lg:border-r xl:w-96`}
      >
        <BotConversationList
          conversations={conversations}
          hasMore={list.data?.hasMore}
          openId={openId}
          tab={tab}
          onTabChange={setTab}
          onOpen={(chat) => {
            setOpenId(chat._id);
            setPane("chat");
          }}
        />
      </div>

      {openChat ? (
        <>
          <div
            className={`${showOn("chat")} min-h-0 min-w-0 flex-1 ${pane === "profile" ? "xl:flex" : "lg:flex"}`}
          >
            <BotChatPanel
              key={openChat._id}
              chat={openChat}
              query={messages}
              onBack={() => setPane("list")}
              onShowProfile={() => setPane("profile")}
            />
          </div>

          <div
            className={`${showOn("profile")} min-h-0 w-full border-app-border! lg:min-w-0 lg:flex-1 xl:flex xl:w-80 xl:flex-none xl:border-l`}
          >
            <BotVisitorPanel
              key={openChat._id}
              chat={openChat}
              onBack={() => setPane("chat")}
            />
          </div>
        </>
      ) : (
        <div className="chat-backdrop hidden min-w-0 flex-1 items-center justify-center p-6 lg:flex">
          <div className="max-w-sm rounded-2xl border border-app-border! bg-app-surface/95 p-8 text-center shadow-sm backdrop-blur">
            <span className="mx-auto flex size-14 items-center justify-center rounded-2xl bg-blue-500/15 text-blue-600 dark:text-blue-400">
              <Icon icon={Bot} size={28} />
            </span>
            <h2 className="mt-4 text-base font-semibold text-app-text">
              Select a conversation
            </h2>
            <p className="mt-1 text-sm text-app-text-muted">
              Pick a visitor on the left to read their chat with your website
              chatbot.
            </p>
          </div>
        </div>
      )}
    </div>
  );
};

export default EazbotChat;
