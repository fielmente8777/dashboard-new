import { RefreshCw, TriangleAlert } from "lucide-react";
import { useState } from "react";
import Button from "../../../../../components/ui/Button";
import Card from "../../../../../components/ui/Card";
import Dialog from "../../../../../components/ui/Dialog";
import { Field, Input } from "../../../../../components/ui/Field";
import { useConfirm } from "../../../../../context/ConfirmContext";
import { useToast } from "../../../../../context/ToastContext";
import { getApiErrorMessage } from "../../../../../redux/api/baseApi";
import {
  useConfirmWhatsAppAutoRechargeMutation,
  useGetWhatsAppAutoRechargeQuery,
  useStartWhatsAppAutoRechargeMutation,
  useStopWhatsAppAutoRechargeMutation,
} from "../../../../../redux/api/whatsappAutoRechargeApi";
import { loadRazorpay } from "../../../../../utils/razorpay";
import { formatRupees } from "./useStaffWallet";
import { autoRechargeProblem } from "./utils";

// Automatic recharge of the WhatsApp credits: the hotel approves once in its UPI app, Eazotel
// recharges when the credits run low (gian: src/services/whatsappAutoRecharge). Shown only while
// the server has it switched on. Always in rupees: the wallet and UPI are.

const DEFAULTS = { amount: 2000, below: 500, monthlyCap: 10000 };
const FIELDS = [
  { key: "amount", label: "Recharge each time (₹)", hint: "UPI pays up to ₹15,000 without asking for your PIN again." },
  { key: "below", label: "When credits fall to (₹)", hint: "The bank needs 1 to 1½ days, so leave enough for two days of messages." },
  { key: "monthlyCap", label: "At most in a month (₹)", hint: "Never more than this in one calendar month." },
];

const SetupDialog = ({ hid, current, onClose, onDone }) => {
  const [values, setValues] = useState(() =>
    current.amount ? { amount: current.amount, below: current.below, monthlyCap: current.monthlyCap } : DEFAULTS,
  );
  const [busy, setBusy] = useState(false);
  const [start] = useStartWhatsAppAutoRechargeMutation();
  const [confirmApproval] = useConfirmWhatsAppAutoRechargeMutation();
  const { showToast } = useToast();
  const problems = Object.fromEntries(FIELDS.map(({ key }) => [key, autoRechargeProblem(key, values, current.limits)]));
  const valid = FIELDS.every(({ key }) => !problems[key]);

  const approved = async (answer) => {
    try {
      const result = await confirmApproval({
        hid,
        razorpay_order_id: answer.razorpay_order_id,
        razorpay_payment_id: answer.razorpay_payment_id,
        razorpay_signature: answer.razorpay_signature,
      }).unwrap();
      showToast(
        result?.status === "active"
          ? { type: "success", message: "Automatic recharge is on" }
          : { type: "info", message: "Approved. Your bank is confirming it, this can take a few minutes." },
      );
    } catch (error) {
      showToast({ type: "error", message: getApiErrorMessage(error, "Could not confirm the approval. If ₹1 was taken, it turns on by itself in a few minutes.") });
    }
    onDone();
  };

  const submit = async (event) => {
    event.preventDefault();
    if (!valid || busy) return;
    setBusy(true);
    try {
      if (!(await loadRazorpay())) throw new Error("Could not load the payment window. Check your connection.");
      const order = await start({ hid, ...Object.fromEntries(FIELDS.map(({ key }) => [key, Number(values[key])])) }).unwrap();
      const checkout = new window.Razorpay({
        key: order.keyId,
        order_id: order.orderId,
        customer_id: order.customerId,
        recurring: "1",
        amount: order.amount,
        currency: order.currency,
        name: "Eazotel WhatsApp",
        description: `Automatic recharge, up to ${formatRupees(Number(values.amount))} at a time`,
        theme: { color: "#00c853" },
        handler: approved,
        modal: { ondismiss: () => setBusy(false) },
      });
      checkout.on("payment.failed", (response) =>
        showToast({ type: "error", message: response?.error?.description || "The approval did not go through" }),
      );
      checkout.open();
    } catch (error) {
      showToast({ type: "error", message: error?.status ? getApiErrorMessage(error, "Could not start the approval.") : error?.message || "Could not start the approval." });
      setBusy(false);
    }
  };

  return (
    <Dialog
      open
      sheetOnPhone
      title="Automatic recharge"
      description="Your credits are recharged by UPI before they run out, so messages keep going."
      onClose={() => !busy && onClose()}
    >
      <form onSubmit={submit} className="space-y-4">
        {FIELDS.map(({ key, label, hint }) => (
          <Field key={key} label={label} hint={hint} error={problems[key]}>
            <Input
              type="number"
              inputMode="numeric"
              value={values[key]}
              onChange={(e) => setValues((v) => ({ ...v, [key]: e.target.value }))}
              disabled={busy}
            />
          </Field>
        ))}
        <p className="rounded-lg bg-app-surface-secondary p-3 text-xs text-app-text-muted">
          You approve once in your UPI app. ₹1 is taken now and added to your credits. Your UPI app tells you a day
          before each payment, and you can turn this off at any time, here or in the app.
        </p>
        <Button type="submit" size="lg" className="w-full" disabled={!valid} loading={busy}>
          Approve in UPI app
        </Button>
      </form>
    </Dialog>
  );
};

