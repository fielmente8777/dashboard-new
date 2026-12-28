import {
  AlertCircle,
  Check,
  CheckCheck,
  Clock,
  ExternalLink,
  FileText,
  RotateCw,
} from "lucide-react";
import { memo } from "react";
import MessageActions from "../../../../components/chat/MessageActions";
import useMessageActions from "../../../../components/chat/useMessageActions";
import Icon from "../../../../components/ui/Icon";
import { useDmChannel } from "../dmChannelContext";
import { formatTime, getMessageTime, isOutgoing } from "../igUtils";

const STATUS = {
  sending: { icon: Clock, label: "Sending", className: "text-app-text-faint" },
  sent: { icon: Check, label: "Sent", className: "text-app-text-muted" },
  delivered: { icon: CheckCheck, label: "Delivered", className: "text-app-text-muted" },
  read: { icon: CheckCheck, label: "Seen", className: "text-sky-500" },
  failed: { icon: AlertCircle, label: "Not sent", className: "text-red-500" },
};

const LINK_LABELS = {
  share: "Shared a post",
  ig_reel: "Shared a reel",
  reel: "Shared a reel",
  story_mention: "Mentioned you in their story",
  ig_post: "Shared a post",
};

const Attachment = ({ attachment, fileName, onImageClick }) => {
  const { theme } = useDmChannel();
  const { type, url } = attachment;

  if (type === "like_heart") return null; // drawn as the big heart

  if (type === "image" && url) {
    return (
      <img
        src={url}
        alt=""
        onClick={() => onImageClick(url)}
        className="mb-1.5 max-h-72 w-56 max-w-full cursor-zoom-in rounded-lg object-cover"
      />
    );
  }
  if (type === "video" && url) {
    return <video controls src={url} className="mb-1.5 w-60 max-w-full rounded-lg" />;
  }
  if (type === "audio" && url) {
    return <audio controls src={url} className="mb-1.5 w-60 max-w-full" />;
  }

  // posts, reels, story mentions, files: Meta gives a link only
  return (
    <a
      href={url || undefined}
      target="_blank"
      rel="noreferrer"
      className={`mb-1.5 flex w-60 max-w-full items-center gap-3 rounded-lg border border-app-border! bg-app-surface-secondary p-3 text-sm text-app-text transition-colors ${theme.hoverBorder}`}
    >
      <Icon icon={type === "file" ? FileText : ExternalLink} size="lg" className={theme.icon} />
      <span className="min-w-0 flex-1 truncate">
        {type === "file"
          ? fileName || "File"
          : LINK_LABELS[type] || "Attachment"}
      </span>
    </a>
  );
};

