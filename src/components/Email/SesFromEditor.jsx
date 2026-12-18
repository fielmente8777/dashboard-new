import { Pencil, Zap } from "lucide-react";
import { useMemo, useState } from "react";
import { useSelector } from "react-redux";
import { useConfirm } from "../../context/ConfirmContext";
import { useToast } from "../../context/ToastContext";
import { EMAIL_REGEX } from "../../pages/EmailMarketing/emailUtils";
import { startSesSender, updateSesSender } from "../../redux/api/emailMarketingApi";
import Button from "../ui/Button";

const domainOf = (email) => String(email || "").split("@")[1]?.toLowerCase() || "";

// The compose window's "From" when the property sends through Amazon: the address shows with a
// pencil, and the hotel can switch it to another address on its domain right here. It is saved
// (gian PUT /sender-mailbox/ses), so every later email - and the admin console - uses it too.
// An address Amazon has not verified yet gets a "Verify" step (Amazon emails it a link).
//
//   ses       the Amazon sender (gian's view: fromEmail, displayName, domain, kind)
//   onSaved   (ses) -> the new sender
//   onManage  opens the full "Send from your own email" dialog
export default function SesFromEditor({ ses, hotelName, disabled, onSaved, onManage }) {
  const { showToast } = useToast();
  const { confirm } = useConfirm();
  const profile = useSelector((state) => state.userProfile.user?.Profile);
  const [editing, setEditing] = useState(false);
  const [value, setValue] = useState(ses.fromEmail);
  const [saving, setSaving] = useState(false);
  // the address typed needs its own verification first (gian FROM_NEEDS_VERIFY)
  const [needsVerify, setNeedsVerify] = useState(false);
  const [error, setError] = useState("");

  const domain = ses.domain || domainOf(ses.fromEmail);
  // the hotel's own addresses on this domain, to pick from
  const suggestions = useMemo(() => {
    const seen = new Set();
    return [profile?.marketingEmail, profile?.hotelEmail, ses.fromEmail]
      .map((e) => String(e || "").trim().toLowerCase())
      .filter((e) => e && EMAIL_REGEX.test(e) && domainOf(e).endsWith(domain) && !seen.has(e) && seen.add(e));
  }, [profile?.marketingEmail, profile?.hotelEmail, ses.fromEmail, domain]);

  const cleaned = value.trim().toLowerCase();

  const close = () => {
    setEditing(false);
    setNeedsVerify(false);
    setError("");
  };

  const save = async () => {
    if (!EMAIL_REGEX.test(cleaned)) return setError("Enter a valid email address.");
    if (cleaned === ses.fromEmail) return close();
    setSaving(true);
    setError("");
    try {
      const result = await updateSesSender({ fromEmail: cleaned });
      onSaved(result?.ses || { ...ses, fromEmail: cleaned });
      showToast({ message: `Emails now go out from ${cleaned}.`, type: "success" });
      close();
    } catch (err) {
      if (err?.status === 409) setNeedsVerify(true);
      else setError(err?.message || "Could not change the From address.");
    } finally {
      setSaving(false);
    }
  };

  // a new address: Amazon emails it a link; until it is clicked, emails go out the usual way
  const verify = async () => {
    const ok = await confirm(
      `Amazon will email a link to ${cleaned}. Until someone clicks it, your emails go out as “${hotelName} via Eazotel” instead of ${ses.fromEmail}.`,
      { title: `Verify ${cleaned}?`, confirmText: "Send the link" },
    );
    if (!ok) return;
    setSaving(true);
    try {
      const result = await startSesSender({ kind: "email", fromEmail: cleaned, displayName: ses.displayName || "" });
      onSaved(result?.ses || null);
      showToast({
        message:
          result?.ses?.status === "verified"
            ? `Emails now go out from ${cleaned}.`
            : `Amazon sent a verification link to ${cleaned}. Click it, then your emails go out from it.`,
        type: "success",
        duration: 6000,
      });
      close();
    } catch (err) {
      setError(err?.message || "Could not start the verification.");
    } finally {
      setSaving(false);
    }
  };

  if (!editing) {
    return (
      <div className="flex min-h-10 items-center gap-2 border-b border-app-border! py-1.5">
        <span className="shrink-0 text-sm text-app-text-muted">From</span>
        <button
          type="button"
          onClick={() => {
            setValue(ses.fromEmail);
            setEditing(true);
          }}
          disabled={disabled}
          title="Change the address emails come from"
          className="group flex min-w-0 flex-1 items-center gap-1.5 truncate text-left text-sm disabled:cursor-default"
        >
          <span className="truncate">
            {ses.displayName || hotelName} <span className="text-app-text-muted">&lt;{ses.fromEmail}&gt;</span>
          </span>
          <Pencil className="size-3 shrink-0 text-app-text-faint group-hover:text-blue-600 group-disabled:hidden" />
        </button>
        <button
          type="button"
          onClick={onManage}
          title="Sent from your own address through Amazon SES"
          className="inline-flex shrink-0 items-center gap-1 rounded-full bg-amber-500/10 px-2 py-0.5 text-[11px] font-medium text-amber-700 hover:bg-amber-500/20 dark:text-amber-400"
        >
          <Zap className="size-3" />
          Amazon
        </button>
      </div>
    );
  }

  return (
    <form
      className="space-y-1.5 border-b border-app-border! py-2"
      onSubmit={(e) => {
        e.preventDefault();
        if (!needsVerify) save();
      }}
    >
      <div className="flex items-center gap-2">
        <span className="shrink-0 text-sm text-app-text-muted">From</span>
        <input
          type="email"
          list="ses-from-suggestions"
          value={value}
          autoFocus
          onChange={(e) => {
            setValue(e.target.value);
            setNeedsVerify(false);
            setError("");
          }}
          onKeyDown={(e) => e.key === "Escape" && (e.stopPropagation(), close())}
          placeholder={`name@${domain}`}
          disabled={saving}
          className="min-w-0 flex-1 rounded-md border border-app-border! bg-transparent px-2 py-1 text-sm text-app-text outline-none focus:border-blue-500!"
        />
        <datalist id="ses-from-suggestions">
          {suggestions.map((e) => (
            <option key={e} value={e} />
          ))}
        </datalist>
      </div>
      {suggestions.length > 1 && (
        <div className="flex flex-wrap gap-1.5 pl-11">
          {suggestions.map((e) => (
            <button
              key={e}
              type="button"
              onClick={() => {
                setValue(e);
                setNeedsVerify(false);
                setError("");
              }}
              className={`rounded-full px-2 py-0.5 text-[11px] ${
                e === cleaned ? "bg-blue-500/15 text-blue-700 dark:text-blue-300" : "bg-app-surface-secondary text-app-text-muted hover:text-app-text"
              }`}
            >
              {e}
            </button>
          ))}
        </div>
      )}
      <p className="pl-11 text-[11px] leading-snug text-app-text-faint">
        Saved for every email from now on. Replies come to this address.
      </p>
      {needsVerify && (
        <p className="pl-11 text-[11px] leading-snug text-amber-700 dark:text-amber-400">
          Amazon has only verified {ses.fromEmail}. To use {cleaned}, verify it first, or add your domain's records
          once (the Amazon button) to use any @{domain} address.
        </p>
      )}
      {error && <p className="pl-11 text-[11px] text-red-600 dark:text-red-400">{error}</p>}
      <div className="flex gap-2 pl-11">
        {needsVerify ? (
          <Button size="sm" onClick={verify} loading={saving}>
            Verify {cleaned}
          </Button>
        ) : (
          <Button size="sm" type="submit" loading={saving} disabled={!cleaned}>
            Save
          </Button>
        )}
        <Button size="sm" variant="ghost" onClick={close} disabled={saving}>
          Cancel
        </Button>
      </div>
    </form>
  );
}
