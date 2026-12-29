import {
  AlertCircle,
  Check,
  CheckCheck,
  Clock,
  Download,
  File,
  FileImage,
  FileSpreadsheet,
  FileText,
} from "lucide-react";
import { memo, useState } from "react";
import MessageActions from "../../../../components/chat/MessageActions";
import useMessageActions from "../../../../components/chat/useMessageActions";
import Icon from "../../../../components/ui/Icon";
import { findLocationInText } from "../../../../utils/googleMaps";
import { renderMessageWithLinks } from "../../../../utils/urlParser";
import {
  formatTime,
  getDocumentKind,
  getMediaUrl,
  isOutgoing,
} from "../chatUtils";
import { getSendFailure } from "../sendFailure";
import AudioMessage from "./AudioMessage";
import InteractiveMessage from "./InteractiveMesssage";
import LocationCard from "./LocationCard";
import { TemplateBody, TemplateExtras, TemplateLabel } from "./TemplateMessage";
import VideoMessage from "./VideoMessage";

// longer texts are cut, with a "Read more"
const MAX_TEXT_LENGTH = 600;
const TEXT_TYPES = ["text", "unsupported", "interactive"];
// what "Copy" makes sense for
const COPYABLE_TYPES = ["text", "unsupported", "document", "sticker"];

const DOCUMENT_ICONS = {
  pdf: { icon: FileText, className: "text-red-500" },
  sheet: { icon: FileSpreadsheet, className: "text-emerald-600" },
  word: { icon: FileText, className: "text-blue-500" },
  image: { icon: FileImage, className: "text-purple-500" },
  file: { icon: File, className: "text-app-text-muted" },
};

const STATUS_ICONS = {
  sending: { icon: Clock, label: "Sending" },
  sent: { icon: Check, label: "Sent" },
  delivered: { icon: CheckCheck, label: "Delivered" },
  read: { icon: CheckCheck, label: "Read", className: "text-sky-500" },
  failed: { icon: AlertCircle, label: "Not sent", className: "text-red-600 dark:text-red-300" },
};

// Under a failed message: why it failed, and Resend. Resend is always there,
// also for reasons the team has to fix first (billing, locked account): once
// fixed, they resend from here.
const SendFailure = ({ message, onResend }) => {
  const { text } = getSendFailure(message);

  return (
    <div className="mt-1 rounded bg-white/80 px-2 py-1 text-left text-xs text-red-700 dark:bg-black/35 dark:text-red-200">
      <p>Not sent{text ? `: ${text}` : "."}</p>
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          onResend(message);
        }}
        className="min-h-8 font-semibold underline underline-offset-2"
      >
        Resend
      </button>
    </div>
  );
};

const TextBody = ({ text }) => {
  const [expanded, setExpanded] = useState(false);
  const isLong = text.length > MAX_TEXT_LENGTH;

  return (
    <p className="whitespace-pre-wrap break-words text-sm text-app-text">
      {renderMessageWithLinks(
        isLong && !expanded ? `${text.slice(0, MAX_TEXT_LENGTH)}…` : text,
      )}
      {isLong && (
        <button
          type="button"
          onClick={() => setExpanded(!expanded)}
          className="ml-1 text-sm font-medium text-blue-500 hover:underline"
        >
          {expanded ? "Read less" : "Read more"}
        </button>
      )}
    </p>
  );
};

const DocumentCard = ({ media, url }) => {
  const { icon, className } = DOCUMENT_ICONS[getDocumentKind(media?.mimeType)];

  return (
    <a
      href={url}
      target="_blank"
      rel="noopener noreferrer"
      download
      className="flex w-60 max-w-full items-center gap-3 rounded-lg border border-app-border! bg-app-surface-secondary p-3 transition-colors hover:border-blue-500!"
    >
      <Icon icon={icon} size={28} className={className} />
      <span className="min-w-0 flex-1 truncate text-sm text-app-text">
        {media?.filename || "Document"}
      </span>
      <Icon icon={Download} tone="muted" />
    </a>
  );
};

// "📍 My location\nhttps://maps.google.com/?q=28.6,78.5" -> map card;
// any other text stays text (extra words are shown above the card)
const TextOrLocation = ({ text }) => {
  const location = findLocationInText(text);
  if (!location) return <TextBody text={text} />;

  const isShortLabel =
    location.label.length <= 60 && !location.label.includes("\n");

  return (
    <>
      {!isShortLabel && (
        <div className="mb-1.5">
          <TextBody text={location.label} />
        </div>
      )}
      <LocationCard
        latitude={location.latitude}
        longitude={location.longitude}
        name={isShortLabel ? location.label : ""}
      />
    </>
  );
};

