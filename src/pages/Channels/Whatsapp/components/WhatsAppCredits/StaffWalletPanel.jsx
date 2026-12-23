import { ExternalLink, Info, Minus, Plus, ShieldCheck } from "lucide-react";
import { useState } from "react";
import Button from "../../../../../components/ui/Button";
import Chip from "../../../../../components/ui/Chip";
import Dialog from "../../../../../components/ui/Dialog";
import { Field, inputClassName } from "../../../../../components/ui/Field";
import { useToast } from "../../../../../context/ToastContext";
import { staffRequest } from "../../../../../utils/staffRequest";
import { META_BILLING_URL, formatRupees, roundRupees, staffWalletUrl, useStaffWallet } from "./useStaffWallet";

const QUICK = [500, 1000, 2000, 5000];

// opens Meta's billing in a new tab, to check or add funds on Meta's side
const MetaBillingLink = () => (
  <a
    href={META_BILLING_URL}
    target="_blank"
    rel="noopener noreferrer"
    className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg border border-app-border! bg-app-surface px-3 text-xs font-medium text-app-text transition hover:bg-app-surface-secondary"
  >
    <ExternalLink className="size-3.5" aria-hidden />
    Meta billing
  </a>
);
const walletUrl = staffWalletUrl;
const round = roundRupees;
const formatMoney = formatRupees;

// Eazotel staff switched into this client (with "WhatsApp balance" in the admin console) can add
// or take balance here instead of in the database. Hotels never see it.
const StaffWalletPanel = ({ onChanged }) => {
  const { account, ndid, reload: load } = useStaffWallet();
  const [direction, setDirection] = useState(null);

  if (!account) return null;

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-dashed border-blue-500/40! bg-blue-500/5 px-4 py-3">
      <div className="flex items-start gap-2">
        <ShieldCheck className="mt-0.5 size-4 shrink-0 text-blue-600 dark:text-blue-400" />
        <div>
          <p className="text-sm font-medium text-app-text">Eazotel staff: WhatsApp balance</p>
          <p className="text-xs text-app-text-muted">
            {account.phone || "This number"} has {formatMoney(account.wallet.balance)}. Only you see this; changes are saved with
            your name. Meta bills the messages separately: check Meta billing has funds too.
          </p>
        </div>
      </div>
      <div className="flex flex-wrap gap-2">
        <MetaBillingLink />
        <Button size="sm" icon={Plus} onClick={() => setDirection("add")}>
          Add balance
        </Button>
        <Button
          size="sm"
          variant="secondary"
          icon={Minus}
          onClick={() => setDirection("remove")}
          disabled={account.wallet.balance <= 0}
        >
          Take
        </Button>
      </div>

      {direction && (
        <StaffAdjustDialog
          ndid={ndid}
          account={account}
          direction={direction}
          onClose={() => setDirection(null)}
          onDone={async () => {
            setDirection(null);
            await load();
            onChanged?.();
          }}
        />
      )}
    </div>
  );
};

