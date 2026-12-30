import { API_URLS } from "../../../config/env";
import { getTemplateDefaults } from "../../../components/WhatsApp/templateValues";
import { chatNumber } from "../../../utils/hiddenNumber";

export const MAX_FILE_SIZE = 5 * 1024 * 1024; // 5 MB
const DAY = 24 * 60 * 60 * 1000;

export const CHAT_TABS = [
  { value: "active", label: "Active" },
  { value: "inactive", label: "Inactive" },
  { value: "converted", label: "Converted" },
];

// "+91 98765-43210" and "919876543210" are the same number
export const samePhone = (a, b) => {
  const digits = (value) => String(value || "").replace(/\D/g, "");
  return Boolean(digits(a)) && digits(a).slice(-10) === digits(b).slice(-10);
};

// --- conversations ---

// when the conversation last had a message (or was started)
export const getLastActivity = (conversation) =>
  conversation.last_message?.updated_at || conversation.createdAt;

// WhatsApp only allows free-form replies for 24 hours after the last
// message; after that only an approved template can be sent.
// No date (the guest never wrote) = closed.
export const isWindowClosed = (date) => {
  if (!date) return true;
  const time = new Date(date).getTime();
  return Number.isNaN(time) || Date.now() - time >= DAY;
};

// --- the 24-hour reply window ---
// It runs from the GUEST's last message only. Our own messages (replies,
// templates, broadcasts, the AI) never open or extend it, so a chat the
// guest never wrote in has no window and is "inactive".
// Same rule as the server (gian: ReplyWindows.openedAt): `lastInboundAt`, set
// on every incoming message; for older chats, the last message if the guest
// sent it. `openedAt` is what the server's reply-windows list sends.
export const WINDOW_MS = DAY;
// The newest wins: a message that arrives live updates the cached chat
// before the list is reloaded from the server.
// -> ISO time of the guest's last message, or null when the guest never wrote
export const getWindowStart = (conversation) => {
  const times = [
    conversation?.lastInboundAt,
    conversation?.openedAt,
    conversation?.last_message?.sender === "contact"
      ? conversation.last_message.created_at
      : null,
  ]
    .map((value) => (value ? new Date(value).getTime() : NaN))
    .filter((time) => !Number.isNaN(time));
  return times.length ? new Date(Math.max(...times)).toISOString() : null;
};

// ms until the window closes (negative once it has closed), or null when the
// guest never wrote
export const getWindowLeft = (conversation, now = Date.now()) => {
  const start = getWindowStart(conversation);
  return start ? new Date(start).getTime() + WINDOW_MS - now : null;
};

// 3h 12m / 45m / under a minute
export const formatTimeLeft = (ms) => {
  const minutes = Math.floor(Math.abs(ms) / 60000);
  if (minutes < 1) return "under a minute";
  const hours = Math.floor(minutes / 60);
  return hours ? `${hours}h ${minutes % 60}m` : `${minutes}m`;
};

// closing soon = this many hours or less (same as the bell alert in gian)
export const CLOSING_SOON_MS = 2 * 60 * 60 * 1000;
// last call = this many minutes or less: gian also sends a per-chat alert then
// (replyWindows.ts, WA_WINDOW_LAST_CALL_MINUTES)
export const LAST_CALL_MS = 30 * 60 * 1000;

// { tone, label } for a window: "Closes in 3h 12m", "Closed 2h ago"
export const describeWindow = (left) => {
  if (left === null) return { tone: "gray", label: "No guest message yet" };
  if (left <= 0) return { tone: "red", label: `Closed ${formatTimeLeft(left)} ago` };
  return {
    tone: left <= CLOSING_SOON_MS ? "amber" : "green",
    label: `Closes in ${formatTimeLeft(left)}`,
  };
};

// Who the conversation is assigned to. The server saves it as `assigneTo`
// (sic); a change made here is patched in as `assignee`.
export const getConversationAssignee = (conversation) =>
  conversation.assignee || conversation.assigneTo || conversation.assignedTo || "";

