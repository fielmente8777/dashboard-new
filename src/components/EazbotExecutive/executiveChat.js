// The live chat with a website visitor, as the dashboard holds it:
// { requestId, visitor, messages: [{ seq, from, text, at, clientId }], ended, endedBy }

// An answer that was slow on the way must not take back newer messages: both
// lists are joined by seq, and an ended chat stays ended.
export const mergeChat = (current, next) => {
  if (!current) return next;
  const bySeq = new Map(current.messages.map((m) => [m.seq, m]));
  (next.messages || []).forEach((m) => bySeq.set(m.seq, m));
  return {
    ...current,
    ...next,
    visitor: next.visitor || current.visitor,
    messages: [...bySeq.values()].sort((a, b) => a.seq - b.seq),
    ended: Boolean(current.ended || next.ended),
    endedBy: next.endedBy || current.endedBy,
  };
};

export const chatName = (chat) => chat.visitor?.name || "Website visitor";

export const lastVisitorSeq = (chat) =>
  chat.messages.reduce((last, m) => (m.from === "visitor" ? m.seq : last), 0);

// visitor messages newer than the last one this person has seen
export const unreadCount = (chat, seenSeq = 0) =>
  chat.messages.filter((m) => m.from === "visitor" && m.seq > seenSeq).length;

export const endedText = (chat) => {
  if (chat.endedBy === "visitor") return "The visitor ended this chat.";
  if (chat.endedBy === "executive") return "You ended this chat.";
  if (chat.endedBy === "idle") return "This chat ended because nobody wrote for 30 minutes.";
  return "This chat has ended.";
};

// --- saved chats (History): { status: "open" | "ended" | "missed", endedBy, ... } ---

export const savedChatStatus = ({ status }) => {
  if (status === "missed") return { label: "Missed", tone: "red" };
  if (status === "open") return { label: "Live now", tone: "green" };
  return { label: "Answered", tone: "gray" };
};

// read by the whole team, so never "You ended this chat"
export const savedEndedText = (chat) => {
  if (chat.status !== "ended") return "";
  return chat.endedBy === "executive" ? "Your team ended this chat." : endedText(chat);
};
