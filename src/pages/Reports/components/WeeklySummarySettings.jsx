import { BellRing, CalendarCheck, Mail, MessageCircle, Send } from "lucide-react";
import { useEffect, useState } from "react";
import Button from "../../../components/ui/Button";
import { Field } from "../../../components/ui/Field";
import Icon from "../../../components/ui/Icon";
import SettingsCard from "../../../components/ui/SettingsCard";
import { ErrorState, Skeleton } from "../../../components/ui/States";
import Switch from "../../../components/ui/Switch";
import TagInput from "../../../components/ui/TagInput";
import { useToast } from "../../../context/ToastContext";
import { getApiErrorMessage } from "../../../redux/api/baseApi";
import {
  useGetWeeklySummaryPreviewQuery,
  useGetWeeklySummarySettingsQuery,
  useSaveWeeklySummarySettingsMutation,
  useSendWeeklySummaryTestMutation,
} from "../../../redux/api/weeklySummaryApi";

const same = (a, b) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);
const EMAIL_RE = /^[^\s@<>()]+@[^\s@<>()]+\.[^\s@<>()]+$/;
const isPhone = (value) => value.replace(/\D/g, "").length >= 10;
const listOrNull = (list) => (list.length ? list : null);

const CHANNELS = [
  { key: "email", icon: Mail, label: "Email" },
  { key: "whatsapp", icon: MessageCircle, label: "WhatsApp" },
  { key: "app", icon: BellRing, label: "Dashboard bell and mobile app" },
];

// One way it goes out: its switch, and who gets it
const ChannelRow = ({ icon, label, checked, onChange, disabled, children }) => (
  <div className="py-4 first:pt-0 last:pb-0">
    <div className="flex items-center gap-3">
      <Icon icon={icon} size="sm" className="text-app-text-muted" />
      <span className="min-w-0 flex-1 text-sm font-medium text-app-text">{label}</span>
      <Switch label={label} checked={checked} onChange={onChange} disabled={disabled} />
    </div>
    {checked && children && <div className="mt-3 sm:pl-7">{children}</div>}
  </div>
);

// Last week's email as it would go out now
const Preview = ({ hid }) => {
  const { showToast } = useToast();
  const query = useGetWeeklySummaryPreviewQuery(hid, { skip: !hid });
  const [sendTest, { isLoading: sending }] = useSendWeeklySummaryTestMutation();

  const test = async () => {
    try {
      const sent = await sendTest(hid).unwrap();
      showToast({ message: `Test sent to ${sent?.to || "your email"}`, type: "success" });
    } catch (error) {
      showToast({ message: getApiErrorMessage(error, "Could not send the test."), type: "error" });
    }
  };

  return (
    <SettingsCard
      title="Preview"
      description={query.currentData?.subject || "Last week's summary, as it would go out."}
      actions={
        <Button variant="secondary" size="sm" icon={Send} onClick={test} loading={sending} disabled={!query.currentData}>
          Email me this
        </Button>
      }
    >
      {query.isFetching && !query.currentData ? (
        <Skeleton className="h-96" />
      ) : query.isError ? (
        <ErrorState message="Couldn't load the preview." onRetry={query.refetch} />
      ) : (
        // no scripts, no forms, no access to the dashboard: it holds text guests typed
        <iframe
          title="Weekly summary preview"
          sandbox="allow-popups"
          srcDoc={(query.currentData?.html || "").replace("<head>", '<head><base target="_blank">')}
          className="h-[640px] w-full rounded-lg border border-app-border! bg-white"
        />
      )}
    </SettingsCard>
  );
};

