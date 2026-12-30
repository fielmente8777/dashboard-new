import { useState } from "react";
import Card from "../../../../components/ui/Card";
import Notice from "../../../../components/ui/Notice";
import Switch from "../../../../components/ui/Switch";
import { useConfirm } from "../../../../context/ConfirmContext";
import { useToast } from "../../../../context/ToastContext";
import { getApiErrorMessage } from "../../../../redux/api/baseApi";
import { useSaveMetaSignalsMutation } from "../../../../redux/api/metaSignalsApi";
import { stepCounts } from "./pixelCode";

const nf = new Intl.NumberFormat("en-IN");

const KINDS = [
  {
    key: "crmOn",
    title: "Leads from Meta forms",
    question: "Send form lead results to Meta?",
    text: "Each stage you set: contacted, qualified, quotation sent, booked.",
    ready: (d) => Boolean(d.pixelId && d.token.set),
    missing: "Add the Pixel ID and access token above first.",
  },
  {
    key: "whatsappOn",
    title: "WhatsApp chats from your ads",
    question: "Send WhatsApp chat results to Meta?",
    text: "Enquiry, qualified, and the booking with its amount.",
    ready: (d) => d.whatsappConnected,
    missing: "Connect WhatsApp to this property first.",
  },
];

// Which of its ad leads the hotel lets Eazotel report to Meta, and what was sent.
const CrmEventsCard = ({ hid, data }) => {
  const { confirm } = useConfirm();
  const { showToast } = useToast();
  const [save] = useSaveMetaSignalsMutation();
  const [busy, setBusy] = useState(null);
  const steps = stepCounts(data.last30Days);
  const notSent = steps.reduce((n, s) => n + s.notSent, 0);

  const toggle = async (kind, on) => {
    if (on) {
      const ok = await confirm(
        "From now on Meta is told when a lead from your ads moves to a new stage or books. Names, phone numbers, emails and messages are never sent.",
        { title: kind.question, confirmText: "Switch on", variant: "primary" },
      );
      if (!ok) return;
    }
    setBusy(kind.key);
    try {
      await save({ hid, [kind.key]: on }).unwrap();
      showToast({ message: on ? "Switched on" : "Switched off", type: "success" });
    } catch (error) {
      showToast({ message: getApiErrorMessage(error, "Could not save. Try again."), type: "error" });
    } finally {
      setBusy(null);
    }
  };

  return (
    <Card title="Tell Meta which leads book" description="So Meta can look for more people like your real guests, not only people who ask">
      {data.problem && (
        <Notice tone="warning" title={data.problem.channel === "whatsapp" ? "WhatsApp chats are not reaching Meta" : "Form leads are not reaching Meta"} className="mb-4">
          Meta answered: {data.problem.message} {data.problem.channel === "whatsapp" ? "Connect WhatsApp again to renew the permission." : "Make a new access token in Events Manager and save it above."}
        </Notice>
      )}

      <ul className="divide-y divide-app-border!">
        {KINDS.map((kind) => {
          const ready = kind.ready(data);
          return (
            <li key={kind.key} className="flex items-center justify-between gap-4 py-3 first:pt-0">
              <div className="min-w-0">
                <p className="text-sm font-medium text-app-text">{kind.title}</p>
                <p className="text-sm text-app-text-muted">{ready || data[kind.key] ? kind.text : kind.missing}</p>
              </div>
              <Switch checked={data[kind.key]} disabled={busy !== null || (!ready && !data[kind.key])} label={kind.title} onChange={(on) => toggle(kind, on)} />
            </li>
          );
        })}
      </ul>

      <p className="mb-2 mt-4 text-xs font-medium text-app-text-muted">Sent to Meta in the last 30 days</p>
      <dl className="grid grid-cols-2 gap-3 sm:grid-cols-5">
        {steps.map((step) => (
          <div key={step.label} className="rounded-lg border border-app-border! px-3 py-2">
            <dt className="text-xs text-app-text-muted">{step.label}</dt>
            <dd className="text-lg font-semibold tabular-nums text-app-text">{nf.format(step.sent)}</dd>
          </div>
        ))}
      </dl>
      {notSent > 0 && <p className="mt-2 text-xs text-app-text-muted">{nf.format(notSent)} more could not be sent.</p>}

      <Notice title="Looking for Eazotel in Ads Manager's CRM list?" className="mt-5">
        You don&apos;t need it. Once your Facebook page is connected here, form leads come straight to your Leads page, and these switches send the results back.
      </Notice>
    </Card>
  );
};

export default CrmEventsCard;