export const isConverted = (conversation) =>
  conversation.status?.toLowerCase() === "converted";

// Two different questions:
// - can we write freely?  canReply: only while the GUEST's 24-hour window is
//   open (getWindowStart). Otherwise only a template can be sent.
// - which tab?  "active" when anything happened in the last 24 hours, the
//   guest's message OR ours (a lead notification, a template, a broadcast),
//   so a chat we just messaged is easy to find. Such a chat can still be
//   template-only: the list marks it.
export const canReply = (conversation) =>
  !isWindowClosed(getWindowStart(conversation));

const isRecentlyActive = (conversation) =>
  canReply(conversation) || !isWindowClosed(getLastActivity(conversation));

// the tab a conversation is listed under
export const getConversationTab = (conversation) => {
  if (isConverted(conversation)) return "converted";
  return isRecentlyActive(conversation) ? "active" : "inactive";
};

// A conversation is in "converted" when its stage says so, and in "active" or
// "inactive" by the rule above (a converted one is in one of those too).
export const isInTab = (conversation, tab) => {
  if (tab === "converted") return isConverted(conversation);
  const active = isRecentlyActive(conversation);
  return tab === "inactive" ? !active : active;
};

export const byLatestActivity = (a, b) =>
  new Date(getLastActivity(b)) - new Date(getLastActivity(a));

export const matchesSearch = (conversation, search) => {
  const text = search.trim().toLowerCase();
  if (!text) return true;
  // "+91 96672-09878" finds 919667209878: numbers compare digits only
  const digits = text.replace(/\D/g, "");
  const isNumber = digits.length > 0 && /^[\d\s+()-]+$/.test(text);
  return (
    conversation.name?.toLowerCase().includes(text) ||
    conversation.waUsername?.toLowerCase().includes(text.replace(/^@/, "")) ||
    chatNumber(conversation).toLowerCase().includes(text) ||
    (isNumber && String(conversation.phone || "").replace(/\D/g, "").includes(digits)) ||
    conversation.last_message?.text?.toLowerCase().includes(text)
  );
};

// who is replying: { byAi, byMe, byOther, byPhone }
//   byPhone - the AI is paused because someone replied from the WhatsApp Business
//             app on the phone; nobody in the dashboard holds the chat, so anyone
//             may write (gian saves this as HUMAN with no assignedTo)
export const getHandling = (conversation, userEmail) => {
  const handling = conversation?.handling;
  const byAi = !handling || handling.mode === "AI";
  const human = handling?.mode === "HUMAN";
  const assignee = handling?.assignedTo ? String(handling.assignedTo).toLowerCase() : "";
  const mine = Boolean(assignee) && assignee === String(userEmail || "").toLowerCase();
  return {
    byAi,
    byMe: human && mine,
    byOther: human && Boolean(assignee) && !mine,
    byPhone: human && !assignee,
  };
};

const AVATAR_COLORS = [
  "bg-teal-500",
  "bg-blue-500",
  "bg-emerald-500",
  "bg-purple-500",
  "bg-rose-500",
  "bg-orange-500",
  "bg-pink-500",
  "bg-indigo-500",
];

// the same name always gets the same colour
export const getAvatarColor = (name) =>
  name
    ? AVATAR_COLORS[name.charCodeAt(0) % AVATAR_COLORS.length]
    : "bg-gray-400";

// --- messages ---

export const isOutgoing = (message) => message.sender === "me";

// a message still on its way to the server (not yet confirmed)
export const isPending = (message) => String(message._id).startsWith("temp-");

export const getMessageTypeOfFile = (file) => {
  const [kind] = file.type.split("/");
  return ["image", "video", "audio"].includes(kind) ? kind : "document";
};

// Media is either already a URL, or an id to fetch through our server.
export const getMediaUrl = (media, ndid) => {
  if (media?.url) return media.url;
  if (!media?.id) return "";
  return `${API_URLS.node}/api/v1/whatsapp/media/${media.id}?ndid=${ndid}`;
};

