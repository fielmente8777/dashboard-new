import { Download, Mail, MessageCircle, RotateCcw, Search, X } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import Button from "../../../components/ui/Button";
import DateRange from "../../../components/ui/DateRange";
import Dialog from "../../../components/ui/Dialog";
import CustomDropdown from "../../../components/ui/Dropdown";
import { Field, Input } from "../../../components/ui/Field";
import Tabs from "../../../components/ui/Tabs";
import { Sources, Stages } from "../../../data/constant";
import { useApiAction } from "../../../hooks/useApiAction";
import { useTenant } from "../../../hooks/useTenant";
import {
  useGetExportOtpTargetsQuery,
  useGetLeadsQuery,
  useSendExportOtpMutation,
  useVerifyExportOtpMutation,
} from "../../../redux/api/leadsApi";
import { formatRange } from "../../../utils/datePresets";
import { NOTES_FILTERS } from "../leadSources";
import { toApiDate } from "../leadUtils";

// the list filters -> what this dialog edits (stage becomes a list)
const toDraft = (filters) => ({
  search: filters.search || "",
  from: filters.from || "",
  to: filters.to || "",
  stage: filters.stage ? [filters.stage] : [],
  source: filters.source || [],
  notes: filters.notes || "",
  // the page's team member filters go along unchanged
  assignee: filters.assignee || [],
  convertedBy: filters.convertedBy || "",
});

