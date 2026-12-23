import { zodResolver } from "@hookform/resolvers/zod";
import { ArrowLeft, Send, Sparkles } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { FormProvider, useForm } from "react-hook-form";
import Button from "../../../../components/ui/Button";
import Icon from "../../../../components/ui/Icon";
import IconButton from "../../../../components/ui/IconButton";
import { useConfirm } from "../../../../context/ConfirmContext";
import { useToast } from "../../../../context/ToastContext";
import { templateSchema } from "../../../../schema/templateSchema";
import {
  createWhatsAppMessageTemplate,
  updateWhatsAppMessageTemplate,
} from "../../../../redux/api/whatsappBusinessApi";
import AiTemplateDialog from "./AiTemplateDialog";
import CarouselCards from "./CarouselCards";
import TemplateButtons from "./TemplateButtons";
import TemplateContent from "./TemplateContent";
import TemplateHeader from "./TemplateHeader";
import TemplatePreview from "./TemplatePreview";
import {
  buttonsProblem,
  carouselProblem,
  extractVariables,
  mediaProblem,
  normalizeTemplate,
  toMetaButtons,
} from "./templateUtils";

const toDefaults = (template) => ({
  name: template?.name || "",
  language: template?.language || "en_US",
  category: template?.category || "UTILITY",
  headerType: template?.headerType || "NONE",
  header: template?.header || "",
  headerImage: template?.headerImage || null,
  headerVideo: template?.headerVideo || null,
  templateType: template?.templateType || "STANDARD",
  cardMediaType: template?.cardMediaType || "IMAGE",
  cards: template?.cards || [],
  body: template?.body || "",
  footer: template?.footer || "",
  headerVariables: template?.headerVariables || [],
  bodyVariables: template?.bodyVariables || [],
  buttons: template?.buttons || [],
});

// Meta's error for a rejected template, in words a user can act on
const metaMessage = (response, fallback) =>
  response?.error?.error?.error_user_msg ||
  response?.metaError?.error?.error_user_msg ||
  response?.error?.error?.message ||
  response?.responseMessage ||
  fallback;

