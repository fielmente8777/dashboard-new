import { ExternalLink, MessagesSquare, NotebookPen } from "lucide-react";
import { useEffect } from "react";
import { Link } from "react-router-dom";
import Badge from "../../../components/ui/Badge";
import Icon from "../../../components/ui/Icon";
import { EmptyState, ErrorState, Skeleton } from "../../../components/ui/States";
import Tabs from "../../../components/ui/Tabs";
import { dashboardPath } from "../../../routes/paths";
import { isViewerSession } from "../../../utils/session";
import IgChatPanel from "../../ConversationalTool/InstagramDM/components/IgChatPanel";
import { DmChannelContext, useDmChannel } from "../../ConversationalTool/InstagramDM/dmChannelContext";
import { INSTAGRAM, MESSENGER } from "../../ConversationalTool/InstagramDM/dmChannels";
import { useDmCache } from "../../ConversationalTool/InstagramDM/hooks/useDmCache";
import { useDmSocket } from "../../ConversationalTool/InstagramDM/hooks/useDmSocket";
import { canReply } from "../../ConversationalTool/InstagramDM/igUtils";
import NotesCard from "../../Enquiry/ViewAndManageLead/NotesCard";
import { dmChatLine, findLeadConversation } from "../leadDmChat";

const CHANNELS = { instagram: INSTAGRAM, messenger: MESSENGER };
const LIST_MAX_AGE = 60; // seconds

// The lead's DM, kept live. `visible`: it is being looked at, so it is read.
const useLeadDm = ({ hid, ndid, lead, visible }) => {
  const channel = useDmChannel();
  const accounts = channel.useAccounts(hid, { skip: !hid });
  const connected = accounts.data?.enabled !== false && accounts.data?.accounts?.length > 0;
  // The inbox's own list, so a chat opened there and here is the same one. It holds
  // every chat of the hotel: going through leads reloads it once a minute at most,
  // and the socket keeps it live in between.
  const list = channel.useConversations(hid, { skip: !hid || !connected, refetchOnMountOrArgChange: LIST_MAX_AGE });
  const conversation = findLeadConversation(list.data, lead);

  useDmSocket({ hid, ndid, openConversation: visible ? conversation : null, quiet: true });

  // opened here is read, as in Live Chat
  const cache = useDmCache(hid);
  const [markRead] = channel.useMarkRead();
  const unreadId = visible && conversation?.unread_count > 0 && !isViewerSession() ? conversation._id : null;
  useEffect(() => {
    if (!unreadId) return;
    cache.patchConversation(unreadId, { unread_count: 0 });
    markRead(unreadId);
  }, [unreadId, cache, markRead]);

  return {
    conversation,
    connected,
    loading: accounts.isLoading || list.isLoading,
    failed: accounts.isError || list.isError,
    reload: accounts.isError ? accounts.refetch : list.refetch,
  };
};

const DmChat = ({ hid, dm }) => {
  const { name, icon } = useDmChannel();
  const { conversation, connected, loading, failed, reload } = dm;

  if (loading) {
    return (
      <div className="space-y-3 p-4 sm:p-5" aria-label="Loading the chat">
        <Skeleton className="h-12 w-2/3 rounded-2xl" />
        <Skeleton className="ml-auto h-10 w-1/2 rounded-2xl" />
        <Skeleton className="h-16 w-3/5 rounded-2xl" />
      </div>
    );
  }
  if (failed) {
    return (
      <div className="p-4 sm:p-5">
        <ErrorState message={`Could not load the ${name} chat.`} onRetry={reload} />
      </div>
    );
  }
  if (!conversation) {
    return (
      <div className="p-4 sm:p-5">
        <EmptyState
          icon={connected ? MessagesSquare : icon}
          title={connected ? "This chat is no longer in your inbox" : `${name} is not connected`}
          description={
            connected
              ? "It may have been deleted. The lead and its notes are still here."
              : `Connect ${name} in Live Chat to read and answer this guest here.`
          }
        />
      </div>
    );
  }
  return (
    <div className="flex h-[min(36rem,75dvh)] min-h-96 flex-col">
      <IgChatPanel key={conversation._id} embedded conversation={conversation} hid={hid} />
    </div>
  );
};

const ActivityCard = ({ lead, setLead, hid, ndid, tab, onTabChange }) => {
  const { name, page } = useDmChannel();
  const dm = useLeadDm({ hid, ndid, lead, visible: tab === "chat" });
  const { conversation } = dm;
  const open = canReply(conversation);

  return (
    <section id="lead-activity" className="scroll-mt-4 overflow-hidden rounded-xl border border-app-border! bg-app-surface">
      <div className="space-y-3 border-b border-app-border! p-4 sm:px-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <span className="flex size-8 items-center justify-center rounded-lg bg-blue-500/10 text-blue-600 dark:text-blue-300">
              <Icon icon={NotebookPen} size="sm" />
            </span>
            <h3 className="text-sm font-semibold text-app-text">Notes & activity</h3>
          </div>
          {conversation && (
            <Badge tone={open ? "green" : "amber"}>{open ? "Chat connected" : "Reply window closed"}</Badge>
          )}
        </div>
        {conversation && <p className="text-xs text-app-text-muted">{dmChatLine(open, name)}</p>}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Tabs
            tabs={[
              { value: "chat", label: `${name} chat`, count: tab === "chat" ? 0 : conversation?.unread_count },
              { value: "notes", label: `Notes (${lead.notes?.length || 0})` },
            ]}
            value={tab}
            onChange={onTabChange}
          />
          {conversation && (
            <Link
              to={dashboardPath(page, { hid, query: { conversationId: conversation._id } })}
              className="flex items-center gap-1 text-xs font-medium text-blue-600 hover:underline dark:text-blue-300"
            >
              Open in Live Chat <Icon icon={ExternalLink} size="xs" />
            </Link>
          )}
        </div>
      </div>

      {tab === "chat" ? <DmChat hid={hid} dm={dm} /> : <NotesCard bare lead={lead} setLead={setLead} />}
    </section>
  );
};

// Notes & activity on an Instagram or Messenger lead: the guest's DMs, the same
// chat as in Live Chat (messages, quick replies, files, who answers), and the
// team's notes. Give it a `key` with the channel and the lead: each channel has
// its own hooks (dmChannels.js).
//   channelId          "instagram" | "messenger" (leadDmChat.js)
//   tab, onTabChange   "chat" | "notes"
const LeadDmActivityCard = ({ channelId, ...props }) => (
  <DmChannelContext.Provider value={CHANNELS[channelId]}>
    <ActivityCard {...props} />
  </DmChannelContext.Provider>
);

export default LeadDmActivityCard;