// Export with filters. Opens with the filters in use on the page; any of them
// can be changed here without touching the list. Shows how many leads match
// before exporting. When `requireOtp`, a code confirms the export first: by
// WhatsApp (the hotel's phones) or by email. Email goes only to the account
// owner's login email and the marketing email, never to a team member's own
// address, so a team member who exports asks the owner for the code.
//   pageFilters - the list's filters ({ search, from, to, stage, source, notes })
//   source      - the page's LEAD_SOURCES entry
//   onExport    - (filters) => Promise<boolean>; the dialog closes on true
const ExportLeadsDialog = ({
  open,
  onClose,
  pageFilters,
  source,
  requireOtp,
  onExport,
}) => {
  const run = useApiAction();
  const { hid, ndid } = useTenant();
  const [sendOtp, { isLoading: isSending }] = useSendExportOtpMutation();
  const [verifyOtp, { isLoading: isVerifying }] = useVerifyExportOtpMutation();

  const [step, setStep] = useState("filters"); // "filters" | "otp"
  const [channel, setChannel] = useState("whatsapp"); // where the code goes
  const [sentTo, setSentTo] = useState([]); // masked emails the code went to
  const [draft, setDraft] = useState(() => toDraft(pageFilters));
  const [otp, setOtp] = useState("");
  const [otpError, setOtpError] = useState("");
  const [isExporting, setIsExporting] = useState(false);

  useEffect(() => {
    if (!open) return;
    setStep("filters");
    setDraft(toDraft(pageFilters));
    setOtp("");
    setOtpError("");
    setChannel("whatsapp");
    setSentTo([]);
    // only opening the dialog starts over, not a change on the page behind it
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const change = (changes) => setDraft((current) => ({ ...current, ...changes }));

  // how many leads the export will hold (one row is enough for the total)
  const countQuery = useMemo(
    () => ({
      hid,
      page: 1,
      limit: 1,
      search: draft.search,
      stage: draft.stage,
      source: draft.source,
      notes: draft.notes,
      createdFrom: source.createdFrom,
      from: toApiDate(draft.from),
      to: toApiDate(draft.to),
    }),
    [hid, draft, source.createdFrom],
  );
  const count = useGetLeadsQuery(countQuery, { skip: !open || !hid });
  const total = count.currentData?.total ?? null;
  const counting = count.isFetching || total === null;

  // OTP before export. To test locally without it, change to: const needsOtp = false;
  const needsOtp = requireOtp;
  const targets = useGetExportOtpTargetsQuery(undefined, { skip: !open || !needsOtp });
  const emailTargets = targets.data?.email ?? [];
  const pageDraft = toDraft(pageFilters);
  const isPageFilters = JSON.stringify(pageDraft) === JSON.stringify(draft);

  const doExport = async () => {
    setIsExporting(true);
    const done = await onExport({ ...draft, createdFrom: source.createdFrom });
    setIsExporting(false);
    if (done) onClose();
  };

  const handleContinue = async () => {
    if (!needsOtp) {
      doExport();
      return;
    }
    const byEmail = channel === "email";
    const sent = await run(sendOtp({ hid, channel }), {
      success: byEmail ? "Code sent by email" : "Code sent to WhatsApp",
      error: byEmail
        ? "Could not email the code. Please try again, or use WhatsApp."
        : "Could not send the code. Please try again, or use email.",
    });
    if (!sent) return;
    setSentTo(byEmail ? (sent?.result?.docs?.sentTo ?? emailTargets) : []);
    setStep("otp");
  };

  const handleVerify = async (e) => {
    e.preventDefault();
    setOtpError("");
    try {
      const { verified, message } = await verifyOtp({ ndid, otp }).unwrap();
      if (!verified) {
        setOtpError(message || "That code is not right. Please try again.");
        return;
      }
    } catch {
      setOtpError("Could not check the code. Please try again.");
      return;
    }
    doExport();
  };

  const summary = [
    draft.from && draft.to
      ? formatRange({ start: draft.from, end: draft.to })
      : "Any date",
    draft.stage.length ? draft.stage.join(", ") : "All stages",
    source.sourceFilter &&
      (draft.source.length
        ? draft.source
            .map((value) => Sources.find((s) => s.value === value)?.label || value)
            .join(", ")
        : "All sources"),
    draft.notes && NOTES_FILTERS.find((n) => n.value === draft.notes)?.label,
    draft.search && `“${draft.search}”`,
  ].filter(Boolean);

  return (
    <Dialog
      open={open}
      onClose={onClose}
      size="lg"
      title="Export leads"
      description={
        step === "otp"
          ? channel === "email"
            ? `Enter the code emailed to ${sentTo.join(" and ") || "the owner and marketing email"} to confirm this export.`
            : "Enter the code sent to the hotel's WhatsApp to confirm this export."
          : "Starts with the filters on the page. Change any of them for this export only."
      }
    >
      {step === "filters" && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Field label="Date" className="min-w-0">
              <DateRange
                from={draft.from}
                to={draft.to}
                onChange={change}
                placeholder="Any date"
              />
            </Field>
            <Field label="Stage" className="min-w-0">
              <CustomDropdown
                multiple
                label={draft.stage}
                options={Stages}
                placeholder="All stages"
                onChange={(stage) => change({ stage })}
              />
            </Field>
            {source.sourceFilter && (
              <Field label="Source" className="min-w-0">
                <CustomDropdown
                  multiple
                  label={draft.source}
                  options={Sources}
                  placeholder="All sources"
                  onChange={(value) => change({ source: value })}
                />
              </Field>
            )}
            <Field label="Notes" className="min-w-0">
              <Tabs
                tabs={NOTES_FILTERS}
                value={draft.notes}
                onChange={(notes) => change({ notes })}
              />
            </Field>
          </div>

          {draft.search && (
            <div className="flex min-w-0 items-center gap-2 text-sm">
              <Search size={14} className="shrink-0 text-app-text-faint" />
              <span className="shrink-0 text-app-text-muted">Search</span>
              <span className="inline-flex min-w-0 items-center gap-1 rounded-md bg-primary/10 px-2 py-0.5 font-medium">
                <span className="truncate">{draft.search}</span>
                <button
                  type="button"
                  aria-label="Remove search"
                  onClick={() => change({ search: "" })}
                  className="hover:text-red-500"
                >
                  <X size={12} />
                </button>
              </span>
            </div>
          )}

          <div className="rounded-lg border border-app-border! bg-app-surface-secondary px-4 py-3">
            <p className="text-sm">
              {counting ? (
                <span className="text-app-text-muted">Counting leads...</span>
              ) : (
                <>
                  <span className="font-semibold tabular-nums">
                    {total.toLocaleString()}
                  </span>{" "}
                  {total === 1 ? "lead" : "leads"} will be exported
                </>
              )}
            </p>
            <p className="mt-1 text-xs text-app-text-muted [overflow-wrap:anywhere]">
              {source.title} · {summary.join(" · ")}
            </p>
          </div>

          {needsOtp && (
            <div className="space-y-2">
              <p className="text-sm font-medium">Send the confirmation code by</p>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {[
                  {
                    value: "whatsapp",
                    icon: MessageCircle,
                    title: "WhatsApp",
                    note: "To the hotel's phone numbers",
                    disabled: false,
                  },
                  {
                    value: "email",
                    icon: Mail,
                    title: "Email",
                    note: emailTargets.length
                      ? emailTargets.join(", ")
                      : targets.isFetching
                        ? "Checking..."
                        : "No owner or marketing email on this account",
                    disabled: !targets.isFetching && emailTargets.length === 0,
                  },
                ].map((option) => (
                  <button
                    key={option.value}
                    type="button"
                    disabled={option.disabled}
                    aria-pressed={channel === option.value}
                    onClick={() => setChannel(option.value)}
                    className={`flex w-full min-w-0 items-start gap-3 rounded-lg border p-3 text-left transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${
                      channel === option.value
                        ? "border-primary! bg-primary/5"
                        : "border-app-border! hover:bg-app-surface-secondary"
                    }`}
                  >
                    <option.icon size={18} className="mt-0.5 shrink-0 text-primary" />
                    <span className="min-w-0">
                      <span className="block text-sm font-medium">{option.title}</span>
                      <span className="block text-xs text-app-text-muted [overflow-wrap:anywhere]">{option.note}</span>
                    </span>
                  </button>
                ))}
              </div>
              <p className="text-xs text-app-text-muted">
                The email goes only to the account owner and the marketing email, not to team members. A team member
                exporting leads asks the owner for the code.
              </p>
            </div>
          )}

          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:items-center sm:justify-between">
            <Button
              variant="ghost"
              size="sm"
              className="self-start sm:self-auto"
              icon={RotateCcw}
              disabled={isPageFilters}
              onClick={() => setDraft(pageDraft)}
            >
              Use page filters
            </Button>
            <div className="grid grid-cols-2 gap-2 sm:flex">
              <Button variant="secondary" onClick={onClose}>
                Cancel
              </Button>
              <Button
                icon={needsOtp ? undefined : Download}
                disabled={counting || total === 0}
                loading={isSending || isExporting}
                onClick={handleContinue}
              >
                {needsOtp ? (channel === "email" ? "Email the code" : "Send code") : "Export CSV"}
              </Button>
            </div>
          </div>
        </div>
      )}

      {step === "otp" && (
        <form onSubmit={handleVerify} className="space-y-4">
          <Field label="One-time code" error={otpError}>
            <Input
              autoFocus
              inputMode="numeric"
              maxLength={6}
              value={otp}
              onChange={(e) => setOtp(e.target.value.replace(/\D/g, ""))}
              placeholder="Enter code"
            />
          </Field>
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-wrap gap-1">
              <Button variant="ghost" size="sm" disabled={isSending} onClick={handleContinue}>
                Resend code
              </Button>
              {emailTargets.length > 0 && (
                <Button
                  variant="ghost"
                  size="sm"
                  disabled={isSending}
                  onClick={() => {
                    setChannel(channel === "email" ? "whatsapp" : "email");
                    setStep("filters");
                  }}
                >
                  {channel === "email" ? "Use WhatsApp instead" : "Get it by email instead"}
                </Button>
              )}
            </div>
            <div className="grid grid-cols-2 gap-2 sm:flex">
              <Button variant="secondary" onClick={() => setStep("filters")}>
                Back
              </Button>
              <Button
                type="submit"
                disabled={!otp}
                loading={isVerifying || isExporting}
              >
                Verify and export
              </Button>
            </div>
          </div>
        </form>
      )}
    </Dialog>
  );
};

export default ExportLeadsDialog;