// "pdf" | "sheet" | "word" | "image" | "file", to pick an icon
export const getDocumentKind = (mimeType = "") => {
  const type = mimeType.toLowerCase();
  if (type.includes("pdf")) return "pdf";
  if (/spreadsheet|excel|sheet/.test(type)) return "sheet";
  if (/wordprocessingml|msword/.test(type)) return "word";
  if (type.includes("image")) return "image";
  return "file";
};

// A message as it is shown before the server has confirmed it.
export const buildOutgoingMessage = (conversation, fields) => {
  const now = new Date().toISOString();
  return {
    _id: `temp-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    conversationId: conversation._id,
    from: "me",
    to: conversation.phone,
    sender: "me",
    direction: "outbound",
    status: "sending",
    timestamp: now,
    createdAt: now,
    ...fields,
  };
};

const templatePart = (template, type) =>
  template.components?.find((component) => component.type === type);

const fillVariables = (text = "", values = []) =>
  values.reduce(
    (filled, value, index) => filled.replaceAll(`{{${index + 1}}}`, value),
    text,
  );

// true when the template's header or body has a {{n}} to fill in
export const hasTemplateVariables = (template) =>
  ["HEADER", "BODY"].some((type) =>
    /\{\{\d+\}\}/.test(templatePart(template, type)?.text || ""),
  );

// A template's body with its variables filled in, plus those values (what
// the send API expects). `values` is { body, header }; without it the sample
// values are used.
export const fillTemplate = (template, values = getTemplateDefaults(template)) => ({
  body: fillVariables(templatePart(template, "BODY")?.text, values.body),
  params: values.body,
  headerParams: values.header,
});

// What to send again for a message that failed, or null if it cannot be resent.
export const buildResendPayload = (message) => {
  const phone = message.to;

  switch (message.messageType) {
    case "text":
      return { phone, text: message.body };
    case "image":
    case "video":
    case "document":
    case "audio": {
      const media = message.media || {};
      if (media.id) {
        return {
          phone,
          file: { mediaId: media.id, mimetype: media.mimeType },
        };
      }
      // hosted media (a quick reply's file): send the same link again.
      // A blob: URL is a file picked on this device, which is gone by now.
      if (/^https?:\/\//.test(media.url || "")) {
        return {
          phone,
          file: {
            mediaUrl: media.url,
            mimeType: media.mimeType,
            fileName: media.filename,
          },
        };
      }
      return null;
    }
    case "template": {
      const template = message.template?.template;
      if (!template) return null;
      const find = (type) =>
        template.components?.find(
          (component) => component.type?.toLowerCase() === type,
        );
      return {
        phone,
        templateName: template.name,
        templateLanguage: template.language?.code || template.language,
        templateParams: find("body")?.parameters?.map((p) => p.text) || [],
        templateParamsHeader: find("header")?.parameters?.[0] || null,
      };
    }
    case "interactive":
      return { phone, interactive: message.interactive };
    default:
      return null;
  }
};

// --- dates ---

export const formatTime = (date) =>
  new Date(date).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });

const startOfDay = (date) => new Date(date).setHours(0, 0, 0, 0);

// "Today", "Yesterday" or "12 Oct 2026"
export const formatDayLabel = (date) => {
  const days = Math.round((startOfDay(Date.now()) - startOfDay(date)) / DAY);
  if (days === 0) return "Today";
  if (days === 1) return "Yesterday";
  return new Date(date).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
};

// For the conversation list: the time today, otherwise the day.
export const formatListTime = (date) => {
  if (!date || Number.isNaN(new Date(date).getTime())) return "";
  const label = formatDayLabel(date);
  if (label === "Today") return formatTime(date);
  if (label === "Yesterday") return label;
  return new Date(date).toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "2-digit",
    year: "2-digit",
  });
};

export const isSameDay = (a, b) => startOfDay(a) === startOfDay(b);
