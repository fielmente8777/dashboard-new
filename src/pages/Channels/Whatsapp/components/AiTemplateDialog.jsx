import { Coins, GalleryHorizontalEnd, ImagePlus, Info, Lightbulb, MessageSquareText, Plus, Sparkles, X } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import AiPausedNotice from "../../../../components/AiCredits/AiPausedNotice";
import { newIdempotencyKey } from "../../../../components/AiCredits/aiCredits";
import { useAiAccess } from "../../../../components/AiCredits/useAiAccess";
import Button from "../../../../components/ui/Button";
import ChoiceMark from "../../../../components/ui/ChoiceMark";
import Dialog from "../../../../components/ui/Dialog";
import Icon from "../../../../components/ui/Icon";
import { Field, FieldError } from "../../../../components/ui/Field";
import Segmented from "../../../../components/ui/Segmented";
import SelectMenu from "../../../../components/ui/SelectMenu";
import { getApiErrorMessage } from "../../../../redux/api/baseApi";
import { useGenerateWhatsAppTemplateMutation } from "../../../../redux/api/whatsappBusinessApi";
import { selectedHid } from "../../../../redux/request";
import { isAiCreditsBlock } from "../../../../utils/aiCreditsEvents";
import MediaPicker from "./MediaPicker";
import { CAROUSEL, CATEGORIES, LANGUAGES } from "./templateUtils";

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
// the two kinds of template, as picture cards
const TYPE_CARDS = [
  { value: "STANDARD", label: "Standard", icon: MessageSquareText, hint: "One message, optional image and buttons" },
  { value: "CAROUSEL", label: "Carousel", icon: GalleryHorizontalEnd, hint: "2–10 cards guests swipe through" },
];
// what Meta takes for an image header
const IMAGE_TYPES = ["image/jpeg", "image/png"];
const IMAGE_MAX = 5 * 1024 * 1024;

// carousels: how many cards (auto = one per point the hotel lists)
const CARD_COUNTS = [
  { value: "", label: "One per point" },
  ...Array.from({ length: CAROUSEL.maxCards - CAROUSEL.minCards + 1 }, (_, i) => ({
    value: String(i + CAROUSEL.minCards),
    label: `${i + CAROUSEL.minCards} cards`,
  })),
];
const CARD_MEDIA = [
  { value: "IMAGE", label: "Images" },
  { value: "VIDEO", label: "Videos" },
];

const CAROUSEL_IDEAS = [
  {
    label: "Festive packages",
    text: "Christmas & New Year packages, one card each:\n- Christmas Eve 24 Dec: bonfire, plum cake, festive dinner\n- New Year's Eve 31 Dec: DJ night, fireworks, midnight countdown\n- 2-night stay with all meals included\nButtons: Book now (https://yourhotel.com/offers) and More info",
  },
  {
    label: "Room types",
    text: "Show our rooms, one card each:\n- Deluxe room: garden view, king bed\n- Suite: living area and balcony\n- Cottage: private sit-out with mountain view\nButtons: Book now (https://yourhotel.com/rooms) and Call us (+91 98765 43210)",
  },
  {
    label: "Experiences",
    text: "Things to do during your stay, one card each: guided sunrise trek, spa and massage, bonfire evenings, local food tasting. Quick reply button: I'm interested",
  },
  {
    label: "Weekend getaways",
    text: "Weekend packages: Couple getaway with candlelight dinner, Family weekend with kids' activities, Workcation with fast Wi-Fi and long-stay discount. Button: Book now (https://yourhotel.com)",
  },
];

const IDEAS = [
  { label: "Booking confirmed", text: "Confirm a guest's booking with their name, check-in and check-out dates and booking number." },
  { label: "Weekend offer", text: "Weekend offer: 20% off rooms on direct bookings. Add a button to our website." },
  { label: "Before arrival", text: "Message the day before check-in asking what time the guest will arrive, with quick reply buttons." },
  { label: "Ask for a review", text: "Thank the guest after check-out and ask them to share a review of their stay." },
];

