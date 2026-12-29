import { ExternalLink, Film, ImageIcon, LayoutTemplate, Phone, Reply } from "lucide-react";
import { useState } from "react";
import Icon from "../../../../components/ui/Icon";
import { getMediaUrl } from "../chatUtils";
import { part, useSentTemplate } from "./templateLookup";
import { formatWhatsAppText } from "./waText";

// A sent template as the guest sees it in WhatsApp: header media, the text with
// WhatsApp's styles, the footer, the buttons under the bubble and, for a
// carousel, the cards to swipe through.
//
// A sent message only keeps the filled-in text and the values it was sent with;
// the footer, the buttons and the cards come from the approved template itself
// (the chat already loads the hotel's templates), found by name and language.

// a sent media value is { id } (Meta upload) or { link }
const sentMediaUrl = (param, ndid) => {
  const media = param?.[param?.type];
  return media ? getMediaUrl(media, ndid) || media.link || "" : "";
};

const BUTTON_ICONS = { URL: ExternalLink, PHONE_NUMBER: Phone, QUICK_REPLY: Reply };

// an image that fails to load (an old Meta link) shows a quiet placeholder
const Media = ({ format, url, className, onImageClick }) => {
  const [broken, setBroken] = useState(false);
  if (url && !broken && format === "VIDEO") {
    return <video controls playsInline src={url} className={`w-full bg-black object-cover ${className}`} />;
  }
  if (url && !broken) {
    return (
      <img
        src={url}
        alt=""
        loading="lazy"
        onError={() => setBroken(true)}
        onClick={() => onImageClick?.(url)}
        className={`w-full cursor-zoom-in object-cover ${className}`}
      />
    );
  }
  return (
    <div className={`flex items-center justify-center bg-black/5 text-app-text-faint dark:bg-white/5 ${className}`}>
      <Icon icon={format === "VIDEO" ? Film : ImageIcon} size="xl" />
    </div>
  );
};

/** The part inside the bubble: header, text, footer. */
export const TemplateBody = ({ message, ndid, onImageClick }) => {
  const definition = useSentTemplate(message);
  const sent = message.template?.template || {};
  const sentHeader = part(sent.components, "HEADER");
  const param = sentHeader?.parameters?.[0];
  const header = part(definition?.components, "HEADER");
  const footer = part(definition?.components, "FOOTER");

  const format = String(param?.type || header?.format || "").toUpperCase();
  const mediaUrl =
    message.media?.url ||
    sentMediaUrl(param, ndid) ||
    header?.example?.header_handle?.[0] ||
    null;
  const headerText = param?.type === "text" ? param.text : header?.format === "TEXT" ? header.text : "";

  return (
    <>
      {(format === "IMAGE" || format === "VIDEO") && (
        <div className="-mx-2 -mt-1.5 mb-1.5 overflow-hidden rounded-lg px-1 pt-1">
          <Media format={format} url={mediaUrl} className="max-h-64 min-h-32 rounded-md" onImageClick={onImageClick} />
        </div>
      )}
      {headerText && <p className="mb-0.5 break-words text-sm font-semibold text-app-text">{headerText}</p>}
      {message.body ? (
        <p className="whitespace-pre-wrap break-words text-[14.2px] leading-[1.35] text-app-text">
          {formatWhatsAppText(message.body)}
        </p>
      ) : (
        <p className="text-xs text-app-text-faint">No text</p>
      )}
      {footer?.text && <p className="mt-1 break-words text-[13px] text-app-text-muted dark:text-emerald-100/75">{footer.text}</p>}
    </>
  );
};

const ButtonRow = ({ button }) => (
  <div className="flex items-center justify-center gap-1.5 truncate px-3 py-2 text-sm font-medium text-[#008069] dark:text-[#53bdeb]">
    <Icon icon={BUTTON_ICONS[String(button.type).toUpperCase()] || Reply} size="sm" />
    <span className="truncate">{button.text || "Button"}</span>
  </div>
);

// One carousel card: media, its text and buttons.
const Card = ({ card, sentCard, ndid, onImageClick }) => {
  const header = part(card.components, "HEADER");
  const body = part(card.components, "BODY");
  const buttons = part(card.components, "BUTTONS")?.buttons || [];
  const param = part(sentCard?.components, "HEADER")?.parameters?.[0];
  const url = sentMediaUrl(param, ndid) || header?.example?.header_handle?.[0] || null;
  return (
    <div className="flex w-56 shrink-0 snap-start flex-col overflow-hidden rounded-lg bg-white shadow-sm dark:bg-[#202c33]">
      <div className="p-1">
        <Media format={String(header?.format || "IMAGE").toUpperCase()} url={url} className="h-32 rounded-md" onImageClick={onImageClick} />
      </div>
      <p className="line-clamp-5 flex-1 whitespace-pre-line break-words px-2.5 pb-2 pt-1 text-[13.5px] leading-snug text-app-text">
        {formatWhatsAppText(body?.text || "")}
      </p>
      {buttons.map((button, i) => (
        <div key={i} className="border-t border-black/5 dark:border-white/10">
          <ButtonRow button={button} />
        </div>
      ))}
    </div>
  );
};

/** Under the bubble: the buttons, then the carousel cards. Null when there are none. */
export const TemplateExtras = ({ message, ndid, onImageClick }) => {
  const definition = useSentTemplate(message);
  if (!definition) return null;
  const buttons = part(definition.components, "BUTTONS")?.buttons || [];
  const cards = part(definition.components, "CAROUSEL")?.cards || [];
  const sentCards = part(message.template?.template?.components, "CAROUSEL")?.cards || [];
  if (!buttons.length && !cards.length) return null;

  return (
    <div className="mt-1 w-full space-y-1">
      {buttons.map((button, i) => (
        <div key={i} className="rounded-lg bg-white shadow-sm dark:bg-[#202c33]">
          <ButtonRow button={button} />
        </div>
      ))}
      {cards.length > 0 && (
        <div className="-mx-1 flex snap-x gap-2 overflow-x-auto px-1 pb-1.5 pt-0.5">
          {cards.map((card, i) => (
            <Card
              key={i}
              card={card}
              sentCard={sentCards.find((c) => Number(c.card_index) === i) || sentCards[i]}
              ndid={ndid}
              onImageClick={onImageClick}
            />
          ))}
        </div>
      )}
    </div>
  );
};

/** The small line naming the template, WhatsApp-quiet. */
export const TemplateLabel = ({ message }) => {
  const definition = useSentTemplate(message);
  const name = message.template?.template?.name;
  const cards = part(definition?.components, "CAROUSEL")?.cards?.length || 0;
  return (
    <p className="mb-1 flex items-center gap-1 text-[11px] text-app-text-muted dark:text-emerald-100/75">
      <Icon icon={LayoutTemplate} size="xs" />
      <span className="truncate">
        Template · {name?.replace(/_/g, " ")}
        {cards ? ` · ${cards} cards` : ""}
      </span>
    </p>
  );
};
