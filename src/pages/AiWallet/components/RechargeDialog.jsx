import { useEffect, useState } from "react";
import { formatCount, formatCredits, formatMoney, formatMoneyExact, formatTokens } from "../../../components/AiCredits/aiCredits";
import Button from "../../../components/ui/Button";
import Dialog from "../../../components/ui/Dialog";
import ChoiceMark from "../../../components/ui/ChoiceMark";

// Picks a package; onConfirm(pack) starts the Razorpay payment (`busy` while it runs).
// Package prices are before GST; the Pay button shows the total with GST.
// zoho: the button makes a Zoho Books invoice to pay instead of opening Razorpay.
const RechargeDialog = ({ open, packages, initialPackage, balance, gstPercent = 18, zoho = false, busy = false, onClose, onConfirm }) => {
  const [selectedId, setSelectedId] = useState(null);

  useEffect(() => {
    if (open) setSelectedId(initialPackage?.id ?? packages.find((p) => p.popular)?.id ?? packages[0]?.id);
  }, [open, initialPackage, packages]);

  const selected = packages.find((pack) => pack.id === selectedId);

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Recharge AI wallet"
      description="Choose a package of AI tokens"
      sheetOnPhone
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={busy}>
            Cancel
          </Button>
          <Button disabled={!selected || busy} onClick={() => onConfirm(selected)}>
            {busy
              ? "Processing…"
              : `${zoho ? "Get invoice for" : "Pay"} ${selected ? formatMoneyExact(selected.total, selected.currency) : ""}`}
          </Button>
        </>
      }
    >
      {packages.length === 0 && (
        <p className="text-sm text-app-text-muted">No recharge packages are available right now. Contact Eazotel support.</p>
      )}
      <div role="radiogroup" aria-label="Package" className="space-y-2">
        {packages.map((pack) => {
          const active = pack.id === selectedId;
          return (
            <button
              key={pack.id}
              type="button"
              role="radio"
              aria-checked={active}
              onClick={() => setSelectedId(pack.id)}
              className={`flex w-full items-center justify-between gap-3 rounded-lg border px-3 py-2.5 text-left transition ${
                active
                  ? "border-blue-500! bg-blue-500/5 ring-1 ring-blue-500"
                  : "border-app-border! hover:bg-app-surface-secondary"
              }`}
            >
              <ChoiceMark checked={active} />
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-medium text-app-text">{pack.name}</span>
                <span className="block text-xs text-app-text-muted">
                  {formatTokens(pack.tokens)} AI tokens{pack.replies > 0 ? ` · about ${formatCount(pack.replies)} WhatsApp AI replies` : ""}
                </span>
              </span>
              <span className="text-sm font-semibold tabular-nums text-app-text">
                {formatMoney(pack.price, pack.currency)}
              </span>
            </button>
          );
        })}
      </div>

      {selected && (
        <div className="mt-4 space-y-1 rounded-lg bg-app-surface-secondary px-3 py-2 text-sm text-app-text-muted">
          <p className="flex justify-between gap-3">
            <span>Package price</span>
            <span className="tabular-nums">{formatMoney(selected.price, selected.currency)}</span>
          </p>
          <p className="flex justify-between gap-3">
            <span>GST ({gstPercent}%)</span>
            <span className="tabular-nums">{formatMoneyExact(selected.gst, selected.currency)}</span>
          </p>
          <p className="flex justify-between gap-3 font-semibold text-app-text">
            <span>Total</span>
            <span className="tabular-nums">{formatMoneyExact(selected.total, selected.currency)}</span>
          </p>
          <p className="border-t border-app-border! pt-1">
          Credit balance after recharge:{" "}
          <span className="font-semibold tabular-nums text-app-text">
            {formatCredits(balance + selected.credits)}
          </span>
          </p>
          <p className="text-xs">{zoho
              ? "We email you a Zoho Books invoice to pay online. Your credit balance is topped up as soon as it is paid."
              : "You get a GST invoice by email and under Settings → Subscription → Payments."}</p>
        </div>
      )}
    </Dialog>
  );
};

export default RechargeDialog;
