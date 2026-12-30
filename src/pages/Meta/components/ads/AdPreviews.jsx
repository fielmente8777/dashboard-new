import { ImageIcon } from "lucide-react";
import { FaWhatsapp } from "react-icons/fa6";
import Icon from "../../../../components/ui/Icon";

// How the ad can look in the Facebook feed (Meta fits it to each place it shows it in).
export const FeedPreview = ({ page, picture, message, headline }) => (
  <div className="overflow-hidden rounded-xl border border-app-border! bg-app-surface text-left">
    <div className="p-3">
      <p className="truncate text-sm font-semibold text-app-text">{page || "Your page"}</p>
      <p className="text-xs text-app-text-muted">Sponsored</p>
      <p className="mt-2 line-clamp-4 whitespace-pre-line text-sm text-app-text">
        {message.trim() || <span className="text-app-text-faint">Your ad text shows here</span>}
      </p>
    </div>
    {picture ? (
      <img src={picture} alt="" className="max-h-80 w-full object-cover" />
    ) : (
      <div className="flex aspect-square max-h-56 w-full items-center justify-center bg-app-surface-secondary text-app-text-faint">
        <Icon icon={ImageIcon} />
      </div>
    )}
    <div className="flex items-center justify-between gap-3 bg-app-surface-secondary p-3">
      <div className="min-w-0">
        <p className="text-xs text-app-text-muted">WhatsApp</p>
        <p className="truncate text-sm font-semibold text-app-text">{headline.trim() || "Your headline"}</p>
      </div>
      <span className="inline-flex shrink-0 items-center gap-1.5 rounded-md border border-app-border! bg-app-surface px-2.5 py-1.5 text-xs font-medium text-app-text">
        <FaWhatsapp className="text-[#25D366]" /> Send message
      </span>
    </div>
  </div>
);

// The chat the guest lands in: the greeting, and the first message waiting in the box.
export const ChatPreview = ({ name, greeting, firstMessage }) => (
  <div className="overflow-hidden rounded-xl border border-app-border! text-left">
    <p className="flex items-center gap-2 bg-[#075E54] px-3 py-2.5 text-sm font-medium text-white">
      <FaWhatsapp /> <span className="truncate">{name || "Your WhatsApp"}</span>
    </p>
    <div className="bg-[#ECE5DD] p-3 dark:bg-app-surface-secondary">
      <p className="max-w-[85%] whitespace-pre-line rounded-lg rounded-tl-none bg-white px-3 py-2 text-sm text-gray-900 dark:bg-app-surface dark:text-app-text">
        {greeting.trim() || "Your greeting shows here"}
      </p>
    </div>
    <div className="flex items-center gap-2 bg-app-surface p-2.5">
      <p className="min-w-0 flex-1 truncate rounded-full border border-app-border! px-3 py-1.5 text-sm text-app-text">
        {firstMessage.trim() || <span className="text-app-text-faint">The guest&apos;s first message</span>}
      </p>
      <span className="shrink-0 rounded-full bg-[#25D366] px-3 py-1.5 text-xs font-medium text-gray-900">Send</span>
    </div>
  </div>
);
