import { useCallback, useMemo, useState } from "react";
import { useToast } from "../../context/ToastContext";
import { useApiAction } from "../../hooks/useApiAction";
import { useTenant } from "../../hooks/useTenant";
import { useCampaignSender } from "../../pages/EmailMarketing/useCampaignSender";
import {
  useGetCallConnectionQuery,
  useGetTeamUsersQuery,
  useMakeCallMutation,
} from "../../redux/api/callsApi";
import { sendEmailCampaignNow } from "../../redux/api/emailMarketingApi";
import CallLeadDialog from "../CallLeadDialog";
import ComposeEmail from "../Email/ComposeEmail";
import { ContactActionsContext, dialable } from "./useContactActions";

/**
 * One place for every "Call" and "Email" button about a guest, so they all
 * work the same way:
 *
 *   const { callGuest, emailGuest } = useContactActions();   (./useContactActions)
 *
 *   callGuest({ phone, name?, source?, leadId?, assignee?, assigneeNumber? })
 *     Exotel connected: the call dialog (a team member's phone rings first;
 *     "Call from this device" is still offered). Not connected: the device's
 *     phone app, as before.
 *
 *   emailGuest({ email, name?, subject? })
 *     The dashboard's own compose window: it goes from the hotel's sender
 *     mailbox through Email marketing (so it shows under Sent, with opens and
 *     clicks), not the laptop's mail app.
 */
export function ContactActionsProvider({ children }) {
  const { showToast } = useToast();
  const run = useApiAction();
  const { hid } = useTenant();

  const [callTarget, setCallTarget] = useState(null);
  const [emailTarget, setEmailTarget] = useState(null);

  const connection = useGetCallConnectionQuery(undefined, { skip: !hid });
  const users = useGetTeamUsersQuery(undefined, { skip: !callTarget });
  const [makeCall, { isLoading: calling }] = useMakeCallMutation();
  const { send, sending, defaultFrom } = useCampaignSender();

  const callGuest = useCallback(
    (target) => {
      const phone = String(target?.phone || "").trim();
      if (!phone) {
        showToast({ message: "This guest has no phone number.", type: "error" });
        return;
      }
      if (connection.data === true) setCallTarget({ ...target, phone });
      else window.location.assign(`tel:${dialable(phone)}`);
    },
    [connection.data, showToast],
  );

  const emailGuest = useCallback(
    (target) => {
      const email = String(target?.email || "").trim();
      if (!email) {
        showToast({ message: "This guest has no email address.", type: "error" });
        return;
      }
      setEmailTarget({ ...target, email, key: `${email}-${Date.now()}` });
    },
    [showToast],
  );

  const handleCall = async (fromNumber, toNumber) => {
    const started = await run(
      makeCall({
        hid,
        fromNumber,
        toNumber,
        guestName: callTarget?.name || undefined,
        guestSource: callTarget?.source || undefined,
        leadId: callTarget?.leadId || undefined,
      }),
      {
        success: "Call started. The team member's phone will ring first.",
        error: "Could not start the call.",
      },
    );
    if (started) setCallTarget(null);
  };

  // One email to one guest goes out straight away (a campaign would wait a
  // few minutes for Undo).
  const handleSend = async ({ toEmails, subject, html, text, from, attachments, restore }) => {
    const label = emailTarget?.name || toEmails[0] || "";
    try {
      const { campaignId, scheduledAt } = await send({
        toEmails,
        subject,
        html,
        text,
        from,
        attachments,
        name: `${subject || "Email"} · ${label}`,
        audienceLabel: label,
        restore,
      });
      if (scheduledAt) await sendEmailCampaignNow({ campaignId });
      showToast({
        message: `Email sent to ${toEmails.length === 1 ? toEmails[0] : `${toEmails.length} people`}.`,
        type: "success",
      });
      setEmailTarget(null);
      return true;
    } catch (error) {
      showToast({
        message: error?.message || "Could not send the email. Please try again.",
        type: "error",
        duration: 8000,
        // the way out when the dashboard can't send (e.g. no mailbox set up yet)
        action: {
          label: "Use mail app",
          onClick: () => window.location.assign(`mailto:${toEmails.join(",")}`),
        },
      });
      return false;
    }
  };

  const value = useMemo(() => ({ callGuest, emailGuest }), [callGuest, emailGuest]);

  return (
    <ContactActionsContext.Provider value={value}>
      {children}

      <CallLeadDialog
        open={Boolean(callTarget)}
        lead={
          callTarget && {
            Name: callTarget.name,
            Contact: callTarget.phone,
            assignee: callTarget.assignee,
            assigneeNumber: callTarget.assigneeNumber,
          }
        }
        users={users.data || []}
        calling={calling}
        onCall={handleCall}
        onClose={() => setCallTarget(null)}
      />

      {emailTarget && (
        <ComposeEmail
          key={emailTarget.key}
          recipients={[emailTarget.email]}
          initialTemplate={emailTarget.subject ? { subject: emailTarget.subject } : null}
          defaultFrom={defaultFrom}
          onSend={handleSend}
          isSubmitting={sending}
          onClose={() => setEmailTarget(null)}
        />
      )}
    </ContactActionsContext.Provider>
  );
}