// Create a template (blank, from the library or written by AI) or edit one, with
// a live preview. Templates go to Meta for approval when submitted.
// aiCheck: for an AI draft, the numbers in it the user did not give the AI.
const CreateTemplate = ({ initialData = null, mode = "create", aiCheck = null, onClose, onSaved }) => {
  const { showToast } = useToast();
  const { confirm } = useConfirm();
  const [loading, setLoading] = useState(false);
  const [aiOpen, setAiOpen] = useState(false);
  // the numbers to check in an AI draft (from the page, or written here)
  const [aiNote, setAiNote] = useState(aiCheck);
  useEffect(() => setAiNote(aiCheck), [aiCheck]);
  const isEdit = mode === "edit";

  const template = useMemo(() => normalizeTemplate(initialData), [initialData]);
  const methods = useForm({
    resolver: zodResolver(templateSchema),
    defaultValues: toDefaults(template),
  });
  const { handleSubmit, watch, setValue, getValues, reset, formState } = methods;

  // a new template picked from the library refills the form
  useEffect(() => reset(toDefaults(template)), [template, reset]);

  const header = watch("header");
  const body = watch("body");
  const headerType = watch("headerType");
  const isCarousel = watch("templateType") === "CAROUSEL";
  const cardMediaType = watch("cardMediaType") || "IMAGE";

  // one example per variable, keeping the ones already typed
  useEffect(() => {
    const fit = (name, text) => {
      const current = getValues(name) || [];
      setValue(name, extractVariables(text).map((_, i) => current[i] || ""));
    };
    fit("headerVariables", header);
    fit("bodyVariables", body);
  }, [header, body, getValues, setValue]);

  const cards = watch("cards") || [];
  const components = isCarousel
    ? [
        { type: "BODY", text: body },
        {
          type: "CAROUSEL",
          cards: cards.map((card) => ({
            components: [
              { type: "HEADER", format: cardMediaType, file: card.media },
              { type: "BODY", text: card.body },
              { type: "BUTTONS", buttons: card.buttons || [] },
            ],
          })),
        },
      ]
    : [
        headerType === "TEXT" && { type: "HEADER", format: "TEXT", text: header },
        headerType === "IMAGE" && { type: "HEADER", format: "IMAGE", file: watch("headerImage") },
        headerType === "VIDEO" && { type: "HEADER", format: "VIDEO", file: watch("headerVideo") },
        { type: "BODY", text: body },
        { type: "FOOTER", text: watch("footer") },
        { type: "BUTTONS", buttons: watch("buttons") || [] },
      ].filter(Boolean);

  // an AI draft of the chosen type fills the form; what was typed is replaced
  const takeAiDraft = async ({ draft, checkNumbers }) => {
    setAiOpen(false);
    if (
      formState.isDirty &&
      !(await confirm("The AI draft replaces what you have written in this form.", {
        title: "Use the AI draft",
        confirmText: "Replace",
        variant: "primary",
      }))
    ) {
      return;
    }
    // a name already typed is kept
    const name = getValues("name") || draft.name;
    reset(toDefaults(normalizeTemplate({ ...draft, name })));
    setAiNote(checkNumbers || []);
  };

  const onSubmit = async (form) => {
    const carousel = form.templateType === "CAROUSEL";
    // a carousel is always Marketing (Meta allows nothing else)
    const data = { ...form, category: carousel ? "MARKETING" : form.category || getValues("category") || "UTILITY" };
    const headerFile = data.headerType === "VIDEO" ? data.headerVideo : data.headerImage;
    const problem =
      (carousel
        ? carouselProblem({ category: data.category, cards: data.cards, cardMediaType: data.cardMediaType })
        : buttonsProblem(data.buttons) ||
          (data.headerType === "IMAGE" && !data.headerImage && "Add a header image or choose another header.") ||
          (data.headerType === "VIDEO" && !data.headerVideo && "Add a header video or choose another header.") ||
          (["IMAGE", "VIDEO"].includes(data.headerType) && headerFile instanceof File &&
            mediaProblem(data.headerType, headerFile))) ||
      ([...(carousel ? [] : data.headerVariables), ...data.bodyVariables].some((v) => !v?.trim()) &&
        "Add an example for every variable.");
    if (problem) {
      showToast({ message: problem, type: "error" });
      return;
    }

    setLoading(true);
    try {
      const formData = new FormData();
      formData.append("name", data.name);
      formData.append("language", data.language);
      formData.append("category", data.category);
      formData.append("templateType", carousel ? "CAROUSEL" : "STANDARD");
      formData.append("body", data.body);
      formData.append("bodyVariables", JSON.stringify(data.bodyVariables || []));
      if (carousel) {
        // card text and buttons as JSON; each card's file as `cardMedia`, in card order
        formData.append(
          "cards",
          JSON.stringify(
            data.cards.map((card) => ({
              mediaType: data.cardMediaType,
              body: card.body.trim(),
              buttons: toMetaButtons(card.buttons),
            })),
          ),
        );
        data.cards.forEach((card) => formData.append("cardMedia", card.media));
      } else {
        formData.append("headerType", data.headerType);
        formData.append("header", data.header || "");
        formData.append("footer", data.footer || "");
        formData.append("headerVariables", JSON.stringify(data.headerVariables || []));
        formData.append("buttons", JSON.stringify(toMetaButtons(data.buttons)));
        if (["IMAGE", "VIDEO"].includes(data.headerType) && headerFile instanceof File) {
          formData.append("file", headerFile);
        }
      }

      const response = isEdit
        ? await updateWhatsAppMessageTemplate(formData, initialData?.id)
        : await createWhatsAppMessageTemplate(formData);

      if (!response?.success) {
        throw new Error(metaMessage(response, "Meta did not accept this template."));
      }

      showToast({
        message: isEdit
          ? "Changes sent to Meta for review"
          : "Template sent to Meta for approval",
      });
      reset(toDefaults(null));
      onSaved?.();
    } catch (error) {
      showToast({ message: error?.message || "Could not save the template.", type: "error" });
    } finally {
      setLoading(false);
    }
  };

  return (
    <FormProvider {...methods}>
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
        <div className="flex flex-wrap items-center gap-3">
          {onClose && (isEdit || initialData) && (
            <IconButton icon={ArrowLeft} label="Back" onClick={onClose} />
          )}
          <div className="min-w-0 flex-1">
            <h2 className="text-base font-semibold text-app-text">
              {isEdit ? `Edit ${initialData?.name}` : "Create a message template"}
            </h2>
            <p className="text-xs text-app-text-muted">
              Templates start conversations with guests. Meta usually reviews them within
              a few minutes.
            </p>
          </div>
          {!isEdit && (
            <Button variant="secondary" icon={Sparkles} onClick={() => setAiOpen(true)} disabled={loading}>
              Create with AI
            </Button>
          )}
        </div>

        {aiNote && (
          <div role="status" className="flex items-start gap-3 rounded-xl border border-blue-500/30! bg-blue-500/5 p-3 text-sm">
            <Icon icon={Sparkles} className="mt-0.5 shrink-0 text-blue-600 dark:text-blue-400" />
            <p className="min-w-0 text-app-text">
              <span className="font-medium">Written by AI.</span> Check every detail, and fill in
              any empty link or phone number, before you submit it.
              {isCarousel && " Then add each card's image or video."}
              {aiNote.length > 0 && (
                <span className="mt-1 block font-medium text-amber-600 dark:text-amber-400">
                  Not in your description, please check: {aiNote.join(", ")}
                </span>
              )}
            </p>
          </div>
        )}

        <div className="grid items-start gap-4 lg:grid-cols-[1fr_22rem]">
          <div className="min-w-0 space-y-4">
            <TemplateHeader mode={mode} />
            <TemplateContent />
            {isCarousel ? <CarouselCards /> : <TemplateButtons />}

            <div className="flex justify-end gap-2">
              {onClose && (isEdit || initialData) && (
                <Button variant="secondary" onClick={onClose} disabled={loading}>
                  Cancel
                </Button>
              )}
              <Button type="submit" icon={Send} loading={loading}>
                {isEdit ? "Submit changes" : "Submit for approval"}
              </Button>
            </div>
          </div>

          <div className="lg:sticky lg:top-2">
            <p className="mb-2 text-xs font-medium uppercase tracking-wide text-app-text-muted">
              Preview
            </p>
            <TemplatePreview
              components={components}
              headerVariables={watch("headerVariables")}
              bodyVariables={watch("bodyVariables")}
            />
          </div>
        </div>
      </form>
      {!isEdit && (
        <AiTemplateDialog
          open={aiOpen}
          onClose={() => setAiOpen(false)}
          onDraft={takeAiDraft}
          templateType={isCarousel ? "CAROUSEL" : "STANDARD"}
          allowTypeSwitch
        />
      )}
    </FormProvider>
  );
};

export default CreateTemplate;
