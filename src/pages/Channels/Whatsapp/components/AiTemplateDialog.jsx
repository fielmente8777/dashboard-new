import { ImagePlus, Plus, Sparkles, X } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import AiPausedNotice from "../../../../components/AiCredits/AiPausedNotice";
import { newIdempotencyKey } from "../../../../components/AiCredits/aiCredits";
import { useAiAccess } from "../../../../components/AiCredits/useAiAccess";
import Button from "../../../../components/ui/Button";
import Dialog from "../../../../components/ui/Dialog";
import Icon from "../../../../components/ui/Icon";
import { Field, FieldError, Textarea } from "../../../../components/ui/Field";
import Segmented from "../../../../components/ui/Segmented";
import SelectMenu from "../../../../components/ui/SelectMenu";
import { getApiErrorMessage } from "../../../../redux/api/baseApi";
import { useGenerateWhatsAppTemplateMutation } from "../../../../redux/api/whatsappBusinessApi";
import { selectedHid } from "../../../../redux/request";
import { isAiCreditsBlock } from "../../../../utils/aiCreditsEvents";
import MediaPicker from "./MediaPicker";
import { CAROUSEL, CATEGORIES, LANGUAGES, TEMPLATE_TYPES } from "./templateUtils";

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
const IMAGE_CHOICES = [
  { value: false, label: "No image" },
  { value: true, label: "With image" },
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

  return (
    <Dialog
      open={open}
      title={isCarousel ? "Create a carousel with AI" : "Create a template with AI"}
      description={
        isCarousel
          ? "List what the cards should show, one point per card. You check it, and add each card's image or video, before anything is sent to Meta."
          : "Describe the message. You check it before anything is sent to Meta."
      }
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

        {allowTypeSwitch && (
          <Field
            as="div"
            label="Template type"
            hint={
              isCarousel
                ? "A message with 2 to 10 cards guests swipe through: one card per room, package or offer. Marketing only."
                : "One message with an optional header image, footer and buttons."
            }
          >
            <Segmented
              label="Template type"
              options={TEMPLATE_TYPES}
              value={templateType}
              onChange={setTemplateType}
              disabled={isLoading}
            />
          </Field>
        )}

        <Field
          label={
            <span className="flex items-center justify-between">
              {isCarousel ? "What should the cards show?" : "What should the message say?"}
              <span>
                {description.length}/{MAX_LENGTH}
              </span>
            </span>
          }
          hint={
            isCarousel
              ? "List one point per card (a room, package, event or experience). Include prices, dates, links and phone numbers: AI won't make them up."
              : "English, Hindi or Hinglish. Include prices, dates, links and phone numbers: AI won't make them up."
          }
        >
          <Textarea
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            rows={5}
            maxLength={MAX_LENGTH}
            disabled={isLoading}
            placeholder={
              isCarousel
                ? "e.g. Christmas & New Year packages:\n- Christmas Eve 24 Dec: bonfire and plum cake\n- New Year's Eve: DJ night and fireworks\nBook at https://yourhotel.com"
                : "e.g. Diwali offer, 20% off all rooms, book before 5 November at https://yourhotel.com"
            }
          />
        </Field>

        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Ideas">
          {(isCarousel ? CAROUSEL_IDEAS : IDEAS).map((idea) => (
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
        </div>

        {isCarousel ? (
          <Field
            as="div"
            label="Card media"
            hint={
              cardCount
                ? "Optional. Every card uses the same kind; file 1 goes on card 1, and so on. You can also add them in the next step."
                : "Optional. Every card uses the same kind; file 1 goes on card 1, and so on. With 2 or more files, AI writes one card per file."
            }
          >
            <Segmented label="Card media" options={CARD_MEDIA} value={cardMediaType} onChange={pickCardMediaType} disabled={isLoading} />
            <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3">
              {cardMedia.map((file, index) => (
                <div key={index} className="min-w-0 space-y-1">
                  <div className="flex items-center justify-between text-xs font-medium text-app-text">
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
          </Field>
        ) : (
        <Field
          as="div"
          label="Header image"
          hint={withImage ? "JPG or PNG, up to 5 MB. You can also add it in the next step." : "A photo on top of the message, e.g. of the room or the offer."}
        >
          <Segmented label="Header image" options={IMAGE_CHOICES} value={withImage} onChange={setWithImage} disabled={isLoading} />
          {withImage &&
            (imageUrl ? (
              <div className="relative mt-2 w-fit">
                <img src={imageUrl} alt="Header" className="h-28 max-w-xs rounded-lg border border-app-border! object-cover" />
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
              <label className="mt-2 flex cursor-pointer items-center justify-center gap-2 rounded-lg border-2 border-dashed border-app-border! p-4 text-sm text-app-text-muted transition hover:border-blue-500! hover:text-blue-500">
                <Icon icon={ImagePlus} size="lg" />
                Upload an image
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
        </Field>
        )}

        <FieldError>{error}</FieldError>
        <p className="text-xs text-app-text-faint">Uses your AI credits. See the cost under Credits & Wallet.</p>
      </div>
    </Dialog>
  );
};

export default AiTemplateDialog;
