import { ArrowDown, X } from "lucide-react";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import Icon from "../../../../components/ui/Icon";
import IconButton from "../../../../components/ui/IconButton";
import { Skeleton } from "../../../../components/ui/States";
import AdCard from "../../../../components/chat/AdCard";
import { formatDayLabel, isOutgoing, isSameDay } from "../chatUtils";
import MessageBubble from "./MessageBubble";

// how close to the end (px) still counts as "reading the latest messages"
const NEAR_BOTTOM = 120;

const ImageViewer = ({ url, onClose }) => {
  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  return createPortal(
    <div
      onClick={onClose}
      className="anim-fade fixed inset-0 z-[9995] flex items-center justify-center bg-black/80 p-4"
    >
      <img
        src={url}
        alt=""
        onClick={(e) => e.stopPropagation()}
        className="anim-pop max-h-[85vh] max-w-full rounded-lg object-contain shadow-2xl"
      />
      <IconButton
        icon={X}
        label="Close"
        onClick={onClose}
        className="absolute right-4 top-4 bg-white/10 text-white! hover:bg-white/20!"
      />
    </div>,
    document.body,
  );
};

// The messages of the open conversation, oldest first, with a divider per
// day. It follows new messages only while the reader is at the end;
// otherwise a button offers to jump there.
const MessageList = ({
  conversation,
  messages,
  loading,
  ndid,
  selectedKeys,
  onToggleSelect,
  onResend,
  onSaveNote,
  savedNoteIds,
  autoMessageId,
}) => {
  const scrollRef = useRef(null);
  const contentRef = useRef(null);
  const atBottomRef = useRef(true);
  const [showJump, setShowJump] = useState(false);
  const [imageUrl, setImageUrl] = useState("");

  const selecting = selectedKeys.length > 0;
  const lastMessage = messages[messages.length - 1];

  // [{ key, date, messages: [{ message, index }] }], one entry per day
  const days = useMemo(
    () =>
      messages.reduce((groups, message, index) => {
        const current = groups[groups.length - 1];
        if (current && isSameDay(current.date, message.createdAt)) {
          current.messages.push({ message, index });
        } else {
          groups.push({
            key: `${message.createdAt}-${index}`,
            date: message.createdAt,
            messages: [{ message, index }],
          });
        }
        return groups;
      }, []),
    [messages],
  );

  const scrollToEnd = (behavior = "auto") => {
    const element = scrollRef.current;
    element?.scrollTo({ top: element.scrollHeight, behavior });
  };

  // a conversation always opens at its latest message
  useLayoutEffect(() => {
    atBottomRef.current = true;
    setShowJump(false);
    scrollToEnd();
  }, [conversation._id, loading]);

  // stay on the latest message while the box shrinks (the reply bar or the template
  // list opens) or a picture above it loads
  useEffect(() => {
    const observer = new ResizeObserver(() => {
      if (atBottomRef.current) scrollToEnd();
    });
    observer.observe(scrollRef.current);
    observer.observe(contentRef.current);
    return () => observer.disconnect();
  }, []);

  // a new message: follow it if it is ours or the reader is already at the end
  useLayoutEffect(() => {
    if (!lastMessage) return;
    if (atBottomRef.current || isOutgoing(lastMessage)) scrollToEnd("smooth");
    else setShowJump(true);
    // only a new last message matters here, not a change to an existing one
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lastMessage?._id]);

  const handleScroll = () => {
    const element = scrollRef.current;
    const distance =
      element.scrollHeight - element.scrollTop - element.clientHeight;
    atBottomRef.current = distance < NEAR_BOTTOM;
    if (atBottomRef.current) setShowJump(false);
  };

  return (
    <div className="relative min-h-0 flex-1">
      <div
        ref={scrollRef}
        onScroll={handleScroll}
        className="chat-backdrop h-full overflow-y-auto px-3 py-4 sm:px-6"
      >
        <div ref={contentRef}>
        {loading ? (
          <div className="space-y-4">
            <Skeleton className="h-14 w-2/5 rounded-2xl" />
            <Skeleton className="ml-auto h-10 w-1/3 rounded-2xl" />
            <Skeleton className="h-20 w-1/2 rounded-2xl" />
            <Skeleton className="ml-auto h-12 w-2/5 rounded-2xl" />
          </div>
        ) : (
          <>
            {conversation.adAttribution && (
              <AdCard ad={conversation.adAttribution} />
            )}

            {messages.length === 0 && (
              <p className="py-10 text-center text-sm text-app-text-muted">
                No messages yet. Say hello to start the conversation.
              </p>
            )}

            {days.map((day) => (
              <section key={day.key} className="space-y-1">
                {/* sticky inside its own day only */}
                <p className="pointer-events-none sticky top-0 z-[5] py-2 text-center">
                  <span className="rounded-full border border-app-border! bg-app-surface px-3 py-1 text-[11px] font-medium text-app-text shadow-sm dark:border-white/10! dark:bg-[#1f2633]">
                    {formatDayLabel(day.date)}
                  </span>
                </p>
                {day.messages.map(({ message, index }) => {
                  const key = message.messageId || message._id;

                  return (
                    <MessageBubble
                      key={message._id || key || index}
                      message={message}
                      ndid={ndid}
                      selecting={selecting}
                      selected={selectedKeys.includes(key)}
                      onToggleSelect={onToggleSelect}
                      onResend={onResend}
                      onSaveNote={onSaveNote}
                      automatic={Boolean(autoMessageId) && message.messageId === autoMessageId}
                      noteSaved={Boolean(savedNoteIds?.includes(message.messageId))}
                      onImageClick={setImageUrl}
                    />
                  );
                })}
              </section>
            ))}
          </>
        )}
        </div>
      </div>

      {showJump && (
        // the wrapper does the centring, so the button's entrance animation
        // (which uses transform) does not fight with it
        <div className="pointer-events-none absolute inset-x-0 bottom-3 flex justify-center">
          <button
            type="button"
            onClick={() => {
              scrollToEnd("smooth");
              setShowJump(false);
            }}
            className="anim-pop pointer-events-auto flex items-center gap-1.5 rounded-full bg-primary px-3 py-1.5 text-xs font-medium text-white shadow-lg dark:bg-blue-600"
          >
            <Icon icon={ArrowDown} size="sm" /> New messages
          </button>
        </div>
      )}

      {imageUrl && <ImageViewer url={imageUrl} onClose={() => setImageUrl("")} />}
    </div>
  );
};

export default MessageList;
