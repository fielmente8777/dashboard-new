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

// "+91 98765-43210" and "919876543210" are the same number
export const samePhone = (a, b) => {
  // a guest who hides their number has a placeholder without digits: the same chat or not
  if (isPhoneHidden(a) || isPhoneHidden(b)) return a === b;
  const digits = (value) => String(value || "").replace(/\D/g, "");
  return Boolean(digits(a)) && digits(a).slice(-10) === digits(b).slice(-10);
};
