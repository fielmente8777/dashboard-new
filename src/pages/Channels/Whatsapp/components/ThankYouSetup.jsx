import { MessageCircleHeart } from "lucide-react";
import { useEffect, useState } from "react";
import Button from "../../../../components/ui/Button";
import { Field, Input } from "../../../../components/ui/Field";
import Icon from "../../../../components/ui/Icon";
import { useToast } from "../../../../context/ToastContext";
import { createWhatsAppMessageTemplate, updateAutoMessageConfig } from "../../../../redux/api/whatsappBusinessApi";
import { isViewerSession } from "../../../../utils/session";
import { findThankYou, startingName, thanksNobody, toSaved, withThankYou } from "./autoReplies";
import TemplatePreview from "./TemplatePreview";
import PaymentNote from "./PaymentNote";
import { thankYouFor } from "./templateLibraryData";
import { metaMessage, toMetaButtons, uniqueTemplateName } from "./templateUtils";

const MAX_NAME = 60;

// The thank-you as WhatsApp will list it, until the list is loaded again
const asListed = (draft) => ({
  id: draft.name,
  name: draft.name,
  language: "en_US",
  category: draft.category,
  status: "PENDING",
  components: [
    { type: "BODY", text: draft.body, example: { body_text: [draft.bodyVariables] } },
    { type: "BUTTONS", buttons: draft.buttons },
  ],
});

// One step for a client who thanks no new lead yet (every newly connected number):
// check the name, and the message is sent to WhatsApp for approval and switched on
// for every lead source. Nothing is shown once any lead source has its message.
//   onTemplate(template)      the message was made      onSaved(autoMessage)
const ThankYouSetup = ({
  autoMessage,
  templates = [],
  templatesLoaded,
  phoneNumberId,
  notification,
  propertyName,
  displayName,
  onTemplate,
  onSaved,
  className = "",
}) => {
  const { showToast } = useToast();
  const [name, setName] = useState(() => startingName(propertyName, displayName));
  const [saving, setSaving] = useState(false);

  // another property was opened
  useEffect(() => setName(startingName(propertyName, displayName)), [propertyName, displayName]);

  if (!templatesLoaded || !phoneNumberId || isViewerSession() || !thanksNobody(autoMessage)) return null;

  const existing = findThankYou(templates);
  const draft = thankYouFor(name);
  const shown = existing || asListed(draft);

  const create = async () => {
    const made = { ...draft, name: uniqueTemplateName(draft.name, templates.map((item) => item.name)) };
    const formData = new FormData();
    formData.append("name", made.name);
    formData.append("language", "en_US");
    formData.append("category", made.category);
    formData.append("templateType", "STANDARD");
    formData.append("headerType", "NONE");
    formData.append("header", "");
    formData.append("footer", "");
    formData.append("body", made.body);
    formData.append("bodyVariables", JSON.stringify(made.bodyVariables));
    formData.append("headerVariables", "[]");
    formData.append("buttons", JSON.stringify(toMetaButtons(made.buttons)));
    const response = await createWhatsAppMessageTemplate(formData);
    if (!response?.success) throw new Error(metaMessage(response, "WhatsApp did not accept the message."));
    return asListed(made);
  };

  const turnOn = async () => {
    setSaving(true);
    try {
      let template = existing;
      if (!template) {
        template = await create();
        // kept even if the next step fails, so trying again does not make a second one
        onTemplate?.(template);
      }
      const saved = toSaved(withThankYou(autoMessage, template), [...templates, template]);
      const response = await updateAutoMessageConfig({
        phoneNumberId,
        autoMessage: saved,
        notification: { enable: notification?.enable ?? false },
      });
      if (!response?.success) throw new Error(response?.responseMessage || "Could not turn it on. Please try again.");
      showToast({
        message:
          template.status === "PENDING"
            ? "Turned on. It starts as soon as WhatsApp approves the message."
            : "Turned on for every new lead.",
        type: "success",
      });
      onSaved?.(saved);
    } catch (error) {
      showToast({ message: error?.message || "Could not turn it on. Please try again.", type: "error" });
    } finally {
      setSaving(false);
    }
  };

  return (
    <section
      aria-labelledby="thank-you-setup"
      className={`rounded-xl border border-emerald-500/40! bg-app-surface p-4 sm:p-5 ${className}`}
    >
      <div className="grid gap-5 md:grid-cols-[minmax(0,1fr)_minmax(0,20rem)]">
        <div className="space-y-4">
          <div className="flex items-start gap-3">
            <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-300">
              <Icon icon={MessageCircleHeart} size="lg" />
            </span>
            <div className="min-w-0">
              <h3 id="thank-you-setup" className="text-sm font-semibold text-app-text">
                Thank every new lead on WhatsApp
              </h3>
              <p className="mt-0.5 text-sm text-app-text-muted">
                A new lead from Meta, Google, your website or Eazbot gets this message straight away, so the chat is
                already started when your team replies.
              </p>
            </div>
          </div>

          {!existing && (
            <Field label="Name guests see" hint="Check the spelling. It becomes part of the message.">
              <Input value={name} maxLength={MAX_NAME} onChange={(event) => setName(event.target.value)} />
            </Field>
          )}

          <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
            <Button onClick={turnOn} loading={saving} disabled={!existing && !name.trim()}>
              Turn on for every new lead
            </Button>
            <p className="min-w-0 flex-1 basis-56 text-xs text-app-text-muted">
              Each message uses your WhatsApp balance. Older leads get nothing. Change it any time in Auto replies.
            </p>
          </div>
          <PaymentNote />
        </div>
        <div aria-label="What the guest receives">
          <TemplatePreview components={shown.components} bodyVariables={["Rohit"]} />
        </div>
      </div>
    </section>
  );
};

export default ThankYouSetup;
