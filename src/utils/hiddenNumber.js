// WhatsApp guests who use a username can hide their phone number. gian then keeps a placeholder
// without digits in the chat's `phone` (it still goes back to gian as it is, to answer the guest)
// and this text in the lead's `Contact`. See gian src/utils/whatsappGuest.ts.
// Nothing here may show the placeholder, dial it, or treat it as a number.

export const HIDDEN_NUMBER = "Number hidden on WhatsApp";

export const isPhoneHidden = (phone) => String(phone || "").startsWith("hidden:");

// the number as text for the screen
export const chatNumber = (chat) => (isPhoneHidden(chat?.phone) ? HIDDEN_NUMBER : chat?.phone || "");

// who the chat is with: name, @username, number
export const chatName = (chat) =>
  chat?.name || (chat?.waUsername && `@${chat.waUsername}`) || chatNumber(chat);

export const isLeadNumberHidden = (lead) => String(lead?.Contact || "").trim() === HIDDEN_NUMBER;
