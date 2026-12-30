// Settings › Instagram & Messenger: the side menu and what each channel's state means.
// Plain functions, no React or icons, so tests can run them (channelSettings.test.js).
// The page adds an icon to each item by its `icon` name.

// the sections every channel has, as `<channel>-<part>` in the address
export const CHANNEL_PARTS = [
  { part: "connection", label: "Account & connection", icon: "connection" },
  { part: "starters", label: "Starter questions", icon: "starters" },
  { part: "ai", label: "AI replies", icon: "ai" },
];

// Messenger only where gian has switched it on for the hotel (hooks/useMessengerEnabled.js)
export const buildMenu = ({ messengerOn }) => [
  { items: [{ id: "overview", label: "Overview", icon: "overview" }] },
  ...[
    { id: "instagram", title: "Instagram" },
    ...(messengerOn ? [{ id: "messenger", title: "Messenger" }] : []),
  ].map((channel) => ({
    title: channel.title,
    items: CHANNEL_PARTS.map(({ part, label, icon }) => ({ id: `${channel.id}-${part}`, label, icon })),
  })),
  { title: "More", items: [{ id: "leads", label: "Leads & knowledge", icon: "leads" }] },
];

// "messenger-starters" -> { channel: "messenger", part: "starters" }; anything else -> { section }
export const readSection = (section, menu) => {
  const ids = menu.flatMap((group) => group.items.map((item) => item.id));
  const id = ids.includes(section) ? section : "overview";
  const [channel, part] = id.split("-");
  return CHANNEL_PARTS.some((p) => p.part === part) ? { id, channel, part } : { id };
};

// One channel's state from its accounts answer (gian: { enabled, accounts }).
//   loading | error | off (not switched on for this hotel) | connected | disconnected
export const channelState = ({ hid, isLoading, isError, data }) => {
  if (!hid || isLoading) return "loading";
  if (isError) return "error";
  if (data?.enabled === false) return "off";
  return data?.accounts?.length ? "connected" : "disconnected";
};

export const STATE_BADGE = {
  loading: { tone: "gray", text: "Checking…" },
  error: { tone: "red", text: "Could not check" },
  off: { tone: "amber", text: "Not switched on" },
  connected: { tone: "green", text: "Connected" },
  disconnected: { tone: "gray", text: "Not connected" },
};

// how one connected account is named: "@hotel" on Instagram, the Page name on Messenger
export const accountLabel = (channel, account) =>
  channel.accountName(account?.igUsername || account?.pageName) || String(account?.igAccountId ?? "");