// Describe a message in plain words; AI writes the template.
// onDraft({ draft, checkNumbers }) gets it to check and submit.
// templateType: what to write first: STANDARD, or CAROUSEL for a main message
// plus cards. allowTypeSwitch (Create template) lets the hotel switch between
// them here; without it (My templates) only standard templates are written.
const AiTemplateDialog = ({ open, onClose, onDraft, templateType: initialType = "STANDARD", allowTypeSwitch = false }) => {
  const [templateType, setTemplateType] = useState(initialType);
  // each time it opens, it starts on the page's current type
  useEffect(() => {
    if (open) setTemplateType(initialType);
  }, [open, initialType]);
  const access = useAiAccess();
  const [generate, { isLoading }] = useGenerateWhatsAppTemplateMutation();
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState("");
  const [language, setLanguage] = useState("en_US");
  const [tone, setTone] = useState("friendly");
  const [withImage, setWithImage] = useState(false);
  const [cardCount, setCardCount] = useState("");
  const [cardMediaType, setCardMediaType] = useState("IMAGE");
  // optional: each card's image or video, in card order (AI never sees them)
  const [cardMedia, setCardMedia] = useState([null, null]);
  const pickedMedia = cardMedia.filter(Boolean).length;

  // a chosen number of cards gets that many upload boxes, keeping what was picked
  const pickCardCount = (value) => {
    setCardCount(value);
    if (!value) return;
    const n = Number(value);
    setCardMedia((list) => Array.from({ length: n }, (_, i) => list[i] || null));
  };
  // every card uses the same kind of media: the other kind's files go
  const pickCardMediaType = (value) => {
    if (value === cardMediaType) return;
    setCardMediaType(value);
    setCardMedia((list) => list.map(() => null));
  };
  const setCardFile = (index, file) =>
    setCardMedia((list) => list.map((item, i) => (i === index ? file : item)));
  const isCarousel = templateType === "CAROUSEL";
  // optional here: it can also be added in the form afterwards
  const [image, setImage] = useState(null);
  const [error, setError] = useState("");

  const imageUrl = useMemo(() => (image ? URL.createObjectURL(image) : null), [image]);
  useEffect(() => () => imageUrl && URL.revokeObjectURL(imageUrl), [imageUrl]);

  const pickImage = (file) => {
    if (!file) return;
    if (!IMAGE_TYPES.includes(file.type)) return setError("Choose a JPG or PNG image.");
    if (file.size > IMAGE_MAX) return setError("The image is over 5 MB. Choose a smaller one.");
    setError("");
    setImage(file);
  };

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
        // a carousel is always marketing
        category: isCarousel ? "MARKETING" : category,
        language,
        tone,
        withImage: !isCarousel && withImage,
        templateType,
        // "one per point" with media picked: one card per picked file
        ...(isCarousel && (cardCount || pickedMedia >= CAROUSEL.minCards) && {
          cardCount: Number(cardCount) || pickedMedia,
        }),
        requestId: newIdempotencyKey(),
      }).unwrap();
      setDescription("");
      setImage(null);
      if (isCarousel) {
        // each card's image or video is added in the form
        // the picked files go on the cards in order: file 1 on card 1, and so on
        const files = cardMedia.filter(Boolean);
        const cards = (result.draft.cards || []).map((card, i) => ({ ...card, media: files[i] || null }));
        setCardMedia([null, null]);
        onDraft({ ...result, draft: { ...result.draft, templateType: "CAROUSEL", cardMediaType, cards } });
        return;
      }
      // the image only goes to the form; AI never sees it
      onDraft(withImage ? { ...result, draft: { ...result.draft, header: "", headerType: "IMAGE", headerImage: image } } : result);
    } catch (err) {
      // no credits: the dashboard already shows its own notice
      if (!isAiCreditsBlock(err?.status, err?.data)) {
        setError(getApiErrorMessage(err, "Could not write the template. Try again."));
      }
    }
  };

  const ideas = isCarousel ? CAROUSEL_IDEAS : IDEAS;

  return (
    <Dialog
      open={open}
      size="lg"
      stickyFooter
      sheetOnPhone
      icon={
        <span className="flex size-10 items-center justify-center rounded-xl bg-linear-to-br from-violet-500 to-blue-600 text-white shadow-sm">
          <Icon icon={Sparkles} size="lg" />
        </span>
      }
      title={isCarousel ? "Create a carousel with AI" : "Create a template with AI"}
      description={
        isCarousel
          ? "Say what each card should show. You review the cards before anything goes to Meta."
          : "Describe the message in your own words. You review it before anything goes to Meta."
      }
      onClose={close}
      footer={
        <>
          <span className="mr-auto hidden items-center gap-1.5 text-xs text-app-text-faint sm:flex">
            <Icon icon={Coins} size="sm" />
            Uses AI credits · cost under Credits &amp; Wallet
          </span>
          <Button variant="secondary" onClick={close} disabled={isLoading}>
            Cancel
          </Button>
          <Button icon={Sparkles} onClick={submit} loading={isLoading} disabled={!ready || access.paused}>
            {isLoading ? "Writing…" : isCarousel ? "Write carousel" : "Write template"}
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <AiPausedNotice access={access} feature="AI templates" />

        <div className="grid gap-5 md:grid-cols-[minmax(0,1fr)_15rem]">
          {/* left: what to write */}
          <div className="min-w-0 space-y-4">
            {allowTypeSwitch && (
              <div role="radiogroup" aria-label="Template type" className="grid grid-cols-2 gap-2">
                {TYPE_CARDS.map((type) => {
                  const active = templateType === type.value;
                  return (
                    <button
                      key={type.value}
                      type="button"
                      role="radio"
                      aria-checked={active}
                      disabled={isLoading}
                      onClick={() => setTemplateType(type.value)}
                      className={`flex items-start gap-2.5 rounded-xl border p-3 text-left transition focus-visible:outline-2 focus-visible:outline-app-focus disabled:opacity-60 ${
                        active
                          ? "border-blue-500! bg-blue-50 ring-1 ring-blue-500 dark:bg-blue-500/10"
                          : "border-app-border! hover:bg-app-surface-secondary"
                      }`}
                    >
                      <span
                        className={`mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-lg ${
                          active ? "bg-blue-600 text-white" : "bg-app-surface-secondary text-app-text-muted"
                        }`}
                      >
                        <Icon icon={type.icon} size="sm" />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block text-sm font-medium text-app-text">{type.label}</span>
                        <span className="mt-0.5 block text-xs leading-snug text-app-text-muted">{type.hint}</span>
                      </span>
                      <ChoiceMark checked={active} className="mt-0.5" />
                    </button>
                  );
                })}
              </div>
            )}

            <div>
              <div className="mb-1.5 flex items-baseline justify-between gap-2">
                <label htmlFor="ai-template-brief" className="text-sm font-medium text-app-text">
                  {isCarousel ? "What should the cards show?" : "What should the message say?"}
                </label>
                <span className={`text-xs tabular-nums ${description.length > MAX_LENGTH * 0.9 ? "text-amber-600" : "text-app-text-faint"}`}>
                  {description.length}/{MAX_LENGTH}
                </span>
              </div>
              <div className="rounded-xl border border-app-border! bg-app-surface transition focus-within:border-blue-500! focus-within:ring-1 focus-within:ring-blue-500">
                <textarea
                  id="ai-template-brief"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  rows={isCarousel ? 6 : 5}
                  maxLength={MAX_LENGTH}
                  disabled={isLoading}
                  placeholder={
                    isCarousel
                      ? "e.g. Christmas & New Year packages:\n- Christmas Eve 24 Dec: bonfire and plum cake\n- New Year's Eve: DJ night and fireworks\nBook at https://yourhotel.com"
                      : "e.g. Diwali offer, 20% off all rooms, book before 5 November at https://yourhotel.com"
                  }
                  className="block w-full resize-none rounded-t-xl bg-transparent px-3.5 pt-3 text-sm text-app-text outline-none placeholder:text-app-text-faint disabled:opacity-60"
                />
                <p className="flex items-start gap-1.5 border-t border-dashed border-app-border! px-3.5 py-2 text-xs text-app-text-faint">
                  <Icon icon={Info} size="sm" className="mt-px shrink-0" />
                  {isCarousel
                    ? "One point per card. Add prices, dates, links and numbers: AI won't make them up."
                    : "English, Hindi or Hinglish. Add prices, dates, links and numbers: AI won't make them up."}
                </p>
              </div>
            </div>

            <div>
              <p className="mb-2 flex items-center gap-1.5 text-xs font-medium text-app-text-muted">
                <Icon icon={Lightbulb} size="sm" />
                Start from an idea
              </p>
              <div className="flex flex-wrap gap-1.5" role="group" aria-label="Ideas">
                {ideas.map((idea) => {
                  const picked = description === idea.text;
                  return (
                    <button
                      key={idea.label}
                      type="button"
                      disabled={isLoading}
                      aria-pressed={picked}
                      onClick={() => setDescription(idea.text)}
                      className={`inline-flex items-center gap-1.5 rounded-full border py-1 pl-1.5 pr-3 text-xs transition-colors disabled:opacity-50 ${
                        picked
                          ? "border-blue-500! bg-blue-50 text-blue-700 dark:bg-blue-500/10 dark:text-blue-300"
                          : "border-app-border! text-app-text-muted hover:bg-app-surface-secondary hover:text-app-text"
                      }`}
                    >
                      <ChoiceMark checked={picked} size="sm" />
                      {idea.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {isCarousel && (
              <div>
                <div className="mb-2 flex items-baseline justify-between gap-2">
                  <p className="text-sm font-medium text-app-text">
                    Card {cardMediaType === "VIDEO" ? "videos" : "images"} <span className="font-normal text-app-text-faint">· optional</span>
                  </p>
                  <span className="text-xs text-app-text-faint">{pickedMedia} added</span>
                </div>
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                  {cardMedia.map((file, index) => (
                    <div key={index} className="min-w-0 space-y-1">
                      <div className="flex items-center justify-between text-xs font-medium text-app-text-muted">
                        Card {index + 1}
                        {/* "one per point": a box past the second can go again */}
                        {!cardCount && cardMedia.length > CAROUSEL.minCards && (
                          <button
                            type="button"
                            disabled={isLoading}
                            onClick={() => setCardMedia((list) => list.filter((_, i) => i !== index))}
                            className="text-red-500 hover:underline disabled:opacity-50"
                          >
                            Remove
                          </button>
                        )}
                      </div>
                      <MediaPicker
                        compact
                        mediaType={cardMediaType}
                        label={`Card ${index + 1} ${cardMediaType === "VIDEO" ? "video" : "image"}`}
                        value={file}
                        onChange={(next) => setCardFile(index, next)}
                      />
                    </div>
                  ))}
                  {!cardCount && cardMedia.length < CAROUSEL.maxCards && (
                    <button
                      type="button"
                      disabled={isLoading}
                      onClick={() => setCardMedia((list) => [...list, null])}
                      className="mt-5 flex h-32 flex-col items-center justify-center gap-1 rounded-lg border border-dashed border-app-border! text-xs text-app-text-muted transition hover:border-blue-500! hover:text-blue-500 disabled:opacity-50"
                    >
                      <Plus className="size-4" aria-hidden />
                      Add card
                    </button>
                  )}
                </div>
                <p className="mt-2 text-xs text-app-text-faint">
                  File 1 goes on card 1, and so on.{" "}
                  {cardCount ? "You can also add them in the next step." : "With 2 or more files, AI writes one card per file."}
                </p>
              </div>
            )}
          </div>

          {/* right: how to write it */}
          <aside className="h-fit space-y-3.5 rounded-xl border border-app-border! bg-app-surface-secondary/60 p-4">
            <p className="text-xs font-semibold uppercase tracking-wide text-app-text-faint">Options</p>
            {isCarousel ? (
              <Field as="div" label="Cards">
                <SelectMenu label="Number of cards" options={CARD_COUNTS} value={cardCount} onChange={pickCardCount} disabled={isLoading} className="w-full" />
              </Field>
            ) : (
              <Field as="div" label="Category">
                <SelectMenu label="Category" options={AI_CATEGORIES} value={category} onChange={setCategory} disabled={isLoading} className="w-full" />
              </Field>
            )}
            <Field as="div" label="Language">
              <SelectMenu label="Language" options={LANGUAGES} value={language} onChange={setLanguage} disabled={isLoading} className="w-full" />
            </Field>
            <Field as="div" label="Tone">
              <SelectMenu label="Tone" options={TONES} value={tone} onChange={setTone} disabled={isLoading} className="w-full" />
            </Field>

            <div className="border-t border-app-border! pt-3.5">
              {isCarousel ? (
                <Field as="div" label="Card media">
                  <Segmented label="Card media" options={CARD_MEDIA} value={cardMediaType} onChange={pickCardMediaType} disabled={isLoading} className="w-full [&>button]:flex-1" />
                </Field>
              ) : (
                <>
                  <button
                    type="button"
                    role="checkbox"
                    aria-checked={withImage}
                    disabled={isLoading}
                    onClick={() => setWithImage(!withImage)}
                    className="-mx-1.5 flex w-[calc(100%+0.75rem)] items-start gap-2.5 rounded-lg px-1.5 py-1 text-left transition-colors hover:bg-app-surface-secondary disabled:opacity-60"
                  >
                    <ChoiceMark checked={withImage} type="checkbox" className="mt-0.5" />
                    <span className="min-w-0">
                      <span className="block text-xs font-medium text-app-text">Add a header image</span>
                      <span className="block text-xs text-app-text-faint">A photo above the message</span>
                    </span>
                  </button>
                  {withImage &&
                    (imageUrl ? (
                      <div className="relative mt-2.5">
                        <img src={imageUrl} alt="Header" className="h-28 w-full rounded-lg border border-app-border! object-cover" />
                        <button
                          type="button"
                          aria-label="Remove image"
                          disabled={isLoading}
                          onClick={() => setImage(null)}
                          className="absolute right-1.5 top-1.5 flex size-7 items-center justify-center rounded-full bg-black/60 text-white hover:bg-black/80"
                        >
                          <Icon icon={X} size="sm" />
                        </button>
                      </div>
                    ) : (
                      <label className="mt-2.5 flex cursor-pointer flex-col items-center justify-center gap-1 rounded-lg border-2 border-dashed border-app-border! bg-app-surface px-3 py-4 text-center text-xs text-app-text-muted transition hover:border-blue-500! hover:text-blue-500">
                        <Icon icon={ImagePlus} size="md" />
                        Upload JPG or PNG
                        <span className="text-app-text-faint">Up to 5 MB · or add it later</span>
                        <input
                          hidden
                          type="file"
                          accept={IMAGE_TYPES.join(",")}
                          disabled={isLoading}
                          onChange={(e) => {
                            pickImage(e.target.files?.[0]);
                            e.target.value = "";
                          }}
                        />
                      </label>
                    ))}
                </>
              )}
            </div>
          </aside>
        </div>

        <FieldError>{error}</FieldError>
        {/* the footer's note is hidden on a phone */}
        <p className="flex items-center gap-1.5 text-xs text-app-text-faint sm:hidden">
          <Icon icon={Coins} size="sm" />
          Uses AI credits · cost under Credits &amp; Wallet
        </p>
      </div>
    </Dialog>
  );
};

export default AiTemplateDialog;