export const StaffAdjustDialog = ({ ndid, account, direction, onClose, onDone }) => {
  const adding = direction === "add";
  const balance = account.wallet.balance;
  const [amount, setAmount] = useState(adding ? "1000" : "");
  const [reason, setReason] = useState("");
  const [saving, setSaving] = useState(false);
  // one key per dialog: a retry after a network error changes the balance once
  const [key] = useState(() => `dash-wa-${crypto.randomUUID()}`);
  const { showToast } = useToast();

  const value = Number(amount);
  const tooMuch = !adding && value > balance;
  const valid = value > 0 && value <= 100000 && !tooMuch && reason.trim().length >= 3;
  const after = round(adding ? balance + value : balance - value);

  const save = async (e) => {
    e.preventDefault();
    if (!valid || saving) return;
    setSaving(true);
    try {
      const { data } = await staffRequest({
        method: "post",
        url: `${walletUrl(ndid)}/adjust`,
        data: { accountId: account.accountId, direction, amount: round(value), reason: reason.trim(), idempotencyKey: key },
      });
      const result = data?.data;
      showToast({
        type: "success",
        message: result?.replayed
          ? "Already saved: nothing changed again"
          : `${adding ? "Added" : "Took"} ${formatMoney(value)}. Balance now ${formatMoney(result?.adjustment?.balanceAfter ?? after)}`,
      });
      await onDone();
    } catch (error) {
      showToast({
        type: "error",
        message: error.response?.data?.error?.message || "Couldn't change the balance. Try again.",
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog
      open
      sheetOnPhone
      title={adding ? "Add WhatsApp balance" : "Take WhatsApp balance"}
      description={`${account.phone || "This number"} has ${formatMoney(balance)}.`}
      onClose={onClose}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button
            type="submit"
            form="staff-wallet-form"
            variant={adding ? "primary" : "danger"}
            loading={saving}
            disabled={!valid || saving}
          >
            {adding ? `Add ${formatMoney(value || 0)}` : `Take ${formatMoney(value || 0)}`}
          </Button>
        </>
      }
    >
      <form id="staff-wallet-form" onSubmit={save} className="space-y-4">
        <Field
          label="Amount (₹)"
          error={tooMuch ? "More than the balance: it can't go below ₹0." : null}
          hint={value > 0 ? `Balance after: ${formatMoney(after)}` : "At most ₹1,00,000 in one change."}
        >
          <input
            type="number"
            inputMode="decimal"
            min="0.01"
            step="0.01"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            className={inputClassName}
            autoFocus
          />
        </Field>
        <div className="flex flex-wrap gap-1.5">
          {adding ? (
            QUICK.map((q) => (
              <Chip key={q} selected={value === q} onClick={() => setAmount(String(q))}>
                {formatMoney(q)}
              </Chip>
            ))
          ) : (
            <Chip selected={value === balance} onClick={() => setAmount(String(balance))}>
              All of it ({formatMoney(balance)})
            </Chip>
          )}
        </div>
        <Field label="Why" hint="Saved with your name in the history and the admin activity log.">
          <input
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder={adding ? "Paid by bank transfer, invoice 1042" : "Added by mistake"}
            maxLength={300}
            className={inputClassName}
          />
        </Field>
      </form>
    </Dialog>
  );
};

// Staff only: an "Add balance" button and its dialog, for places that show the wallet running
// short (the campaign dialog). Also reminds staff that Meta bills separately.
export const StaffAddBalance = ({ onChanged }) => {
  const { account, ndid, reload } = useStaffWallet();
  const [open, setOpen] = useState(false);
  if (!account) return null;

  return (
    <div className="rounded-lg border border-dashed border-blue-500/40! bg-blue-500/5 px-3 py-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="flex items-center gap-1.5 text-xs font-medium text-app-text">
          <ShieldCheck className="size-3.5 shrink-0 text-blue-600 dark:text-blue-400" />
          Eazotel staff: {account.phone || "this number"} has {formatRupees(account.wallet.balance)}
        </p>
        <div className="flex flex-wrap gap-2">
          <MetaBillingLink />
          <Button size="sm" icon={Plus} onClick={() => setOpen(true)}>
            Add balance
          </Button>
        </div>
      </div>
      <p className="mt-1.5 flex items-start gap-1.5 text-xs text-app-text-muted">
        <Info className="mt-0.5 size-3.5 shrink-0" />
        This adds to the Eazotel wallet only, so the campaign is allowed to send. Meta bills the
        messages separately to the payment method of the WhatsApp Business Account: open Meta billing
        to check it has enough funds or credit (and add them there), or Meta stops the messages.
      </p>
      {open && (
        <StaffAdjustDialog
          ndid={ndid}
          account={account}
          direction="add"
          onClose={() => setOpen(false)}
          onDone={async () => {
            setOpen(false);
            await reload();
            onChanged?.();
          }}
        />
      )}
    </div>
  );
};

export default StaffWalletPanel;
