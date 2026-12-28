// import { Bot } from "lucide-react"; // for the Chatbot tab (hidden for now)
import { FaFacebookMessenger, FaInstagram, FaWhatsapp } from "react-icons/fa6";
import { NavLink, useLocation } from "react-router-dom";
import Icon from "../../../components/ui/Icon";
import { useMessengerEnabled } from "../../../hooks/useMessengerEnabled";

// The channels of the live chat inbox. Each one is its own page under
// channel/inbox/ (see PAGES.CHAT_*); add a channel here and in the routes.
const INBOX_CHANNELS = [
  {
    value: "whatsapp",
    label: "WhatsApp",
    icon: FaWhatsapp,
    // the brand mark of the active channel
    badge: "bg-emerald-500 text-white",
    ring: "ring-emerald-500/40",
  },
  {
    value: "instagram",
    label: "Instagram",
    icon: FaInstagram,
    badge: "bg-gradient-to-tr from-amber-400 via-pink-500 to-purple-600 text-white",
    ring: "ring-pink-500/40",
  },
  // only for hotels gian has it switched on for (useMessengerEnabled)
  {
    value: "messenger",
    label: "Messenger",
    icon: FaFacebookMessenger,
    badge: "bg-blue-600 text-white",
    ring: "ring-blue-500/40",
  },
  // Chatbot is an upcoming feature: hidden from the inbox until it launches.
  // To bring it back, uncomment this entry and the Bot import above.
  // {
  //   value: "chatbot",
  //   label: "Chatbot",
  //   icon: Bot,
  //   badge: "bg-blue-600 text-white",
  //   ring: "ring-blue-500/40",
  // },
];

// "/dashboard/client/123/channel/inbox/whatsapp" -> ".../channel/inbox"
const inboxBase = (pathname) => {
  const marker = "/channel/inbox";
  const at = pathname.indexOf(marker);
  return at === -1 ? marker : pathname.slice(0, at + marker.length);
};

// The channel switcher at the top of the inbox: one chip per source, side by
// side, above the Active / Inactive / Converted tabs.
const ChannelTabs = () => {
  const { pathname } = useLocation();
  const base = inboxBase(pathname);
  const messengerOn = useMessengerEnabled();
  const channels = INBOX_CHANNELS.filter((channel) => channel.value !== "messenger" || messengerOn);

  return (
    <nav aria-label="Inbox channels" className="grid auto-cols-fr grid-flow-col gap-1.5">
      {channels.map((channel) => (
        <NavLink
          key={channel.value}
          to={`${base}/${channel.value}`}
          className={({ isActive }) =>
            `group flex min-w-0 items-center justify-center gap-1.5 rounded-full border px-2 py-1 text-xs font-medium transition ${
              isActive
                ? `border-transparent! bg-app-surface text-app-text shadow-sm ring-2 ${channel.ring}`
                : "border-app-border! bg-app-surface-secondary text-app-text-muted hover:bg-app-surface hover:text-app-text"
            }`
          }
        >
          {({ isActive }) => (
            <>
              <span
                className={`flex size-5 shrink-0 items-center justify-center rounded-full transition ${
                  isActive
                    ? channel.badge
                    : "bg-app-surface text-app-text-faint group-hover:text-app-text-muted"
                }`}
              >
                <Icon icon={channel.icon} size={12} />
              </span>
              <span className="truncate">{channel.label}</span>
            </>
          )}
        </NavLink>
      ))}
    </nav>
  );
};

// For the pages that have no conversation list (connect, error): the
// switcher alone in a bar, so the other channels stay one click away.
export const ChannelBar = () => (
  <div className="shrink-0 border-b border-app-border! bg-app-surface p-3">
    <div className="mx-auto w-full max-w-md">
      <ChannelTabs />
    </div>
  </div>
);

export default ChannelTabs;
