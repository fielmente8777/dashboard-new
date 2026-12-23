// What a failed campaign message means, in words a hotel can act on, and what happens next.
// gian (campaignAutoRetry.ts) tries the passing ones again by itself, slowly; the genuine
// ones (no WhatsApp, opted out, blocked) are never sent again, so they get no Resend button.

const FINAL = [
  { codes: ["131026"], test: /not on whatsapp|undeliverable|can.?t receive|unable to deliver/i, reason: "This number may not be on WhatsApp." },
  { codes: ["131050"], test: /stopped marketing|stop receiving marketing|opted out/i, reason: "This person stopped marketing messages from you." },
  { codes: ["130403"], test: /blocked/i, reason: "This person blocked your number." },
  { codes: ["130472"], test: /part of an experiment/i, reason: "Meta is holding marketing messages back from this person as part of its own test." },
  { codes: ["131047"], test: /24.?hour|re-engagement/i, reason: "Outside the 24-hour reply window." },
];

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

  const passing = find(PASSING, code, text);
  const reason = passing?.reason || text || "WhatsApp could not deliver it.";
  if (row.autoRetryAt) return { reason, next: `Tries again by itself on ${dateTime(row.autoRetryAt)}.`, final: false };
  if (passing && (row.autoRetries || 0) >= 2) return { reason, next: "Tried again twice. Use Resend to try once more.", final: false };
  return { reason, next: "", final: false };
};
