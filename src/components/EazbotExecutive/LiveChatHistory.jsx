import { History, MessageCircle } from "lucide-react";
import { useState } from "react";
import { useTenant } from "../../hooks/useTenant";
import { getApiErrorMessage } from "../../redux/api/baseApi";
import {
  useGetLiveChatHistoryChatQuery,
  useGetLiveChatHistoryInfiniteQuery,
} from "../../redux/api/eazbotExecutiveApi";
import Badge from "../ui/Badge";
import Button from "../ui/Button";
import Drawer from "../ui/Drawer";
import Icon from "../ui/Icon";
import Segmented from "../ui/Segmented";
import { EmptyState, ErrorState, LoadingState } from "../ui/States";
import { Messages, VisitorFacts } from "./chatParts";
import { chatName, savedChatStatus, savedEndedText } from "./executiveChat";

const FILTERS = [
  { value: "", label: "All" },
  { value: "accepted", label: "Answered" },
  { value: "missed", label: "Missed" },
];

const dateTime = (at) =>
  new Date(at).toLocaleString("en-GB", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });

const SavedChat = ({ requestId }) => {
  const { data: chat, error, isFetching, refetch } = useGetLiveChatHistoryChatQuery(requestId);
  if (error) return <ErrorState message={getApiErrorMessage(error, "Could not load this chat.")} onRetry={refetch} />;
  if (isFetching || !chat) return <LoadingState label="Loading chat..." />;
  return (
    <div className="flex flex-col overflow-hidden rounded-xl border border-app-border!">
      <VisitorFacts visitor={chat.visitor} />
      <Messages
        chat={chat}
        intro={chat.status === "missed" ? "Nobody accepted this request." : `Answered by ${chat.acceptedBy || "your team"}`}
        outro={savedEndedText(chat)}
      />
    </div>
  );
};

// Every saved website chat and missed request of the hotel that is open, newest first.
const LiveChatHistory = () => {
  const { hid } = useTenant();
  const [status, setStatus] = useState("");
  const [opened, setOpened] = useState(null);
  const { data, error, isFetching, isFetchingNextPage, hasNextPage, fetchNextPage, refetch } =
    useGetLiveChatHistoryInfiniteQuery({ hid, status }, { skip: !hid });
  const chats = data?.pages.flatMap((page) => page?.items ?? []) ?? [];

  return (
    <section className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Segmented label="Show" options={FILTERS} value={status} onChange={setStatus} />
        <p className="text-xs text-app-text-muted">Chats are kept for 180 days.</p>
      </div>

      {error && <ErrorState message={getApiErrorMessage(error, "Could not load the chat history.")} onRetry={refetch} />}
      {!error && !data && <LoadingState label="Loading chats..." />}
      {!error && data && chats.length === 0 && !isFetching && (
        <EmptyState
          icon={History}
          title={status === "missed" ? "No missed requests" : "No saved chats yet"}
          description="Chats with website visitors appear here, with the requests nobody accepted."
        />
      )}

      {chats.length > 0 && (
        <ul className="divide-y divide-app-border overflow-hidden rounded-xl border border-app-border! bg-app-surface">
          {chats.map((chat) => {
            const { label, tone } = savedChatStatus(chat);
            return (
              <li key={chat.requestId}>
                <button
                  type="button"
                  onClick={() => setOpened(chat)}
                  className="flex w-full items-center gap-3 px-4 py-3 text-left transition-colors hover:bg-app-surface-secondary"
                >
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-semibold text-app-text">{chatName(chat)}</span>
                    <span className="block truncate text-xs text-app-text-muted">
                      {[chat.visitor?.phone, dateTime(chat.createdAt)].filter(Boolean).join(" · ")}
                    </span>
                  </span>
                  {chat.messageCount > 0 && (
                    <span className="flex shrink-0 items-center gap-1 text-xs text-app-text-muted" aria-label={`${chat.messageCount} messages`}>
                      <Icon icon={MessageCircle} size="xs" /> {chat.messageCount}
                    </span>
                  )}
                  <Badge tone={tone}>{label}</Badge>
                </button>
              </li>
            );
          })}
        </ul>
      )}
      {hasNextPage && !error && (
        <Button variant="secondary" className="self-center" loading={isFetchingNextPage} onClick={() => fetchNextPage()}>
          Show more
        </Button>
      )}

      <Drawer
        open={Boolean(opened)}
        title={opened ? chatName(opened) : ""}
        description={opened ? dateTime(opened.createdAt) : ""}
        onClose={() => setOpened(null)}
      >
        {opened && <SavedChat requestId={opened.requestId} />}
      </Drawer>
    </section>
  );
};

export default LiveChatHistory;
