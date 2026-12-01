import { CHAT_TABS, isWindowClosed } from "../WhatsApp/chatUtils";

// Helpers for Inbox > Chatbot. A chat is what gian's /eazbot-inbox sends:
// { _id, sessionId, visitor: { name, phone, email, checkIn, checkOut, guests },
//   lastMessage: { role, content, createdAt }, messageCount, createdAt, updatedAt }

// the same three tabs as WhatsApp and Instagram
export const BOT_TABS = CHAT_TABS;

export const getLastActivity = (chat) =>
  chat.lastMessage?.createdAt || chat.updatedAt || chat.createdAt;

// "Converted" = the visitor left a phone or email (they became a lead).
// "Active" / "Inactive" = last message within / over 24 hours ago, like the
// other channels (a converted chat is in one of those too).
export const isConverted = (chat) =>
  Boolean(chat.visitor?.phone || chat.visitor?.email);

export const isInTab = (chat, tab) => {
  if (tab === "converted") return isConverted(chat);
  const closed = isWindowClosed(getLastActivity(chat));
  return tab === "inactive" ? closed : !closed;
};

export const byLatestActivity = (a, b) =>
  new Date(getLastActivity(b)) - new Date(getLastActivity(a));

// a name, else the phone / email, else "Visitor 1a2b3c" (from the session id)
export const visitorName = (chat) =>
  chat.visitor?.name ||
  chat.visitor?.phone ||
  chat.visitor?.email ||
  `Visitor ${String(chat.sessionId || chat._id || "").slice(-6)}`;

export const matchesSearch = (chat, search) => {
  const text = search.trim().toLowerCase();
  if (!text) return true;
  const { name, phone, email } = chat.visitor || {};
  return [name, phone, email, chat.sessionId, chat.lastMessage?.content].some(
    (value) => String(value || "").toLowerCase().includes(text),
  );
};

// The bot's saved reply ends with "Options: A | B" when it offered quick
// replies (gian: historyText in eazbotWeb.service.ts). Split them out so they
// show as chips. -> { text, options }
export const splitOptions = (content = "") => {
  const lines = String(content).split("\n");
  const last = lines.at(-1) || "";
  if (!last.startsWith("Options: ")) return { text: content, options: [] };
  return {
    text: lines.slice(0, -1).join("\n"),
    options: last
      .slice("Options: ".length)
      .split(" | ")
      .map((option) => option.trim())
      .filter(Boolean),
  };
};

// the list preview: the message text, or the offered options when it has none
export const previewText = (message) => {
  if (!message) return "No messages yet";
  const { text, options } = splitOptions(message.content);
  return (text || options.join(", ")).replace(/\s+/g, " ").trim();
};
