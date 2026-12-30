// Leads that came from a DM (Instagram or Messenger): their chat is the DM
// itself, kept in the Instagram / Messenger inbox. WhatsApp chats: leadChat.js.

const DM_CHANNELS = ["instagram", "messenger"];

// "instagram" | "messenger", or null for every other lead
export const dmChannelIdOf = (lead) => {
  const source = String(lead?.created_from || "").toLowerCase();
  return DM_CHANNELS.includes(source) ? source : null;
};

// the lead's own chat among the inbox's conversations, or null
export const findLeadConversation = (conversations, lead) => {
  if (!lead) return null;
  const list = conversations || [];
  return (
    list.find((item) => lead.conversationId && String(item._id) === String(lead.conversationId)) ||
    list.find((item) => item.leadId && String(item.leadId) === String(lead._id)) ||
    null
  );
};

// one sentence on where the chat stands; `open`: within Meta's 24 hours
export const dmChatLine = (open, name) =>
  open
    ? "You can reply freely until 24 hours after the guest's last message."
    : `The guest's last message is more than 24 hours old. ${name} lets you reply again once they write.`;
