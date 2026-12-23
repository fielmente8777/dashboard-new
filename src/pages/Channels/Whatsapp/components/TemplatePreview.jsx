import { ExternalLink, Film, ImageIcon, Phone, Reply } from "lucide-react";
import { useEffect, useMemo } from "react";
import Icon from "../../../../components/ui/Icon";

const BUTTON_ICONS = { URL: ExternalLink, TRACKED_URL: ExternalLink, PHONE_NUMBER: Phone, QUICK_REPLY: Reply };

const fillVariables = (text = "", values = []) =>
  String(text).replace(/{{(\d+)}}/g, (match, n) => values[n - 1] || match);

// A local file needs an object URL to show; a string is already a URL.
const useImageUrl = (file) => {
  const url = useMemo(
    () => (file instanceof File ? URL.createObjectURL(file) : file || null),
    [file],
  );
  useEffect(() => () => file instanceof File && URL.revokeObjectURL(url), [file, url]);
  return url;
};

// An image or video header, or a grey box until one is picked.
const HeaderMedia = ({ format, source, className }) => {
  const url = useImageUrl(source);
  if (url && format === "VIDEO") {
    return <video src={url} muted playsInline controls className={`w-full rounded-md bg-black object-cover ${className}`} />;
  }
  if (url) return <img src={url} alt="" className={`w-full rounded-md object-cover ${className}`} />;
  return (
    <div className={`flex items-center justify-center rounded-md bg-gray-200 text-gray-500 dark:bg-gray-700 dark:text-gray-400 ${className}`}>
      <Icon icon={format === "VIDEO" ? Film : ImageIcon} size="2xl" />
    </div>
  );
};

const ButtonRow = ({ button, className = "" }) => (
  <div
    className={`flex items-center justify-center gap-1.5 truncate py-2 text-sm font-medium text-[#00a5f4] dark:text-[#53bdeb] ${className}`}
  >
    <Icon icon={BUTTON_ICONS[button.type] || Reply} size="sm" />
    {button.text || "Button"}
  </div>
);

// One card of a carousel: media, short text and its buttons.
const CarouselCard = ({ card }) => {
  const part = (type) => (card.components || []).find((c) => String(c.type).toUpperCase() === type);
  const header = part("HEADER");
  const body = part("BODY");
  const buttons = part("BUTTONS")?.buttons || [];
  return (
    <div className="w-52 shrink-0 snap-start overflow-hidden rounded-lg bg-white text-sm text-gray-900 shadow-sm dark:bg-[#202c33] dark:text-gray-100">
      <div className="p-1.5 pb-0">
        <HeaderMedia
          format={header?.format}
          source={header?.file || header?.example?.header_handle?.[0]}
          className="h-28"
        />
      </div>
      <p className="line-clamp-4 min-h-10 whitespace-pre-line break-words px-2 py-1.5">
        {body?.text || <span className="text-gray-400">Card text</span>}
      </p>
      {buttons.map((button, index) => (
        <ButtonRow key={index} button={button} className="border-t border-gray-100 dark:border-white/10" />
      ))}
    </div>
  );
};

// How a template looks in a WhatsApp chat. `components` are Meta's template
// components; sample values replace {{1}}, {{2}}… when given.
export default function TemplatePreview({
  components = [],
  headerVariables = [],
  bodyVariables = [],
}) {
  const find = (type) => components.find((c) => String(c.type).toUpperCase() === type);
  const header = find("HEADER");
  const body = find("BODY");
  const footer = find("FOOTER");
  const buttons = find("BUTTONS")?.buttons || [];
  const cards = find("CAROUSEL")?.cards || [];
  const hasMedia = header?.format === "IMAGE" || header?.format === "VIDEO";

  return (
    <div className="w-full max-w-sm rounded-xl bg-[#efeae2] p-3 dark:bg-[#0b141a]">
      <div className="rounded-lg rounded-tl-none bg-white p-2 text-sm text-gray-900 shadow-sm dark:bg-[#202c33] dark:text-gray-100">
        {hasMedia && (
          <HeaderMedia
            format={header.format}
            source={header.file || header.example?.header_handle?.[0]}
            className="mb-2 max-h-48 min-h-32"
          />
        )}
        {header?.format === "TEXT" && header.text && (
          <p className="mb-1 break-words font-semibold">
            {fillVariables(header.text, headerVariables)}
          </p>
        )}
        <p className="whitespace-pre-line break-words">
          {body?.text ? fillVariables(body.text, bodyVariables) : (
            <span className="text-gray-400">Your message appears here.</span>
          )}
        </p>
        {footer?.text && (
          <p className="mt-1 break-words text-xs text-gray-500 dark:text-gray-400">{footer.text}</p>
        )}
        <p className="mt-1 text-right text-[10px] text-gray-400">12:00</p>
      </div>

      {buttons.length > 0 && (
        <div className="mt-1 space-y-1">
          {buttons.map((button, index) => (
            <ButtonRow
              key={index}
              button={button}
              className="rounded-lg bg-white shadow-sm dark:bg-[#202c33]"
            />
          ))}
        </div>
      )}

      {cards.length > 0 && (
        <>
          <div className="-mx-1 mt-2 flex snap-x gap-2 overflow-x-auto px-1 pb-2">
            {cards.map((card, index) => (
              <CarouselCard key={index} card={card} />
            ))}
          </div>
          <p className="text-center text-[10px] text-gray-500 dark:text-gray-400">
            {cards.length} cards · swipe to see them all
          </p>
        </>
      )}
    </div>
  );
}
