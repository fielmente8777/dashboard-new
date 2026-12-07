import { useEffect, useState } from "react";
import { Mail } from "lucide-react";
import Loader from "../../../components/Loader";
import { OTP_LENGTH } from "../../../schema/authSchema";
import OtpInput from "./OtpInput";
import { primaryButtonClassName, textLinkClassName } from "./formStyles";

// The 6-digit code gian-new emailed ("Email code" sign-in). Checked as soon as the last digit
// is typed or pasted. `pending` is gian-new's answer (see useLogin); onCancel goes back to the
// form to change the email.
const CodeStep = ({ pending, onVerify, onResend, onCancel, isVerifying, isResending }) => {
  const [code, setCode] = useState("");
  const [wrong, setWrong] = useState(false);

  // gian-new says how long to wait before a new code can be sent
  const [wait, setWait] = useState(pending?.resendAfterSeconds ?? 30);
  useEffect(() => {
    setWait(pending?.resendAfterSeconds ?? 30);
  }, [pending?.challengeId, pending?.expiresAt, pending?.resendAfterSeconds]);
  useEffect(() => {
    if (wait <= 0) return undefined;
    const timer = setTimeout(() => setWait((s) => s - 1), 1000);
    return () => clearTimeout(timer);
  }, [wait]);

  const submit = async (value = code) => {
    if (value.length !== OTP_LENGTH || isVerifying) return;
    const ok = await onVerify(value);
    if (!ok) {
      setWrong(true);
      setCode("");
    }
  };

  const change = (value) => {
    setWrong(false);
    setCode(value);
    if (value.length === OTP_LENGTH) submit(value);
  };

  return (
    <form
      noValidate
      className="space-y-6"
      onSubmit={(event) => {
        event.preventDefault();
        submit();
      }}
    >
      {/* where the code went, with a way back to fix a typo in the email */}
      <div className="flex items-center gap-3 rounded-xl bg-app-surface-secondary px-4 py-3">
        <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-ternary/15 text-ternary">
          <Mail className="size-4" aria-hidden="true" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-xs text-app-text-muted">Code sent to</p>
          <p className="truncate text-sm font-semibold text-app-text">{pending?.sentTo}</p>
        </div>
        <button type="button" onClick={onCancel} className={`text-sm ${textLinkClassName}`}>
          Change
        </button>
      </div>

      <div className="space-y-2">
        <label htmlFor="login-code" className="block text-sm font-medium text-app-text">
          Enter the {OTP_LENGTH}-digit code
        </label>
        <OtpInput id="login-code" value={code} onChange={change} invalid={wrong} />
        {wrong && <p className="text-sm text-red-500">That code didn&apos;t work. Try again.</p>}
      </div>

      <button type="submit" disabled={isVerifying || code.length !== OTP_LENGTH} className={primaryButtonClassName}>
        {isVerifying ? "Verifying..." : "Verify and sign in"}
        {isVerifying && <Loader size={18} color="white" />}
      </button>

      <p className="text-center text-sm text-app-text-muted">
        Didn&apos;t get it? Check your spam folder, or{" "}
        {wait > 0 ? (
          <span className="text-app-text-faint">resend in {wait}s</span>
        ) : (
          <button type="button" onClick={onResend} disabled={isResending} className={textLinkClassName}>
            {isResending ? "sending..." : "send a new code"}
          </button>
        )}
      </p>
    </form>
  );
};

export default CodeStep;
