import { Check, Copy, Eye, EyeOff, MailCheck } from "lucide-react";
import { useEffect, useState } from "react";
import Button from "../../../components/ui/Button";
import Dialog from "../../../components/ui/Dialog";
import { Field, Input } from "../../../components/ui/Field";
import Notice from "../../../components/ui/Notice";
import { useToast } from "../../../context/ToastContext";
import { getApiErrorMessage } from "../../../redux/api/baseApi";
import {
  useChangeKeysMutation,
  useRevealKeysMutation,
  useSendKeysCodeMutation,
} from "../../../redux/api/engineSettingsApi";

// how long the revealed secret stays on screen
const SHOW_SECONDS = 60;
const KEY_ID = /^rzp_(live|test)_[A-Za-z0-9]+$/;

const CopyButton = ({ value }) => {
  const [copied, setCopied] = useState(false);
  return (
    <Button
      variant="secondary"
      size="sm"
      icon={copied ? Check : Copy}
      onClick={() =>
        navigator.clipboard?.writeText(value).then(
          () => {
            setCopied(true);
            setTimeout(() => setCopied(false), 1500);
          },
          () => {},
        )
      }
    >
      {copied ? "Copied" : "Copy"}
    </Button>
  );
};

// See the saved Razorpay keys (mode "view") or replace them (mode "change"). Both start by
// emailing a 6-digit code to the person signed in. The secret is kept only while the dialog
// is open, and hidden again after a minute. Closed when `mode` is null.
const RazorpayKeysDialog = ({ hid, mode, currentKeyId, onClose }) => {
  const { showToast } = useToast();
  const [sendCode, sending] = useSendKeysCodeMutation();
  const [reveal, revealing] = useRevealKeysMutation();
  const [change, changing] = useChangeKeysMutation();

  const [sentTo, setSentTo] = useState(null);
  const [code, setCode] = useState("");
  const [keyId, setKeyId] = useState("");
  const [secret, setSecret] = useState("");
  const [shown, setShown] = useState(null); // { keyId, keySecret }
  const [secretVisible, setSecretVisible] = useState(false);
  const [left, setLeft] = useState(SHOW_SECONDS);
  const [error, setError] = useState(null);

  // a fresh start every time it opens; nothing kept after it closes
  useEffect(() => {
    setSentTo(null);
    setCode("");
    setKeyId(mode === "change" ? currentKeyId || "" : "");
    setSecret("");
    setShown(null);
    setSecretVisible(false);
    setError(null);
  }, [mode, currentKeyId]);

  // the secret hides itself after a minute
  useEffect(() => {
    if (!shown) return undefined;
    setLeft(SHOW_SECONDS);
    const id = setInterval(() => setLeft((s) => s - 1), 1000);
    return () => clearInterval(id);
  }, [shown]);
  useEffect(() => {
    if (shown && left <= 0) onClose();
  }, [shown, left, onClose]);

  const askCode = async () => {
    setError(null);
    try {
      const res = await sendCode({ hid, purpose: mode }).unwrap();
      setSentTo(res?.sentTo || "your email");
      setCode("");
    } catch (err) {
      setError(getApiErrorMessage(err, "Could not send the code. Please try again."));
    }
  };

  const submit = async (e) => {
    e.preventDefault();
    setError(null);
    try {
      if (mode === "view") {
        setShown(await reveal({ hid, code }).unwrap());
      } else {
        await change({ hid, code, keyId: keyId.trim(), keySecret: secret.trim() }).unwrap();
        showToast({ message: "Razorpay keys updated", type: "success" });
        onClose();
      }
    } catch (err) {
      setError(getApiErrorMessage(err, "That didn't work. Please try again."));
    }
  };

  const codeOk = /^\d{6}$/.test(code);
  const keysOk = KEY_ID.test(keyId.trim()) && /^[A-Za-z0-9]{16,64}$/.test(secret.trim());
  const title = mode === "view" ? "See Razorpay keys" : "Update Razorpay keys";

  return (
    <Dialog
      open={Boolean(mode)}
      onClose={onClose}
      title={title}
      description={
        mode === "view"
          ? "For your safety we email you a code before showing the secret."
          : "New keys from Razorpay Dashboard → Account & Settings → API Keys. We email you a code to confirm it's you."
      }
    >
      {shown ? (
        <div className="space-y-4">
          <Field label="Key ID" as="div">
            <div className="flex items-center gap-2">
              <code className="min-w-0 flex-1 truncate rounded-lg border border-app-border! bg-app-surface-secondary px-3 py-2 text-sm text-app-text">
                {shown.keyId}
              </code>
              <CopyButton value={shown.keyId} />
            </div>
          </Field>
          <Field label="Key Secret" as="div">
            <div className="flex items-center gap-2">
              <code className="min-w-0 flex-1 truncate rounded-lg border border-app-border! bg-app-surface-secondary px-3 py-2 text-sm text-app-text">
                {secretVisible ? shown.keySecret : "•".repeat(Math.min(24, shown.keySecret.length))}
              </code>
              <Button variant="secondary" size="sm" icon={secretVisible ? EyeOff : Eye} onClick={() => setSecretVisible((v) => !v)}>
                {secretVisible ? "Hide" : "Show"}
              </Button>
              <CopyButton value={shown.keySecret} />
            </div>
          </Field>
          <Notice tone="warning">
            Never share the Key Secret by email or chat. This window closes in {left} s.
          </Notice>
          <div className="flex justify-end">
            <Button onClick={onClose}>Done</Button>
          </div>
        </div>
      ) : (
        <form onSubmit={submit} className="space-y-4">
          {mode === "change" && (
            <>
              <Field label="Key ID">
                <Input
                  autoComplete="off"
                  maxLength={60}
                  className="font-mono"
                  value={keyId}
                  onChange={(e) => setKeyId(e.target.value.trim())}
                  placeholder="rzp_live_..."
                />
              </Field>
              <Field label="Key Secret">
                <Input
                  type="password"
                  autoComplete="new-password"
                  maxLength={100}
                  value={secret}
                  onChange={(e) => setSecret(e.target.value)}
                  placeholder="New Key Secret"
                />
              </Field>
            </>
          )}

          {sentTo ? (
            <>
              <Notice icon={MailCheck}>We sent a 6-digit code to {sentTo}. It works for 10 minutes.</Notice>
              <Field label="Code from the email">
                <Input
                  autoFocus
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  maxLength={6}
                  className="font-mono tracking-[0.4em]"
                  value={code}
                  onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
                  placeholder="••••••"
                />
              </Field>
            </>
          ) : null}

          {error && (
            <p role="alert" className="text-sm text-red-600 dark:text-red-400">
              {error}
            </p>
          )}

          <div className="flex flex-wrap justify-end gap-2 pt-1">
            <Button variant="secondary" onClick={onClose}>
              Cancel
            </Button>
            {sentTo ? (
              <>
                <Button variant="secondary" loading={sending.isLoading} onClick={askCode}>
                  Send again
                </Button>
                <Button
                  type="submit"
                  loading={revealing.isLoading || changing.isLoading}
                  disabled={!codeOk || (mode === "change" && !keysOk)}
                >
                  {mode === "view" ? "Show keys" : "Save keys"}
                </Button>
              </>
            ) : (
              <Button
                loading={sending.isLoading}
                disabled={mode === "change" && !keysOk}
                onClick={askCode}
              >
                Email me a code
              </Button>
            )}
          </div>
        </form>
      )}
    </Dialog>
  );
};

export default RazorpayKeysDialog;