const MessageContent = ({ message, ndid, onImageClick }) => {
  const type = message.messageType;
  const mediaUrl = getMediaUrl(message.media, ndid);

  return (
    <>
      {message.context?.message && (
        <p className="mb-1.5 truncate rounded border-l-4 border-emerald-500! bg-app-surface-secondary px-2 py-1 text-xs text-app-text-muted">
          {message.context.message}
        </p>
      )}

      {type === "template" && message.template?.template?.name && (
        <>
          <TemplateLabel message={message} />
          <TemplateBody
            message={message}
            ndid={ndid}
            onImageClick={onImageClick}
          />
        </>
      )}

      {(type === "image" || type === "sticker") && (
        <img
          src={mediaUrl}
          alt=""
          loading="lazy"
          onClick={() => onImageClick(mediaUrl)}
          className="aspect-square w-56 max-w-full cursor-zoom-in rounded-lg object-cover"
        />
      )}

      {type === "audio" && <AudioMessage src={mediaUrl} />}

      {type === "video" && (
        <VideoMessage src={mediaUrl} caption={message.caption} />
      )}

      {type === "document" && (
        <DocumentCard media={message.media} url={mediaUrl} />
      )}

      {type === "location" && message.location && (
        <LocationCard
          latitude={message.location.latitude}
          longitude={message.location.longitude}
          name={message.location.name}
          address={message.location.address}
        />
      )}

      {(type === "image" || type === "document") && message.caption && (
        <div className="mt-1.5">
          <TextBody text={message.caption} />
        </div>
      )}

      {TEXT_TYPES.includes(type) && message.body && (
        <TextOrLocation text={message.body} />
      )}

      {message.interactive && (
        <InteractiveMessage interactive={message.interactive} />
      )}
    </>
  );
};

// One message. In `selecting` mode a checkbox is shown and the whole row
// toggles it. Actions: onToggleSelect(message), onResend(message),
// onImageClick(url). Keep them stable (useCallback): the bubble is memoised
// so a new message does not redraw the whole chat.
// On a lead's page a guest's message also has onSaveNote(message) (`noteSaved`:
// already kept), and `automatic` marks the message a new lead gets by itself.
const MessageBubble = ({
  message,
  ndid,
  selecting,
  selected,
  onToggleSelect,
  onResend,
  onImageClick,
  onSaveNote,
  noteSaved = false,
  automatic = false,
}) => {
  const mine = isOutgoing(message);
  const isTemplate =
    message.messageType === "template" &&
    Boolean(message.template?.template?.name);
  const status = STATUS_ICONS[message.status];
  const toggleSelect = () => onToggleSelect(message);
  const actions = useMessageActions({ disabled: selecting });

  return (
    <div
      onClick={selecting ? toggleSelect : undefined}
      className={`flex items-center gap-2 rounded-lg px-1 py-0.5 ${
        selected ? "bg-blue-500/10" : ""
      } ${selecting ? "cursor-pointer" : ""}`}
    >
      {selecting && (
        <input
          type="checkbox"
          aria-label="Select message"
          className="size-4 shrink-0 cursor-pointer accent-primary"
          checked={selected}
          onChange={toggleSelect}
          onClick={(e) => e.stopPropagation()}
        />
      )}

      <div
        className={`flex min-w-0 flex-1 ${mine ? "justify-end" : "justify-start"}`}
      >
        {/* the bubble, and under it a template's buttons and cards, as in WhatsApp */}
        <div
          className={`flex min-w-0 max-w-[85%] flex-col sm:max-w-md ${mine ? "items-end" : "items-start"} ${isTemplate ? "w-[85%] sm:w-md" : ""}`}
        >
          <div
            {...actions.bindBubble}
            className={`group relative min-w-24 max-w-full rounded-lg px-2 pb-1 pt-1.5 shadow-[0_1px_0.5px_rgba(11,20,26,0.13)] transition-[filter,transform] [-webkit-touch-callout:none] pointer-coarse:select-none ${
              isTemplate ? "w-full" : ""
            } ${actions.mode === "sheet" ? "scale-[0.98] brightness-95" : ""} ${
              mine
                ? "rounded-tr-none bg-[#d9fdd3] dark:bg-[#005c4b]"
                : "rounded-tl-none bg-white dark:bg-[#202c33]"
            } ${message.status === "failed" ? "ring-1 ring-red-400/60" : ""}`}
          >
            <MessageContent
              message={message}
              ndid={ndid}
              onImageClick={onImageClick}
            />

            <div className={`mt-1 flex items-center justify-end gap-1 text-[11px] text-app-text-muted ${mine ? "dark:text-emerald-100/75" : ""}`}>
              {message.reaction?.emoji && (
                <span className="mr-auto text-sm">
                  {message.reaction.emoji}
                </span>
              )}
              {formatTime(message.createdAt)}
              {mine && status && (
                <span title={status.label} className={status.className}>
                  <Icon icon={status.icon} size="sm" />
                </span>
              )}
            </div>

            {message.status === "failed" && (
              <SendFailure message={message} onResend={onResend} />
            )}

            {!selecting && (
              <MessageActions
                {...actions}
                items={[
                  COPYABLE_TYPES.includes(message.messageType) &&
                    message.body && {
                      label: "Copy",
                      onClick: () =>
                        navigator.clipboard?.writeText(message.body),
                    },
                  { label: "Delete", danger: true, onClick: toggleSelect },
                ]}
              />
            )}
          </div>
          {isTemplate && (
            <TemplateExtras
              message={message}
              ndid={ndid}
              onImageClick={onImageClick}
            />
          )}
          {automatic && (
            <p className="mt-0.5 px-1 text-[11px] text-app-text-muted">Sent automatically</p>
          )}
          {onSaveNote && !mine && !selecting && (message.body || message.transcript) &&
            (noteSaved ? (
              <p className="px-1 py-1 text-xs text-app-text-muted">Saved in notes</p>
            ) : (
              <button
                type="button"
                onClick={() => onSaveNote(message)}
                className="min-h-8 px-1 text-xs font-medium text-blue-600 hover:underline dark:text-blue-300"
              >
                Save as note
              </button>
            ))}
        </div>
      </div>
    </div>
  );
};

export default memo(MessageBubble);
