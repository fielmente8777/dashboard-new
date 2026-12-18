import { Sparkles } from "lucide-react";
import { useState } from "react";
import AiPausedNotice from "../../../../components/AiCredits/AiPausedNotice";
import { newIdempotencyKey } from "../../../../components/AiCredits/aiCredits";
import { useAiAccess } from "../../../../components/AiCredits/useAiAccess";
import Button from "../../../../components/ui/Button";
import Dialog from "../../../../components/ui/Dialog";
import { Field, FieldError, Textarea } from "../../../../components/ui/Field";
import SelectMenu from "../../../../components/ui/SelectMenu";
import { getApiErrorMessage } from "../../../../redux/api/baseApi";
import { useGenerateWhatsAppTemplateMutation } from "../../../../redux/api/whatsappBusinessApi";
import { selectedHid } from "../../../../redux/request";
import { isAiCreditsBlock } from "../../../../utils/aiCreditsEvents";
import { CATEGORIES, LANGUAGES } from "./templateUtils";

const MIN_LENGTH = 10;
const MAX_LENGTH = 1000;

// one-time password templates have fixed wording, so AI does not write them
const AI_CATEGORIES = [
  { value: "", label: "Automatic" },
  ...CATEGORIES.filter((c) => c.value !== "AUTHENTICATION"),
];
const TONES = [
  { value: "friendly", label: "Friendly" },
  { value: "professional", label: "Professional" },
  { value: "luxurious", label: "Luxurious" },
  { value: "playful", label: "Playful" },
];
const IDEAS = [
  { label: "Booking confirmed", text: "Confirm a guest's booking with their name, check-in and check-out dates and booking number." },
  { label: "Weekend offer", text: "Weekend offer: 20% off rooms on direct bookings. Add a button to our website." },
  { label: "Before arrival", text: "Message the day before check-in asking what time the guest will arrive, with quick reply buttons." },
  { label: "Ask for a review", text: "Thank the guest after check-out and ask them to share a review of their stay." },
];

// Describe a message in plain words; AI writes the template.
// onDraft({ draft, checkNumbers }) gets it to check and submit.
const AiTemplateDialog = ({ open, onClose, onDraft }) => {
  const access = useAiAccess();
  const [generate, { isLoading }] = useGenerateWhatsAppTemplateMutation();
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState("");
  const [language, setLanguage] = useState("en_US");
  const [tone, setTone] = useState("friendly");
  const [error, setError] = useState("");

  const ready = description.trim().length >= MIN_LENGTH;

  // the request is already paid for: wait for its answer
  const close = () => {
    if (!isLoading) onClose();
  };

  const submit = async () => {
    if (!ready || isLoading) return;
    setError("");
    try {
      const result = await generate({
        hid: selectedHid(),
        description: description.trim(),
        category,
        language,
        tone,
        requestId: newIdempotencyKey(),
      }).unwrap();
      setDescription("");
      onDraft(result);
    } catch (err) {
      // no credits: the dashboard already shows its own notice
      if (!isAiCreditsBlock(err?.status, err?.data)) {
        setError(getApiErrorMessage(err, "Could not write the template. Try again."));
      }
    }
  };

  return (
    <Dialog
      open={open}
      title="Create a template with AI"
      description="Describe the message. You check it before anything is sent to Meta."
      onClose={close}
      sheetOnPhone
      footer={
        <>
          <Button variant="secondary" onClick={close} disabled={isLoading}>
            Cancel
          </Button>
          <Button icon={Sparkles} onClick={submit} loading={isLoading} disabled={!ready || access.paused}>
            {isLoading ? "Writing…" : "Write template"}
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <AiPausedNotice access={access} feature="AI templates" />

        <Field
          label={
            <span className="flex items-center justify-between">
              What should the message say?
              <span>
                {description.length}/{MAX_LENGTH}
              </span>
            </span>
          }
          hint="English, Hindi or Hinglish. Include prices, dates, links and phone numbers: AI won't make them up."
        >
          <Textarea
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            rows={5}
            maxLength={MAX_LENGTH}
            disabled={isLoading}
            placeholder="e.g. Diwali offer, 20% off all rooms, book before 5 November at https://yourhotel.com"
          />
        </Field>

        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Ideas">
          {IDEAS.map((idea) => (
            <button
              key={idea.label}
              type="button"
              disabled={isLoading}
              onClick={() => setDescription(idea.text)}
              className="rounded-full border border-app-border! px-3 py-1 text-xs text-app-text-muted transition-colors hover:bg-app-surface-secondary hover:text-app-text disabled:opacity-50"
            >
              {idea.label}
            </button>
          ))}
        </div>

        <div className="grid gap-3 sm:grid-cols-3">
          <Field as="div" label="Category">
            <SelectMenu label="Category" options={AI_CATEGORIES} value={category} onChange={setCategory} disabled={isLoading} className="w-full" />
          </Field>
          <Field as="div" label="Language">
            <SelectMenu label="Language" options={LANGUAGES} value={language} onChange={setLanguage} disabled={isLoading} className="w-full" />
          </Field>
          <Field as="div" label="Tone">
            <SelectMenu label="Tone" options={TONES} value={tone} onChange={setTone} disabled={isLoading} className="w-full" />
          </Field>
        </div>

        <FieldError>{error}</FieldError>
        <p className="text-xs text-app-text-faint">Uses your AI credits. See the cost under Credits & Wallet.</p>
      </div>
    </Dialog>
  );
};

export default AiTemplateDialog;
