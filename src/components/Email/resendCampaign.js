// "Resend" a sent campaign: shared by the Sent list, the reading pane and ResendCampaignDialog.

// A campaign can be sent again once it is no longer going out
// (not while it waits, sends or is being stopped).
export const canResend = (campaign) => Boolean(campaign) && !["draft", "scheduled", "sending", "stopping"].includes(campaign.status);

// the hidden preview text the compose window puts at the top of the email (emailUtils.withPreviewText)
const PREHEADER = /<div data-eaz-preheader[^>]*>([\s\S]*?)<\/div>/i;

// The compose window's starting point for a resend: same subject, preview text, From and
// message. A full HTML design opens as a design; a written message opens in the editor.
export const composeFromCampaign = (campaign) => {
  const raw = String(campaign?.html || "");
  const match = raw.match(PREHEADER);
  const previewText = match
    ? match[1]
        .replace(/(&#847;|&zwnj;|&nbsp;)/g, "")
        .replace(/&amp;/g, "&")
        .replace(/&lt;/g, "<")
        .replace(/&gt;/g, ">")
        .replace(/&quot;/g, '"')
        .replace(/&#39;/g, "'")
        .trim()
    : "";
  const html = raw.replace(PREHEADER, "");
  const isDesign = /<(html|body|table)\b/i.test(html);
  return {
    subject: campaign?.subject || "",
    previewText,
    fromEmail: campaign?.fromEmail || "",
    toEmails: [],
    bodyHtml: isDesign ? "" : html,
    template: isDesign ? { name: campaign?.name || "", subject: campaign?.subject || "", html } : null,
  };
};
