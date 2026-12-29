import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { activityReporter } from "../../../../utils/activityReporter";
import { useSelector } from "react-redux";
import CallLeadDialog from "../../../../components/CallLeadDialog";
import Button from "../../../../components/ui/Button";
import { ErrorState } from "../../../../components/ui/States";
import { useConfirm } from "../../../../context/ConfirmContext";
import { useApiAction } from "../../../../hooks/useApiAction";
import { isAssignedTo } from "../../../../hooks/useCurrentMember";
import {
  useGetTeamUsersQuery,
  useGetWhatsAppTemplatesQuery,
  useMakeCallMutation,
} from "../../../../redux/api/callsApi";
import {
  useDeleteMessagesMutation,
  useGetFlowSessionQuery,
  useGetMessagesQuery,
  useGetQuickRepliesQuery,
  useGetWhatsAppAccountQuery,
  useGetWhatsAppFlowsQuery,
  useSetConversationHandlingMutation,
  useUpdateFlowSessionMutation,
} from "../../../../redux/api/whatsappApi";
import {
  getConversationAssignee,
  getHandling,
  getWindowStart,
  isWindowClosed,
} from "../chatUtils";
import { useChatCache } from "../hooks/useChatCache";
import { useConversationLead } from "../hooks/useConversationLead";
import { useOpenConversationLead } from "../hooks/useOpenConversationLead";
import { useSendMessage } from "../hooks/useSendMessage";
import AssignPrompt from "./AssignPrompt";
import ChatHeader from "./ChatHeader";
import Composer from "./Composer";
import MessageList from "./MessageList";
import { TemplateLookupContext, useTemplateLookup } from "./templateLookup";
import WindowClosingBar from "./WindowClosingBar";

const NO_MESSAGES = [];

// Shown instead of the message box when someone else is replying.
const HandlingBar = ({ children, action }) => (
  <div className="flex shrink-0 flex-wrap items-center justify-center gap-3 border-t border-app-border! bg-app-surface-secondary px-4 py-3 text-sm text-app-text-muted">
    {children}
    {action}
  </div>
);

