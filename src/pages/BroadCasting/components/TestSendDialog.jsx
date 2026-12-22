import { CheckCircle2, Coins, FlaskConical, Link2, Phone, Send, ShieldCheck, X, XCircle } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { useSelector } from "react-redux";

import WhatsAppMark from "../../../components/WhatsApp/WhatsAppMark";
import Badge from "../../../components/ui/Badge";
import Button from "../../../components/ui/Button";
import Dialog from "../../../components/ui/Dialog";
import SuggestionMenu from "../../../components/ui/SuggestionMenu";
import { useSuggestions } from "../../../components/ui/useSuggestions";
import { useToast } from "../../../context/ToastContext";
import { getApiErrorMessage } from "../../../redux/api/baseApi";
import { useTestCampaignMutation } from "../../../redux/api/broadcastApi";
import { formatMoney } from "../../../utils/currency/CurrencyConverter.js";
import { showNumber, toWhatsAppNumber } from "../utils/campaignUndo";

// the numbers last tested with, so the next test is one click
const REMEMBER_KEY = "eazotel:whatsapp-test-numbers";
const remembered = () => {
  try {
    const list = JSON.parse(localStorage.getItem(REMEMBER_KEY) || "[]");
    return Array.isArray(list) ? list.map(toWhatsAppNumber).filter(Boolean) : [];
  } catch {
    return [];
  }
};
const remember = (numbers) => {
  try {
    localStorage.setItem(REMEMBER_KEY, JSON.stringify(numbers.slice(0, 5)));
  } catch {
    /* private mode: nothing to keep */
  }
};

/**
 * "Send test" in the New WhatsApp campaign pop-up (like email's). The chosen template, with the
 * values filled in, goes from the hotel's own number to up to 5 of the team's numbers, so they
 * see exactly what guests will get. gian saves no campaign (POST /whatsapp/campaign/test).
 * Each one is a real WhatsApp message, paid from the wallet at the template's rate.
 */
