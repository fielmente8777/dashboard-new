import { Bot } from "lucide-react";
import { useEffect, useState } from "react";
import Button from "../../../../components/ui/Button";
import Card from "../../../../components/ui/Card";
import DatePicker from "../../../../components/ui/DatePicker";
import { Field } from "../../../../components/ui/Field";
import Segmented from "../../../../components/ui/Segmented";
import Switch from "../../../../components/ui/Switch";
import { useToast } from "../../../../context/ToastContext";
import { updateAutoMessageConfig } from "../../../../redux/api/whatsappBusinessApi";

// "HH:mm" -> "9:30 AM"
const formatTime = (time) => {
  if (!time) return "--:--";
  const [hours, minutes] = time.split(":").map(Number);
  const date = new Date();
  date.setHours(hours, minutes, 0, 0);
  return date.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
};

const HOURS = [
  { value: "all-day", label: "24 hours" },
  { value: "custom", label: "Set hours" },
];

// The same start and end means all day; an end before the start runs past midnight.
const ALL_DAY = { from: "00:00", to: "00:00" };
const DEFAULT_HOURS = { from: "09:00", to: "18:00" };

// When the AI answers WhatsApp messages on its own.
const AIConfigurationCard = ({ ai, phoneNumber }) => {
  const { showToast } = useToast();
  const [enabled, setEnabled] = useState(false);
  const [hours, setHours] = useState("custom");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setEnabled(Boolean(ai?.enabled));
    const { from: start, to: end } = ai?.duration || {};
    const allDay = Boolean(start) && start === end;
    setHours(allDay ? "all-day" : "custom");
    setFrom(allDay ? DEFAULT_HOURS.from : start || "");
    setTo(allDay ? DEFAULT_HOURS.to : end || "");
  }, [ai]);

  const save = async () => {
    if (enabled && hours === "custom" && (!from || !to)) {
      showToast({ message: "Choose when the AI should start and stop.", type: "error" });
      return;
    }

    setSaving(true);
    try {
      const res = await updateAutoMessageConfig({
        phoneNumberId: phoneNumber?.id,
        ai: {
          enabled,
          duration: hours === "all-day" ? ALL_DAY : { from: from || null, to: to || null },
          timezone: "Asia/Kolkata",
        },
      });
      if (!res?.success) throw new Error(res?.responseMessage);
      showToast({ message: res.responseMessage || "AI settings saved" });
    } catch (error) {
      showToast({
        message: error?.message || "Could not save the AI settings.",
        type: "error",
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <Card
      title={
        <span className="flex items-center gap-2">
          <Bot className="size-4 text-app-text-muted" />
          AI replies
        </span>
      }
      description="Let the AI answer guests on WhatsApp during the hours you choose."
      actions={<Switch label="AI replies" checked={enabled} onChange={setEnabled} />}
    >
      {enabled ? (
        <div className="space-y-3">
          <Segmented label="AI hours" options={HOURS} value={hours} onChange={setHours} />
          {hours === "custom" && (
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="From" as="div">
                <DatePicker mode="time" aria-label="From" value={from} onChange={setFrom} />
              </Field>
              <Field label="To" as="div">
                <DatePicker mode="time" aria-label="To" value={to} onChange={setTo} />
              </Field>
            </div>
          )}
          {hours === "all-day" || (from && from === to) ? (
            <p className="text-xs text-app-text-muted">
              The AI replies{" "}
              <span className="font-medium text-app-text">24 hours a day, every day</span>.
            </p>
          ) : (
            <p className="text-xs text-app-text-muted">
              The AI replies every day from{" "}
              <span className="font-medium text-app-text">{formatTime(from)}</span> to{" "}
              <span className="font-medium text-app-text">{formatTime(to)}</span>
              {from && to && from > to ? " the next day" : ""} (India time).
            </p>
          )}
        </div>
      ) : (
        <p className="text-sm text-app-text-muted">
          AI replies are off. Your team answers every message.
        </p>
      )}

      <div className="mt-4 flex justify-end">
        <Button onClick={save} loading={saving}>
          Save
        </Button>
      </div>
    </Card>
  );
};

export default AIConfigurationCard;
