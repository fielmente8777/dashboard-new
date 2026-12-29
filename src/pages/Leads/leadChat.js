// A lead's WhatsApp chat, in words. gian sends each lead's `chat`
// ({ state, started, conversationId, open, read, unread, automatic, reason,
// detail }, gian services/leadChat); Instagram and Messenger leads have `chat: null`.

const STATES = {
  none: { tone: "gray", label: "Not started" },
  sending: { tone: "blue", label: "Sending" },
  waiting: { tone: "amber", label: "Sent, waiting for reply" },
  failed: { tone: "red", label: "Not delivered" },
  connected: { tone: "green", label: "Chat connected" },
};

// { tone, label } for a badge, or null when there is nothing to show
export const describeLeadChat = (chat) => {
  if (!chat) return null;
  if (chat.state === "waiting" && chat.read) {
    return { tone: "amber", label: "Read, waiting for reply" };
  }
  if (chat.state === "none" && chat.reason === "no_phone") {
    return { tone: "gray", label: "No phone number" };
  }
  return STATES[chat.state] || null;
};

export const LEAD_CHAT_FILTERS = [
  { value: "", label: "WhatsApp chat: any" },
  { value: "connected", label: "Chat connected" },
  { value: "waiting", label: "Waiting for reply" },
  { value: "none", label: "No chat yet" },
];

const REASONS = {
  off: "The automatic message was off when this lead came in.",
  no_template: "The automatic message is on, but no template is chosen for this lead source.",
  template_not_approved: "WhatsApp has not approved the template yet.",
  not_connected: "WhatsApp is not connected for this property.",
  no_phone: "This lead has no phone number.",
  bad_phone: "The phone number does not look right.",
  already_chatting: "This guest was already chatting with you.",
  already_sent: "This guest already got a message for another enquiry in the last 24 hours.",
  no_credits: "WhatsApp credits had run out. Recharge, then send it again.",
  failed: "WhatsApp could not deliver the message.",
};

// Meta's own words for "no valid payment method on this number"
const BILLING = /payment|billing|eligib/i;
const BILLING_HELP =
  "WhatsApp did not send it: this number has no valid payment method. Add one in Meta's WhatsApp Manager, then send it again.";

// one sentence on where the chat stands
export const leadChatLine = (chat) => {
  if (!chat) return "";
  const why = [REASONS[chat.reason], chat.reason === "bad_phone" || chat.reason === "failed" ? chat.detail : ""]
    .filter(Boolean)
    .join(" ");
  switch (chat.state) {
    case "connected":
      return chat.open
        ? "The guest replied. You can chat freely until 24 hours after their last message."
        : "The guest's last message is more than 24 hours old, so send a template to write again.";
    case "waiting":
      return chat.read
        ? "The guest has read your message. The chat connects when they reply."
        : "Your message is on its way or delivered. The chat connects when the guest replies.";
    case "sending":
      return "The automatic message is going out now.";
    case "failed":
      return BILLING.test(chat.detail || "") ? BILLING_HELP : why || REASONS.failed;
    default:
      return why ? `No message has gone out. ${why}` : "No message has gone out yet.";
  }
};

export const LEAD_CHAT_STEPS = ["Lead received", "Message sent", "Read", "Guest replied"];

// how many of the steps above are done
export const leadChatProgress = (chat) => {
  if (chat?.state === "connected") return 4;
  if (chat?.state === "waiting") return chat.read ? 3 : 2;
  return 1;
};

// The lead's number as WhatsApp needs it: digits with the country code. A bare
// 10-digit Indian mobile gets 91 (WhatsApp would read "81404…" as Japan).
export const toWhatsAppNumber = (raw) => {
  const text = String(raw || "").trim();
  const digits = text.replace(/\D/g, "").replace(/^00/, "");
  if (text.startsWith("+") || text.startsWith("00")) return digits;
  const national = digits.length === 11 && digits.startsWith("0") ? digits.slice(1) : digits;
  return /^[6-9]\d{9}$/.test(national) ? `91${national}` : digits;
};

const TITLES = /^(mr|mrs|ms|miss|dr|shri|smt|sri|prof)\.?$/i;

// "Mr Rohit Menon" -> "Rohit"; an email, a number or "Unknown" -> "there".
// The same rule as the automatic message (gian services/leadChat/welcomeRules.ts).
export const guestFirstName = (raw) => {
  const words = String(raw || "").trim().split(/\s+/).filter((word) => word && !TITLES.test(word));
  const first = words[0] || "";
  if (!first || /[@\d]/.test(first) || /^(unknown|test|guest|customer|user|n\/?a|na|null|undefined|[-—]+)$/i.test(first)) return "there";
  const name = first.replace(/\./g, "").length < 2 && words[1] ? `${first} ${words[1]}` : first;
  return /^[a-z]+$/.test(name) || /^[A-Z]{3,}$/.test(name)
    ? name[0].toUpperCase() + name.slice(1).toLowerCase()
    : name;
};

// A template's values for this lead: {{1}} the guest, {{2}} the hotel, the
// rest as in the template's samples. `defaults` is { body, header }.
export const leadTemplateValues = (defaults, { name, hotelName }) => {
  const fill = (samples) =>
    samples.map((sample, index) =>
      index === 0 ? guestFirstName(name) : index === 1 ? hotelName || sample : sample,
    );
  return { body: fill(defaults.body), header: fill(defaults.header) };
};

// The chat as an older server's data shows it (no `chat` on the lead yet).
export const chatFromConversation = (conversation, isOpen) => {
  if (!conversation) return null;
  const wrote = Boolean(conversation.lastInboundAt) || conversation.last_message?.sender === "contact";
  return {
    state: wrote ? "connected" : "waiting",
    started: true,
    conversationId: conversation._id,
    open: isOpen,
    read: false,
    unread: conversation.unread_count || 0,
    automatic: false,
    reason: null,
    detail: null,
  };
};

// How an automatic message is doing, for the settings page.
//   config    { enabled, templateName }      templates  every template of the account
export const autoReplyState = (config, templates, loaded = true) => {
  if (!config?.enabled) return { tone: "gray", label: "Off" };
  if (!config.templateName) return { tone: "red", label: "Not sending: choose a template" };
  if (!loaded) return { tone: "gray", label: "Checking…" };
  const template = templates.find((item) => item.name === config.templateName);
  if (!template) return { tone: "red", label: "Not sending: template not found" };
  const status = String(template.status || "APPROVED").toUpperCase();
  if (status === "APPROVED") return { tone: "green", label: "On" };
  if (status === "PENDING" || status === "IN_APPEAL") return { tone: "amber", label: "Waiting for WhatsApp's approval" };
  return { tone: "red", label: `Not sending: template ${status.toLowerCase()}` };
};
