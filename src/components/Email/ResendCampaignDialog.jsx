import { EyeOff, Users } from "lucide-react";
import { useEffect, useState } from "react";
import { formatNumber } from "../../pages/EmailMarketing/emailUtils.js";
import { useToast } from "../../context/ToastContext";
import { createCampaignAudienceBatch, getEmailCampaign } from "../../redux/api/emailMarketingApi";
import Button from "../ui/Button";
import Dialog from "../ui/Dialog";
import { composeFromCampaign } from "./resendCampaign";

const OPTIONS = [
  {
    value: "everyone",
    icon: Users,
    title: "Everyone it was sent to",
    hint: (c) => `${formatNumber(c?.recipientCount || 0)} people`,
  },
  {
    value: "not_opened",
    icon: EyeOff,
    title: "Only people who didn't open it",
    hint: (c) => {
      const sent = c?.stats?.sent || 0;
      return sent ? `About ${formatNumber(Math.max(0, sent - (c?.stats?.opened || 0)))} people` : "Those it reached who never opened it";
    },
  },
];

// "Resend": who gets the email again, then the compose window opens with the same email
// (subject, message, attachments) to change or send as it is. It goes out as a new
// campaign, so its opens and clicks are counted on their own.
//
//   campaign       the campaign (a row of the Sent list or the open one); null = closed
//   onResend({ batchId, count, label, draft, keptAttachments, resendOf })
export default function ResendCampaignDialog({ campaign, onClose, onResend }) {
  const { showToast } = useToast();
  const [group, setGroup] = useState("everyone");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (campaign) setGroup("everyone");
  }, [campaign]);

  const go = async () => {
    if (busy) return;
    setBusy(true);
    try {
      // the list leaves out the message itself: read the whole campaign
      const [full, batch] = await Promise.all([
        getEmailCampaign({ campaignId: campaign._id }),
        createCampaignAudienceBatch({ campaignId: campaign._id, group }),
      ]);
      const doc = full?.doc;
      const people = batch?.doc;
      if (!doc?.html) throw new Error("Could not open that email. Please try again.");
      if (!people?.recipientBatchId) throw new Error("Could not prepare the recipients. Please try again.");
      onResend({
        batchId: people.recipientBatchId,
        count: people.count,
        label: people.label,
        draft: composeFromCampaign(doc),
        keptAttachments: (doc.attachments || []).filter((a) => a?.key),
        resendOf: doc._id,
      });
    } catch (error) {
      showToast({ message: error?.message || "Could not prepare the resend. Please try again.", type: "error" });
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog
      open={Boolean(campaign)}
      onClose={busy ? () => {} : onClose}
      title="Resend this email"
      description={campaign ? `“${campaign.subject || campaign.name || "(no subject)"}”` : ""}
      footer={
        <>
          <Button variant="ghost" onClick={onClose} disabled={busy}>
            Cancel
          </Button>
          <Button onClick={go} loading={busy}>
            Continue
          </Button>
        </>
      }
    >
      <div className="space-y-2" role="radiogroup" aria-label="Who gets it again">
        {OPTIONS.map((option) => {
          const on = group === option.value;
          const OptionIcon = option.icon;
          return (
            <button
              key={option.value}
              type="button"
              role="radio"
              aria-checked={on}
              onClick={() => setGroup(option.value)}
              className={`flex w-full items-center gap-3 rounded-xl border px-3 py-2.5 text-left transition ${
                on ? "border-primary! bg-primary/5" : "border-app-border! hover:bg-app-surface-secondary"
              }`}
            >
              <span
                className={`flex size-9 shrink-0 items-center justify-center rounded-lg ${
                  on ? "bg-primary text-white" : "bg-app-surface-secondary text-app-text-muted"
                }`}
              >
                <OptionIcon className="size-4" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-semibold text-app-text">{option.title}</span>
                <span className="block text-xs text-app-text-muted">{option.hint(campaign)}</span>
              </span>
              <span
                className={`size-4 shrink-0 rounded-full border-2 ${on ? "border-primary bg-primary shadow-[inset_0_0_0_2px_white]" : "border-app-border"}`}
                aria-hidden
              />
            </button>
          );
        })}
      </div>
      <p className="mt-3 text-xs text-app-text-muted">
        People who unsubscribed, reported it as spam or whose address bounced are left out. The email opens next, so you can
        change it before it goes out. It is sent as a new email with its own opens and clicks.
      </p>
    </Dialog>
  );
}