const AutoRecharge = ({ hid, onChanged }) => {
  const { currentData: data } = useGetWhatsAppAutoRechargeQuery(hid, { skip: !hid });
  const [open, setOpen] = useState(false);
  const [stop, { isLoading: stopping }] = useStopWhatsAppAutoRechargeMutation();
  const { confirm } = useConfirm();
  const { showToast } = useToast();

  // not switched on at the server, or it could not be read: the page works as before
  if (!data?.available) return null;

  const active = data.status === "active";
  const paused = data.status === "paused";

  const turnOff = async () => {
    const sure = await confirm("Your credits will no longer be recharged by themselves. A payment already on its way is still added.", {
      title: "Turn off automatic recharge",
      confirmText: "Turn off",
    });
    if (!sure) return;
    try {
      const result = await stop({ hid }).unwrap();
      showToast(
        result?.removed === false
          ? { type: "warning", message: "Turned off. Please also cancel the approval in your UPI app." }
          : { type: "success", message: "Automatic recharge is off" },
      );
    } catch (error) {
      showToast({ type: "error", message: getApiErrorMessage(error, "Could not turn it off. Try again.") });
    }
  };

  return (
    <Card>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <h3 className="flex flex-wrap items-center gap-2 text-sm font-semibold text-app-text">
            <RefreshCw className="size-4 shrink-0 text-green-600 dark:text-green-400" />
            Automatic recharge
            {active && (
              <span className="rounded-full bg-green-500/10 px-2 py-0.5 text-xs font-medium text-green-700 dark:text-green-400">On</span>
            )}
          </h3>
          <p className="mt-1 text-sm text-app-text-muted">
            {active
              ? `${formatRupees(data.amount)} by UPI when credits fall to ${formatRupees(data.below)}. ${formatRupees(data.thisMonth)} of ${formatRupees(data.monthlyCap)} used this month.`
              : "Approve once in your UPI app, and your credits are recharged before they run out."}
          </p>
          {data.underWay && (
            <p className="mt-1 text-xs text-app-text-faint">
              {formatRupees(data.underWay.amount)} is on its way. It reaches your credits 1 to 1½ days after it was requested.
            </p>
          )}
          {paused && data.note && (
            <p className="mt-2 flex items-start gap-1.5 text-sm text-amber-700 dark:text-amber-400">
              <TriangleAlert className="size-4 shrink-0 translate-y-0.5" />
              {data.note}
            </p>
          )}
        </div>
        <div className="flex shrink-0 flex-wrap gap-2">
          {active && (
            <Button size="sm" variant="secondary" onClick={turnOff} loading={stopping}>
              Turn off
            </Button>
          )}
          <Button size="sm" variant={active ? "secondary" : "primary"} onClick={() => setOpen(true)} disabled={stopping}>
            {active ? "Change" : paused ? "Set up again" : "Set up"}
          </Button>
        </div>
      </div>

      {open && (
        <SetupDialog
          hid={hid}
          current={data}
          onClose={() => setOpen(false)}
          onDone={() => {
            setOpen(false);
            onChanged?.();
          }}
        />
      )}
    </Card>
  );
};

export default AutoRecharge;