// The weekly lead summary: on Monday morning last week's leads, and those still waiting for a
// call, a note or a follow-up, go to the hotel. Empty lists mean the people who get the lead
// alerts: hotel email and account holder, hotel phone and second phone.
const WeeklySummarySettings = ({ hid }) => {
  const { showToast } = useToast();
  const query = useGetWeeklySummarySettingsQuery(hid, { skip: !hid });
  const [save, { isLoading: saving }] = useSaveWeeklySummarySettingsMutation();
  const saved = query.data?.settings;
  const defaults = query.data?.defaults;
  const [form, setForm] = useState(null);

  useEffect(() => {
    if (saved) setForm({ enabled: saved.enabled, channels: saved.channels, emails: saved.emails ?? [], phones: saved.phones ?? [] });
  }, [saved]);

  if (query.isError) return <ErrorState message="Couldn't load the weekly summary settings." onRetry={query.refetch} />;
  if (!form) return <Skeleton className="h-72" />;

  const body = { enabled: form.enabled, channels: form.channels, emails: listOrNull(form.emails), phones: listOrNull(form.phones) };
  const dirty = Object.keys(body).some((key) => !same(body[key], saved[key]));
  const badEmails = form.emails.filter((e) => !EMAIL_RE.test(e));
  const badPhones = form.phones.filter((p) => !isPhone(p));
  const setChannel = (key, on) => setForm({ ...form, channels: { ...form.channels, [key]: on } });

  const submit = async () => {
    try {
      await save({ hid, ...body }).unwrap();
      showToast({ message: "Weekly summary settings saved", type: "success" });
    } catch (error) {
      showToast({ message: getApiErrorMessage(error, "Could not save the settings."), type: "error" });
    }
  };

  const recipients = {
    email: (
      <Field
        as="div"
        label="Email to"
        error={badEmails.length ? `Not an email address: ${badEmails.join(", ")}` : null}
        hint={form.emails.length ? "Up to 10 addresses." : `Empty: ${defaults?.emails?.join(", ") || "no email address saved for this hotel yet"}`}
      >
        <TagInput suggest="email" value={form.emails} onChange={(emails) => setForm({ ...form, emails: emails.slice(0, 10) })} placeholder={defaults?.emails?.[0] || "name@hotel.com"} />
      </Field>
    ),
    whatsapp: (
      <Field
        as="div"
        label="WhatsApp to"
        error={badPhones.length ? `Not a full phone number: ${badPhones.join(", ")}` : null}
        hint={
          form.phones.length
            ? "Up to 5 numbers, with the country code."
            : `Empty: ${defaults?.phones?.map((p) => `+${p}`).join(", ") || "no phone number saved for this hotel yet"}`
        }
      >
        <TagInput suggest="phone" value={form.phones} onChange={(phones) => setForm({ ...form, phones: phones.slice(0, 5) })} placeholder="+91 98765 43210" />
      </Field>
    ),
    app: <p className="text-xs text-app-text-faint">Everyone on your team. Each person can mute it in their notification settings.</p>,
  };

  return (
    <div className="space-y-4">
      <SettingsCard
        icon={CalendarCheck}
        title="Weekly lead summary"
        description="Every Monday morning: last week's leads, and the ones still waiting for a call, a note or a follow-up."
        actions={<Switch label="Send the weekly lead summary" checked={form.enabled} onChange={(enabled) => setForm({ ...form, enabled })} />}
        footer={
          <>
            <span>Sent while the subscription is active. A week with nothing to report is skipped.</span>
            <Button onClick={submit} loading={saving} disabled={!dirty || badEmails.length > 0 || badPhones.length > 0}>
              Save
            </Button>
          </>
        }
      >
        <div className={`divide-y divide-app-border ${form.enabled ? "" : "opacity-60"}`}>
          {CHANNELS.map(({ key, icon, label }) => (
            <ChannelRow key={key} icon={icon} label={label} checked={form.channels[key]} onChange={(on) => setChannel(key, on)} disabled={!form.enabled}>
              {recipients[key]}
            </ChannelRow>
          ))}
        </div>
      </SettingsCard>
      <Preview hid={hid} />
    </div>
  );
};

export default WeeklySummarySettings;