// The open conversation: header, messages and the message box.
// Give it `key={conversation._id}` so each conversation starts clean.
//   canCall     - the calling provider is connected
//   knownLeadId - the lead the chat was opened from, if any
//   onBack()  onShowProfile()  onSend()
// On a lead's page (`embedded`) the page itself shows who the guest is and who is
// working them, so the header and the Attempted by question are left out, and a
// guest's message can be kept as a note:
//   onSaveNote(message)   savedNoteIds - the messages already kept
//   autoMessageId         the message this lead got by itself
//   onTakeOver(me)        the signed-in person took the chat over, and is now its
//                         Attempted by
const ChatPanel = ({
  conversation,
  hid,
  ndid,
  canCall,
  knownLeadId,
  onBack,
  onShowProfile,
  onSend,
  embedded = false,
  onSaveNote,
  savedNoteIds,
  autoMessageId,
  onTakeOver,
}) => {
  const { confirm } = useConfirm();
  const run = useApiAction();
  const cache = useChatCache(hid);
  const authUser = useSelector((state) => state.userProfile.authUser);
  const userEmail = authUser?.emailId;

  const [selectedKeys, setSelectedKeys] = useState([]);
  const [isCallOpen, setIsCallOpen] = useState(false);

  const messages = useGetMessagesQuery(conversation._id, {
    refetchOnMountOrArgChange: true,
  });
  const account = useGetWhatsAppAccountQuery(hid);
  const templates = useGetWhatsAppTemplatesQuery(hid);
  const templateLookup = useTemplateLookup(templates.data);
  const flows = useGetWhatsAppFlowsQuery(hid);
  const quickReplies = useGetQuickRepliesQuery(hid);
  const users = useGetTeamUsersQuery();
  const flowSession = useGetFlowSessionQuery(
    { hid, ndid, phone: conversation.phone },
    { refetchOnMountOrArgChange: true },
  );

  const [deleteMessages] = useDeleteMessagesMutation();
  const [setHandling, { isLoading: isChangingHandling }] =
    useSetConversationHandlingMutation();
  const [updateFlowSession, { isLoading: isStoppingFlow }] =
    useUpdateFlowSessionMutation();
  const [makeCall, { isLoading: isCalling }] = useMakeCallMutation();

  const send = useSendMessage(hid, conversation, onSend);
  const saveLead = useConversationLead(hid, conversation);
  const lead = useOpenConversationLead({
    hid,
    conversation,
    knownLeadId,
    saveLead,
  });

  const messageList = messages.data || NO_MESSAGES;
  const windowClosed = isWindowClosed(getWindowStart(conversation));

  // with the AI on, only the person who took the chat over may write
  const aiEnabled = Boolean(account.data?.ai?.enabled);
  const handling = getHandling(conversation, userEmail);

  // `send` changes with every message; the list gets a handler that does not,
  // so its (memoised) bubbles are not all redrawn each time
  const sendRef = useRef(send);
  useEffect(() => {
    sendRef.current = send;
  });
  const handleResend = useCallback(
    (message) => sendRef.current.resend(message),
    [],
  );

  // the fields the call dialog reads; stable so the dialog keeps what is typed
  const callTarget = useMemo(
    () => ({
      Contact: conversation.phone,
      assignee: getConversationAssignee(conversation),
    }),
    [conversation],
  );

  const handleToggleSelect = useCallback((message) => {
    const key = message.messageId || message._id;
    setSelectedKeys((keys) =>
      keys.includes(key) ? keys.filter((item) => item !== key) : [...keys, key],
    );
  }, []);

  const handleDeleteSelected = async () => {
    const count = selectedKeys.length;
    const confirmed = await confirm(
      `Delete ${count} ${count === 1 ? "message" : "messages"}?`,
      { title: "Delete messages" },
    );
    if (!confirmed) return;

    // messages that never reached WhatsApp only exist here
    const sentIds = messageList
      .filter((message) => selectedKeys.includes(message.messageId))
      .map((message) => message.messageId);

    if (sentIds.length > 0) {
      const deleted = await run(deleteMessages(sentIds), {
        error: "Could not delete the messages.",
      });
      if (!deleted) return;
    }

    cache.patchMessages(conversation._id, (list) =>
      list.filter(
        (message) =>
          !selectedKeys.includes(message.messageId || message._id),
      ),
    );
    setSelectedKeys([]);
  };

  // `quiet`: no success toast (Take over shows one for everything it did)
  const changeHandling = async (release, { quiet = false } = {}) => {
    if (release) {
      const confirmed = await confirm(
        "The AI will resume replying to this guest.",
        { title: "Hand back to AI?", confirmText: "Hand back", variant: "primary" },
      );
      if (!confirmed) return false;
    }

    const result = await run(
      setHandling({ conversationId: conversation._id, userEmail, release }),
      {
        success: quiet
          ? undefined
          : release
            ? "Conversation handed back to the AI"
            : "You are now replying to this guest",
        error: release
          ? "Could not hand the conversation back to the AI."
          : "Could not take over. Someone else may already be replying.",
      },
    );
    if (!result) return false;

    cache.patchConversation(conversation._id, {
      handling:
        result.handling ||
        (release
          ? { mode: "AI", assignedTo: null }
          : { mode: "HUMAN", assignedTo: userEmail }),
    });
    return true;
  };

  const stopFlow = async () => {
    const stopped = await run(
      updateFlowSession({
        hid,
        ndid,
        phone: conversation.phone,
        isActive: false,
      }),
      {
        success: "You can reply now",
        error: "Could not take over from the automated flow.",
      },
    );
    if (stopped) flowSession.refetch();
    return Boolean(stopped);
  };

  // One click takes the chat from whatever is replying: the AI and an automated
  // flow (form) can both be on, and each used to need its own Take over.
  const aiReplying = aiEnabled && handling.byAi;
  const flowReplying = flowSession.data === true;
  const takeOver = async () => {
    if (aiReplying && !(await changeHandling(false, { quiet: flowReplying }))) return;
    if (flowReplying) await stopFlow();
    // on a lead's page there is no "Set me" question: taking over answers it
    if (embedded && me && !isAssignedTo(me, getConversationAssignee(conversation), conversation.assigneeEmail)) {
      if (await handleAssign(me)) onTakeOver?.(me);
    }
  };

  // Assigns the chat; gian gives every lead of the guest's number (WhatsApp,
  // Meta, web form ...) the same assignee, so All Leads shows the same person.
  const handleAssign = (user) =>
    saveLead(
      {
        assignee: user.userName,
        assigneeNumber: user.phone || null,
        assigneeEmail: user.emailId || null,
      },
      `Assigned to ${user.userName}`,
    );

  // the team activity log: who opened which chat (once per chat every few minutes)
  useEffect(() => {
    if (!conversation?._id) return;
    activityReporter.opened(
      "chat",
      conversation._id,
      { name: conversation.name, assignee: getConversationAssignee(conversation), status: conversation.status },
      hid,
    );
  }, [conversation, hid]);

  // the signed-in person as a team member, for "Assign to me"
  const me = useMemo(() => {
    if (!userEmail) return null;
    const member = (users.data || []).find(
      (user) => String(user.emailId).toLowerCase() === String(userEmail).toLowerCase(),
    );
    if (member) return member;
    const name = authUser?.userName || authUser?.displayName;
    return name ? { userName: name, emailId: userEmail, phone: authUser?.phone } : null;
  }, [users.data, userEmail, authUser]);

  const handleCallClick = () => {
    // without the calling provider, hand the number to the device instead
    if (canCall) setIsCallOpen(true);
    else window.location.assign(`tel:${conversation.phone}`);
  };

  const handleCall = async (fromNumber, toNumber) => {
    // the chat's name goes with the call, so the Calls page shows who was called
    const started = await run(makeCall({ hid, fromNumber, toNumber, guestName: conversation.name || undefined, guestSource: "whatsapp" }), {
      success: "Call started. The team member's phone will ring first.",
      error: "Could not start the call.",
    });
    if (started) setIsCallOpen(false);
  };

  const renderFooter = () => {
    // who may write is not known until the account has loaded
    if (account.isLoading) return null;

    // a person handles the chat: its Attempted by decides who writes ("Set me"
    // / "Change to me" moves it); no Attempted by = only who took over. The
    // send API does not check handling; the AI stays paused meanwhile.
    const attemptedBy = getConversationAssignee(conversation);
    const attemptedByMe = isAssignedTo(me, attemptedBy, conversation.assigneeEmail);
    const humanHandled = handling.byMe || handling.byOther;
    const lockedOut = attemptedBy ? !attemptedByMe : handling.byOther;
    if (aiEnabled && humanHandled && lockedOut) {
      return (
        <HandlingBar>
          {attemptedBy ? `${attemptedBy} is replying` : "A teammate is replying"} to this conversation.
          {embedded && attemptedBy && " To reply yourself, set Attempted by to you."}
        </HandlingBar>
      );
    }

    if (aiReplying || flowReplying) {
      return (
        <HandlingBar
          action={
            <Button
              size="sm"
              loading={isChangingHandling || isStoppingFlow}
              onClick={takeOver}
            >
              Take over
            </Button>
          }
        >
          {aiReplying && flowReplying
            ? "The AI and an automated form are replying to this guest."
            : aiReplying
              ? conversation.lastInboundAt || conversation.last_message?.sender === "contact"
                ? "The AI is replying to this guest."
                : "The AI answers when this guest writes."
              : "An automated flow is replying to this guest."}
        </HandlingBar>
      );
    }

    return (
      <Composer
        windowClosed={windowClosed}
        templates={templates.data || []}
        templatesLoading={templates.isLoading}
        flows={flows.data || []}
        quickReplies={quickReplies.data || []}
        send={send}
        guestName={conversation.name}
        onHandBack={
          aiEnabled && (handling.byMe || handling.byPhone) ? () => changeHandling(true) : undefined
        }
        handingBack={isChangingHandling}
      />
    );
  };

  return (
    <div className="flex min-h-0 min-w-0 flex-1 flex-col bg-app-surface">
      {(!embedded || selectedKeys.length > 0) && (
      <ChatHeader
        conversation={conversation}
        users={users.data || []}
        selectedCount={selectedKeys.length}
        onBack={onBack}
        onShowProfile={onShowProfile}
        findingLead={lead.finding}
        onOpenLead={lead.openLead}
        onCall={handleCallClick}
        onAssign={handleAssign}
        onDeleteSelected={handleDeleteSelected}
        onClearSelection={() => setSelectedKeys([])}
      />
      )}

      {!embedded && (
        <AssignPrompt key={conversation._id} conversation={conversation} me={me} onAssign={handleAssign} />
      )}

      {messages.isError ? (
        <div className="min-h-0 flex-1 p-4">
          <ErrorState
            message="Could not load the messages."
            onRetry={messages.refetch}
          />
        </div>
      ) : (
        // sent templates show their footer, buttons and cards from the approved template
        <TemplateLookupContext.Provider value={templateLookup}>
          <MessageList
            conversation={conversation}
            messages={messageList}
            loading={messages.isLoading}
            ndid={ndid}
            selectedKeys={selectedKeys}
            onToggleSelect={handleToggleSelect}
            onResend={handleResend}
            onSaveNote={onSaveNote}
            savedNoteIds={savedNoteIds}
            autoMessageId={autoMessageId}
          />
        </TemplateLookupContext.Provider>
      )}

      <WindowClosingBar conversation={conversation} />
      {renderFooter()}

      <CallLeadDialog
        open={isCallOpen}
        lead={callTarget}
        users={users.data || []}
        calling={isCalling}
        onCall={handleCall}
        onClose={() => setIsCallOpen(false)}
      />
    </div>
  );
};

export default ChatPanel;
