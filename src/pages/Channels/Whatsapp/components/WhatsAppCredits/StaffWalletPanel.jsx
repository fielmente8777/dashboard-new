import { Minus, Plus, ShieldCheck } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import Button from "../../../../../components/ui/Button";
import Chip from "../../../../../components/ui/Chip";
import Dialog from "../../../../../components/ui/Dialog";
import { Field, inputClassName } from "../../../../../components/ui/Field";
import { API_URLS } from "../../../../../config/env";
import { useToast } from "../../../../../context/ToastContext";
import { selectedHid } from "../../../../../redux/request";
import { isSwitchedAccount } from "../../../../../utils/session";
import { staffRequest } from "../../../../../utils/staffRequest";

const QUICK = [500, 1000, 2000, 5000];
const walletUrl = (ndid) =>
  `${API_URLS.app}/api/v1/admin/dashboard-switch/clients/${encodeURIComponent(ndid)}/whatsapp-wallet`;
const round = (n) => Math.round(n * 100) / 100;
// exact rupees, never the dashboard's "Show prices in" currency: the wallet is in ₹
const formatMoney = (n = 0) => {
  const value = Number(n) || 0;
  return `₹${value.toLocaleString("en-IN", {
    minimumFractionDigits: Number.isInteger(value) ? 0 : 2,
    maximumFractionDigits: 2,
  })}`;
};

// Eazotel staff switched into this client (with "WhatsApp balance" in the admin console) can add
// or take balance here instead of in the database. Hotels never see it: the call is made with the
// staff member's own sign-in, and anyone without the permission gets nothing back.
const StaffWalletPanel = ({ onChanged }) => {
  const [account, setAccount] = useState(null);
  const [direction, setDirection] = useState(null);
  const ndid = localStorage.getItem("ndid");
  const switched = isSwitchedAccount();

  const load = useCallback(async () => {
    if (!switched || !ndid) return;
    try {
      const { data } = await staffRequest({ url: walletUrl(ndid) });
      const accounts = data?.data?.accounts || [];
      // the number this card shows: the property picked in the dashboard
      setAccount(accounts.find((a) => a.hid === String(selectedHid())) || accounts[0] || null);
    } catch {
      // not staff with the permission, or gian-new can't be reached: show nothing
      setAccount(null);
    }
  }, [switched, ndid]);

  useEffect(() => {
    load();
  }, [load]);

  if (!account) return null;

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-dashed border-blue-500/40! bg-blue-500/5 px-4 py-3">
      <div className="flex items-start gap-2">
        <ShieldCheck className="mt-0.5 size-4 shrink-0 text-blue-600 dark:text-blue-400" />
        <div>
          <p className="text-sm font-medium text-app-text">Eazotel staff: WhatsApp balance</p>
          <p className="text-xs text-app-text-muted">
            {account.phone || "This number"} has {formatMoney(account.wallet.balance)}. Only you see this; changes are saved with
            your name.
          </p>
        </div>
      </div>
      <div className="flex gap-2">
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
        <AdjustDialog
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

const AdjustDialog = ({ ndid, account, direction, onClose, onDone }) => {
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

export default StaffWalletPanel;
