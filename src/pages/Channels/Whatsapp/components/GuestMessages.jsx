import { CalendarHeart } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import Badge from "../../../../components/ui/Badge";
import Button from "../../../../components/ui/Button";
import { Field, Input } from "../../../../components/ui/Field";
import SelectMenu from "../../../../components/ui/SelectMenu";
import SettingsCard from "../../../../components/ui/SettingsCard";
import { EmptyState, ErrorState, Skeleton } from "../../../../components/ui/States";
import Switch from "../../../../components/ui/Switch";
import { useToast } from "../../../../context/ToastContext";
import { getApiErrorMessage } from "../../../../redux/api/baseApi";
import { useGetGuestMessagesQuery, useSaveGuestMessagesMutation } from "../../../../redux/api/guestMessagesApi";
import { isViewerSession } from "../../../../utils/session";
import { KINDS, approvalOf, problemsOf, resultOf, timeZones, toForm } from "./guestMessages";
import PaymentNote from "./PaymentNote";

const when = (value, timeZone) =>
  new Date(value).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit", timeZone });

// WhatsApp messages guests get by themselves: booking confirmation, before arrival, thank you
// (gian: src/services/guestMessages). Shown only while the server has them switched on.
const GuestMessages = ({ hid }) => {
  const { showToast } = useToast();
  const query = useGetGuestMessagesQuery(hid, { skip: !hid });
  const [save, { isLoading: saving }] = useSaveGuestMessagesMutation();
  const data = query.currentData;
  const savedForm = useMemo(() => toForm(data), [data]);
  const zones = useMemo(() => timeZones(savedForm.timeZone), [savedForm.timeZone]);
  const [form, setForm] = useState(savedForm);
  useEffect(() => setForm(savedForm), [savedForm]);

  if (query.isError) return <ErrorState message="Could not load the guest messages." onRetry={query.refetch} />;
  if (!data) return <Skeleton className="h-80" />;
  if (!data.available || !data.connected) {
    return (
      <EmptyState
        icon={CalendarHeart}
        title={data.available ? "Connect WhatsApp first" : "Guest messages are not available yet"}
        description={data.available ? "Guest messages go from this property's own WhatsApp number." : "Eazotel will tell you when you can switch them on."}
      />
    );
  }

  const readOnly = isViewerSession();
  const problems = problemsOf(form);
  const dirty = JSON.stringify(form) !== JSON.stringify(savedForm);
  const canSave = dirty && !saving && !readOnly && Object.keys(problems).length === 0;
  const set = (changes) => setForm((prev) => ({ ...prev, ...changes }));

  const handleSave = async () => {
    try {
      await save({ hid, ...form }).unwrap();
      showToast({ type: "success", message: "Guest messages saved" });
    } catch (error) {
      showToast({ type: "error", message: getApiErrorMessage(error, "Could not save the guest messages.") });
    }
  };

  return (
    <div className="space-y-4">
      <SettingsCard
        icon={CalendarHeart}
        title="Guest messages"
        description="Sent by themselves from your WhatsApp number to guests with a booking in Eazotel, once per booking. Replies arrive in your chats."
        footer={
          <>
            <span>Each message is paid from your WhatsApp credits, like any template.</span>
            <Button onClick={handleSave} disabled={!canSave} loading={saving}>
              Save
            </Button>
          </>
        }
      >
        <ul className="divide-y divide-app-border">
          {KINDS.map(({ key, title, when: time }) => {
            const message = data.messages.find((m) => m.kind === key);
            const approval = message.on && form.on[key] ? approvalOf(message.approval) : null;
            return (
              <li key={key} className="grid gap-3 py-4 first:pt-0 last:pb-0 md:grid-cols-2 md:gap-6">
                <div className="flex items-start gap-3">
                  <Switch
                    checked={form.on[key]}
                    onChange={(on) => set({ on: { ...form.on, [key]: on } })}
                    disabled={readOnly || saving}
                    label={title}
                  />
                  <div className="min-w-0 space-y-1.5">
                    <p className="text-sm font-medium text-app-text">{title}</p>
                    <p className="text-sm text-app-text-muted">{time}</p>
                    {approval && (
                      <div className="space-y-1">
                        <Badge tone={approval.tone}>{approval.label}</Badge>
                        {approval.hint && <p className="text-xs text-app-text-muted">{approval.hint}</p>}
                      </div>
                    )}
                  </div>
                </div>
                <div className="overflow-hidden rounded-lg border border-app-border! bg-app-surface-secondary">
                  <p className="whitespace-pre-line px-3 py-2.5 text-sm leading-5 text-app-text">{message.preview}</p>
                  {message.button && (
                    <p className="border-t border-app-border! px-3 py-2 text-center text-sm font-medium text-app-accent-text">{message.button}</p>
                  )}
                </div>
              </li>
            );
          })}
        </ul>

        <div className="mt-5 grid gap-4 border-t border-app-border! pt-5 md:grid-cols-2">
          <Field label="Check-in time" hint="Shown in the message before arrival." error={problems.checkInTime}>
            <Input
              value={form.checkInTime}
              onChange={(e) => set({ checkInTime: e.target.value })}
              placeholder="2:00 pm"
              maxLength={20}
              disabled={readOnly || saving}
            />
          </Field>
          <Field label="Time zone of the property" hint="The times above are in this time zone.">
            <SelectMenu
              options={zones}
              value={form.timeZone}
              onChange={(timeZone) => set({ timeZone })}
              label="Time zone of the property"
              disabled={readOnly || saving}
              className="w-full"
            />
          </Field>
          <Field
            label="Review link"
            hint="Your Google or Tripadvisor review page. It becomes the button under the thank you; a new link is approved by Meta again."
            error={problems.reviewLink}
          >
            <Input
              type="url"
              value={form.reviewLink}
              onChange={(e) => set({ reviewLink: e.target.value })}
              placeholder="https://g.page/r/…/review"
              maxLength={500}
              disabled={readOnly || saving}
            />
          </Field>
        </div>

        <div className="mt-5 space-y-2 border-t border-app-border! pt-4">
          <p className="text-xs text-app-text-muted">
            Switch these on only if your guests agree to WhatsApp messages about their booking.
          </p>
          <PaymentNote />
        </div>
      </SettingsCard>

      {data.recent.last.length > 0 && (
        <SettingsCard title="Last messages" description={`In 30 days: ${data.recent.sent30} sent, ${data.recent.failed30} not sent`}>
          <ul className="divide-y divide-app-border">
            {data.recent.last.map((send) => {
              const result = resultOf(send);
              return (
                <li key={`${send.kind}-${send.bookingId}-${send.at}`} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-2.5 text-sm">
                  <span className="min-w-0 flex-1 basis-48">
                    <span className="font-medium text-app-text">{result.title}</span>
                    <span className="text-app-text-muted"> · booking {send.bookingId}</span>
                    {send.reason && <span className="block text-xs text-app-text-muted">{send.reason}</span>}
                  </span>
                  <span className="text-xs text-app-text-muted">{when(send.at, data.timeZone)}</span>
                  <Badge tone={result.tone}>{result.label}</Badge>
                </li>
              );
            })}
          </ul>
        </SettingsCard>
      )}
    </div>
  );
};

export default GuestMessages;
