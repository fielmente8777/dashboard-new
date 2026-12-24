// What a failed campaign message means, in words a hotel can act on, and what happens next.
// gian (campaignAutoRetry.ts) tries the passing ones again by itself, slowly; the genuine
// ones (no WhatsApp, opted out, blocked) are never sent again, so they get no Resend button.

const FINAL = [
  { codes: ["131026"], test: /not on whatsapp|undeliverable|can.?t receive|unable to deliver/i, reason: "This number may not be on WhatsApp." },
  { codes: ["131050"], test: /stopped marketing|stop receiving marketing|opted out/i, reason: "This person stopped marketing messages from you." },
  { codes: ["130403"], test: /blocked/i, reason: "This person blocked your number." },
  { codes: ["130472"], test: /part of an experiment/i, reason: "Meta is holding marketing messages back from this person as part of its own test." },
  { codes: ["131047"], test: /24.?hour|re-engagement/i, reason: "Outside the 24-hour reply window." },
  { codes: ["bad_phone"], test: /not a valid phone number/i, reason: "Not a valid phone number. Fix it in Contacts (country code + number)." },
];

// Problems with the WhatsApp account or the send itself: Resend works once they are fixed.
const ACCOUNT = [
  {
    codes: ["131042"],
    test: /payment|eligibility/i,
    reason: "Meta could not charge your WhatsApp Business account (payment problem), so it did not deliver.",
    fix: "Fix the payment method in WhatsApp Manager → Payment settings, then Resend.",
    link: "https://business.facebook.com/wa/manage/home/",
    linkLabel: "Open WhatsApp Manager",
  },
  {
    codes: ["131009", "131008", "132012"],
    test: /template value|parameter value/i,
    reason: "Meta refused a value in this message (often the phone number or the name).",
    fix: "Check the number has its country code, then Resend.",
  },
  { codes: ["100"], test: /invalid parameter/i, reason: "Meta refused this message (invalid parameter, usually the phone number)." },
];

// Meta's list of WhatsApp error codes, when Meta sent no link of its own
export const META_ERROR_CODES_URL = "https://developers.facebook.com/docs/whatsapp/cloud-api/support/error-codes/";

/** Meta's own help link for a failed row: the one Meta sent, else its error-code list for a Meta code. */
export const metaHelpLink = (row = {}) => {
  if (row.errorLink) return row.errorLink;
  return /^\d{3,6}$/.test(String(row.errorCode || "")) ? META_ERROR_CODES_URL : null;
};

const PASSING = [
  { codes: ["131049"], test: /healthy ecosystem|per.?user marketing|frequency cap|held it back/i, reason: "Meta held it back: this person got many marketing messages lately." },
  { codes: ["131056"], test: /too many messages to this person|pair rate/i, reason: "Too many messages to this person in a short time." },
  { codes: ["131000", "131016", "1", "2"], test: /something went wrong|service unavailable|could not send/i, reason: "WhatsApp had a temporary problem." },
];

const find = (list, code, text) => list.find((r) => (code && r.codes.includes(code)) || r.test.test(text));

const dateTime = (value) =>
  new Date(value).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });

/**
 * A failed recipient row → { reason, next, final }.
 *  final: a genuine reason, never sent again (no Resend button)
 *  next:  what happens now ("Tries again by itself on 24 Dec, 10:12 am", …)
 */
export const recipientFailure = (row = {}) => {
  const code = row.errorCode ? String(row.errorCode) : "";
  const text = String(row.error || "");
  const final = find(FINAL, code, text);
  if (final) return { reason: final.reason, next: "Not sent again.", final: true };

  const account = find(ACCOUNT, code, text);
  if (account) {
    return { reason: account.reason, next: account.fix || "", final: false, link: account.link, linkLabel: account.linkLabel };
  }

  const passing = find(PASSING, code, text);
  const reason = passing?.reason || text || "WhatsApp could not deliver it.";
  if (row.autoRetryAt) return { reason, next: `Tries again by itself on ${dateTime(row.autoRetryAt)}.`, final: false };
  if (passing && (row.autoRetries || 0) >= 2) return { reason, next: "Tried again twice. Use Resend to try once more.", final: false };
  return { reason, next: "", final: false };
};

// a failed row that sending again can still fix: it gets a tick box and a Resend button
export const canResend = (row = {}) => row.status === "failed" && !recipientFailure(row).final;