// One message. In `selecting` mode a checkbox is shown and the whole row
// toggles it. Keep the handlers stable (useCallback): the bubble is memoised.
const IgMessageBubble = ({
  message,
  selecting,
  selected,
  onToggleSelect,
  onImageClick,
  onResend,
  onReact,
}) => {
  const { hearts, text, theme } = useDmChannel();
  const mine = isOutgoing(message);
  const isHeart =
    message.messageType === "like_heart" ||
    message.attachments?.[0]?.type === "like_heart";
  const status = mine ? STATUS[message.status] : null;
  const deleted = message.status === "deleted";
  const toggleSelect = () => onToggleSelect(message);
  const actions = useMessageActions({ disabled: selecting });
  // the hotel can ❤️ what the guest sent (Instagram, once it knows the message)
  const canReact = hearts && message.sender === "user" && message.mid && !deleted;

  return (
    <div
      onClick={selecting ? toggleSelect : undefined}
      className={`flex items-center gap-2 rounded-lg px-1 py-0.5 ${
        selected ? theme.tint : ""
      } ${selecting ? "cursor-pointer" : ""}`}
    >
      {selecting && (
        <input
          type="checkbox"
          aria-label="Select message"
          className={`size-4 shrink-0 cursor-pointer ${theme.checkbox}`}
          checked={selected}
          onChange={toggleSelect}
          onClick={(e) => e.stopPropagation()}
        />
      )}
      <div className={`flex min-w-0 flex-1 ${mine ? "justify-end" : "justify-start"}`}>
      <div
        {...actions.bindBubble}
        className={`group relative min-w-24 max-w-[85%] rounded-2xl border px-3 pb-1.5 pt-2.5 shadow-sm transition-[filter,transform] [-webkit-touch-callout:none] pointer-coarse:select-none sm:max-w-md ${
          actions.mode === "sheet" ? "scale-[0.98] brightness-95" : ""
        } ${
          mine
            ? `rounded-br-md ${theme.bubble}`
            : "rounded-bl-md border-app-border! bg-app-surface dark:border-white/10! dark:bg-[#1f2633]"
        } ${message.status === "failed" ? "border-red-500/50!" : ""}`}
      >
        {message.reply_to?.story?.url && (
          <a
            href={message.reply_to.story.url}
            target="_blank"
            rel="noreferrer"
            className={`mb-1.5 block truncate rounded border-l-4 bg-app-surface-secondary px-2 py-1 text-xs text-app-text-muted ${theme.quote}`}
          >
            Replied to your story
          </a>
        )}

        {isHeart && !deleted && (
          <p className="px-1 text-4xl leading-none" aria-label="Heart">
            ❤️
          </p>
        )}

        {!deleted &&
          (message.attachments || []).map((attachment, index) => (
            <Attachment
              key={`${attachment.url}-${index}`}
              attachment={attachment}
              fileName={message.fileName}
              onImageClick={onImageClick}
            />
          ))}

        {(message.text || deleted || message.messageType === "unsupported") && (
          <p
            className={`whitespace-pre-wrap break-words text-sm ${deleted ? "italic text-app-text-muted" : "text-app-text"}`}
          >
            {deleted
              ? "This message was deleted"
              : message.text || `This message type isn't supported yet. ${text.openThere}`}
          </p>
        )}

        {/* what the guest can tap instead of typing; the tapped one comes in as their message */}
        {message.buttons?.length > 0 && !deleted && (
          <ul className="mt-2 flex flex-wrap gap-1.5" aria-label="Tap buttons shown to the guest">
            {message.buttons.map((title) => (
              <li
                key={title}
                className={`rounded-full border border-app-border! bg-app-surface px-2.5 py-1 text-xs font-medium ${theme.link}`}
              >
                {title}
              </li>
            ))}
          </ul>
        )}

        <div className="mt-1 flex items-center justify-end gap-1 text-[11px] text-app-text-muted">
          {(message.reaction?.emoji || message.myReaction) && (
            <span
              className="mr-auto text-sm"
              title={message.myReaction ? "You reacted" : "The guest reacted"}
            >
              {message.reaction?.emoji || message.myReaction}
            </span>
          )}
          {message.isAi && (
            <span
              title="Sent by the AI agent"
              className="rounded bg-purple-500/15 px-1 text-[10px] font-semibold text-purple-600 dark:text-purple-300"
            >
              AI
            </span>
          )}
          {formatTime(getMessageTime(message))}
          {status && (
            <span title={status.label} className={status.className}>
              <Icon icon={status.icon} size="sm" />
            </span>
          )}
        </div>

        {message.status === "failed" && (
          <div className="mt-0.5 text-right text-xs text-red-500">
            {message.failure?.message || "Not sent."}{" "}
            <button
              type="button"
              onClick={() => onResend(message)}
              className="inline-flex items-center gap-1 font-medium hover:underline"
            >
              <Icon icon={RotateCw} size="xs" /> Retry
            </button>
          </div>
        )}

        {!selecting && (
          <MessageActions
            {...actions}
            items={[
              message.text && !deleted && { label: "Copy", onClick: () => navigator.clipboard?.writeText(message.text) },
              canReact && {
                label: message.myReaction ? "Remove ❤️" : "❤️ React",
                onClick: () => onReact(message, !message.myReaction),
              },
              { label: "Delete", danger: true, onClick: toggleSelect },
            ]}
          />
        )}
      </div>
      </div>
    </div>
  );
};

export default memo(IgMessageBubble);