const TestSendDialog = ({ open, onClose, f }) => {
  const { showToast } = useToast();
  const myPhone = useSelector((state) => state.userProfile.authUser?.phone);
  const [sendTest, { isLoading: sending }] = useTestCampaignMutation();
  const max = f.testLimits?.maxNumbers || 5;

  const [numbers, setNumbers] = useState([]);
  const [draft, setDraft] = useState("");
  const [problem, setProblem] = useState("");
  const [results, setResults] = useState(null);
  const [focused, setFocused] = useState(false);
  const fieldRef = useRef(null);
  const inputRef = useRef(null);

  // each time it opens: the numbers used last time, else the signed-in person's own
  useEffect(() => {
    if (!open) return;
    const last = remembered();
    const own = toWhatsAppNumber(myPhone);
    setNumbers(last.length ? last.slice(0, max) : own ? [own] : []);
    setDraft("");
    setProblem("");
    setResults(null);
  }, [open, myPhone, max]);

  const suggestions = useSuggestions({ type: "phone", query: draft, exclude: numbers, open: open && focused });

  const add = (value) => {
    const parts = String(value || "")
      .split(/[,;\s]+/)
      .filter(Boolean);
    if (!parts.length) return true;
    const next = [...numbers];
    for (const part of parts) {
      const number = toWhatsAppNumber(part);
      if (!number) {
        setProblem(`“${part}” isn't a full number. Add the country code, e.g. +91 98765 43210.`);
        return false;
      }
      if (!next.includes(number)) next.push(number);
    }
    if (next.length > max) {
      setProblem(`A test goes to at most ${max} numbers.`);
      return false;
    }
    setNumbers(next);
    setDraft("");
    setProblem("");
    return true;
  };
  const removeAt = (number) => setNumbers((now) => now.filter((n) => n !== number));

  const pending = numbers.length + (toWhatsAppNumber(draft) ? 1 : 0);
  const cost = useMemo(() => Math.round(Math.max(pending, 1) * (f.perMessage || 0) * 10000) / 10000, [pending, f.perMessage]);

  const send = async () => {
    if (sending) return;
    if (draft.trim() && !add(draft)) return;
    const to = draft.trim() ? [...new Set([...numbers, toWhatsAppNumber(draft)])].filter(Boolean) : numbers;
    if (!to.length) {
      setProblem("Add the WhatsApp number to send the test to.");
      inputRef.current?.focus();
      return;
    }
    if (!f.testTemplate) {
      setProblem(f.testBlocked || "Choose a template first.");
      return;
    }
    setProblem("");
    setResults(null);
    try {
      const answer = await sendTest({
        hid: f.hid,
        to,
        template: f.testTemplate,
        ...(f.trackedButton ? { linkUrl: f.linkUrl.trim() } : {}),
      }).unwrap();
      remember(to);
      const list = answer?.results || [];
      setResults(list);
      const failed = list.filter((r) => !r.ok).length;
      showToast({
        type: failed ? "warning" : "success",
        message: failed
          ? `Test sent to ${answer.sent} of ${list.length}. See which one failed.`
          : `Test sent to ${list.length === 1 ? showNumber(list[0].phone) : `${list.length} numbers`}. Check WhatsApp.`,
      });
    } catch (error) {
      setProblem(getApiErrorMessage(error, "The test message could not be sent."));
    }
  };

  const onKeyDown = (event) => {
    if (suggestions.onKeyDown(event, (s) => add(s.value))) return;
    if (["Enter", ",", ";"].includes(event.key)) {
      event.preventDefault();
      event.stopPropagation();
      if (event.key === "Enter" && !draft.trim()) send();
      else add(draft);
    } else if (event.key === "Backspace" && !draft && numbers.length) {
      removeAt(numbers[numbers.length - 1]);
    }
  };

  const template = f.template;
  const header = template?.components?.find((c) => String(c.type).toUpperCase() === "HEADER");

  return (
    <Dialog
      open={open}
      onClose={sending ? () => {} : onClose}
      size="md"
      title="Send a test message"
      icon={
        <span className="flex size-10 items-center justify-center rounded-full bg-blue-500/10 text-blue-600 dark:text-blue-400">
          <FlaskConical className="size-5" aria-hidden />
        </span>
      }
      description="See exactly what your guests will get, on your own phone, before the campaign starts."
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={sending}>
            {results ? "Done" : "Cancel"}
          </Button>
          <Button icon={Send} onClick={send} loading={sending} disabled={!f.testTemplate}>
            {results ? "Send again" : "Send test"}
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        {/* what goes out */}
        <div className="flex items-center gap-3 rounded-xl border border-app-border! bg-app-surface-secondary/60 px-3 py-2.5">
          <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-emerald-500 text-white">
            <WhatsAppMark className="size-4.5" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium text-app-text" title={template?.name}>
              {template?.name || "No template chosen"}
            </p>
            <p className="truncate text-xs text-app-text-muted">
              {f.testBlocked
                ? f.testBlocked
                : `From your WhatsApp number${header?.format && header.format !== "TEXT" ? ` · with its ${header.format.toLowerCase()}` : ""}`}
            </p>
          </div>
          {template?.category && (
            <Badge tone={String(template.category).toLowerCase() === "marketing" ? "blue" : "gray"}>
              {String(template.category).charAt(0) + String(template.category).slice(1).toLowerCase()}
            </Badge>
          )}
        </div>

        {/* the numbers */}
        <div>
          <label htmlFor="wa-test-number" className="mb-1.5 block text-sm font-medium text-app-text">
            Send to
          </label>
          <div
            ref={fieldRef}
            onClick={() => inputRef.current?.focus()}
            className={`flex min-h-10.5 cursor-text flex-wrap items-center gap-1.5 rounded-lg border bg-app-surface px-2 py-1.5 transition ${
              problem ? "border-red-500!" : "border-app-border! focus-within:border-blue-500!"
            }`}
          >
            {numbers.map((number) => (
              <span
                key={number}
                className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/10 py-0.5 pl-2 pr-1 text-xs font-medium tabular-nums text-emerald-800 dark:text-emerald-300"
              >
                <Phone className="size-3" aria-hidden />
                {showNumber(number)}
                <button
                  type="button"
                  onClick={(event) => {
                    event.stopPropagation();
                    removeAt(number);
                  }}
                  disabled={sending}
                  aria-label={`Remove ${showNumber(number)}`}
                  className="flex size-4 items-center justify-center rounded-full hover:bg-emerald-600/15"
                >
                  <X className="size-3" />
                </button>
              </span>
            ))}
            {numbers.length < max && (
              <input
                id="wa-test-number"
                ref={inputRef}
                type="tel"
                inputMode="tel"
                autoComplete="off"
                autoFocus={!numbers.length}
                value={draft}
                disabled={sending}
                onFocus={() => setFocused(true)}
                onBlur={() => {
                  setFocused(false);
                  if (draft.trim()) add(draft);
                }}
                onChange={(event) => {
                  setDraft(event.target.value);
                  if (problem) setProblem("");
                }}
                onKeyDown={onKeyDown}
                placeholder={numbers.length ? "Add another" : "+91 98765 43210"}
                className="min-w-32 flex-1 bg-transparent px-1 py-0.5 text-sm text-app-text outline-none placeholder:text-app-text-faint"
              />
            )}
          </div>
          <SuggestionMenu state={suggestions} anchorRef={fieldRef} onPick={(s) => add(s.value)} />
          {problem ? (
            <p className="mt-1.5 text-xs text-red-600 dark:text-red-400" role="alert">
              {problem}
            </p>
          ) : (
            <p className="mt-1.5 text-xs text-app-text-muted">
              Up to {max} numbers on WhatsApp. Press Enter after each one. A 10-digit number is taken as India (+91).
            </p>
          )}
        </div>

        {/* how each one went */}
        {results && (
          <ul className="divide-y divide-app-border overflow-hidden rounded-xl border border-app-border!">
            {results.map((r) => (
              <li key={r.phone} className="flex items-start gap-2.5 px-3 py-2.5">
                {r.ok ? (
                  <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-emerald-600" aria-hidden />
                ) : (
                  <XCircle className="mt-0.5 size-4 shrink-0 text-red-500" aria-hidden />
                )}
                <div className="min-w-0">
                  <p className="text-sm font-medium tabular-nums text-app-text">{showNumber(r.phone)}</p>
                  <p className={`text-xs ${r.ok ? "text-app-text-muted" : "text-red-600 dark:text-red-400"}`}>
                    {r.ok ? "Sent. It should arrive in a few seconds." : r.error || "Couldn't be sent"}
                  </p>
                </div>
              </li>
            ))}
          </ul>
        )}

        {/* the small print */}
        <ul className="space-y-1.5 text-xs text-app-text-muted">
          <li className="flex items-start gap-2">
            <Coins className="mt-px size-3.5 shrink-0" aria-hidden />
            <span>
              A test is a real WhatsApp message:{" "}
              <b className="font-medium text-app-text">{formatMoney(cost, { digits: 4 })}</b>{" "}
              {pending > 1 ? `for ${pending} numbers ` : ""}from your WhatsApp wallet.
            </span>
          </li>
          <li className="flex items-start gap-2">
            <ShieldCheck className="mt-px size-3.5 shrink-0" aria-hidden />
            <span>It isn't saved as a campaign and doesn't count in reports or in "already got this template".</span>
          </li>
          {f.trackedButton && (
            <li className="flex items-start gap-2">
              <Link2 className="mt-px size-3.5 shrink-0" aria-hidden />
              <span>The “{f.trackedButton.text || "website"}” button opens your page. Taps on a test aren't counted.</span>
            </li>
          )}
        </ul>
      </div>
    </Dialog>
  );
};

export default TestSendDialog;
