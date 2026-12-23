import { ChevronLeft, ChevronRight, Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { useFormContext } from "react-hook-form";
import Button from "../../../../components/ui/Button";
import Card from "../../../../components/ui/Card";
import { Field, Input, Textarea } from "../../../../components/ui/Field";
import IconButton from "../../../../components/ui/IconButton";
import Segmented from "../../../../components/ui/Segmented";
import SelectMenu from "../../../../components/ui/SelectMenu";
import { useConfirm } from "../../../../context/ConfirmContext";
import MediaPicker from "./MediaPicker";
import { CARD_BUTTON_TYPES, CAROUSEL, emptyButton, emptyCard } from "./templateUtils";

const MEDIA_TYPES = [
  { value: "IMAGE", label: "Image" },
  { value: "VIDEO", label: "Video" },
];

const typeLabel = (type) => CARD_BUTTON_TYPES.find((t) => t.value === type)?.label || type;

// The cards of a carousel template: 2 to 10, each with an image or a video,
// a short text and 1-2 buttons. WhatsApp needs the same kind of media and the
// same button types on every card, so card 1 sets the button types and the
// other cards follow it.
const CarouselCards = () => {
  const { watch, setValue, getValues } = useFormContext();
  const { confirm } = useConfirm();
  const cards = watch("cards") || [];
  const mediaType = watch("cardMediaType") || "IMAGE";
  const [active, setActive] = useState(0);
  const current = Math.min(active, Math.max(cards.length - 1, 0));
  const card = cards[current];

  const setCards = (next) => setValue("cards", next, { shouldDirty: true });
  const update = (path, value) => setValue(`cards.${current}.${path}`, value, { shouldDirty: true });

  // card 1's buttons changed: every other card gets the same types, keeping what was typed
  const setFirstButtons = (buttons) => {
    const all = getValues("cards") || [];
    setCards(
      all.map((c, index) =>
        index === 0
          ? { ...c, buttons }
          : {
              ...c,
              buttons: buttons.map((b, n) =>
                c.buttons?.[n]?.type === b.type ? c.buttons[n] : emptyButton(b.type),
              ),
            },
      ),
    );
  };

  const changeMediaType = async (value) => {
    if (value === mediaType) return;
    const hasMedia = (getValues("cards") || []).some((c) => c.media);
    if (
      hasMedia &&
      !(await confirm(
        `Every card must use the same kind of media, so the ${mediaType === "VIDEO" ? "videos" : "images"} you added will be removed.`,
        { title: `Switch to ${value === "VIDEO" ? "videos" : "images"}`, confirmText: "Switch", variant: "primary" },
      ))
    ) {
      return;
    }
    setValue("cardMediaType", value);
    setCards((getValues("cards") || []).map((c) => ({ ...c, media: null })));
  };

  const addCard = () => {
    if (cards.length >= CAROUSEL.maxCards) return;
    setCards([...cards, emptyCard(cards[0]?.buttons)]);
    setActive(cards.length);
  };

  const removeCard = async () => {
    if (cards.length <= CAROUSEL.minCards) return;
    if (card?.media || card?.body?.trim()) {
      const ok = await confirm(`Remove card ${current + 1}?`, { title: "Remove card", confirmText: "Remove" });
      if (!ok) return;
    }
    // every card has the same button types, so any card can become card 1
    setCards(cards.filter((_, index) => index !== current));
    setActive(Math.max(0, current - 1));
  };

  const move = (step) => {
    const to = current + step;
    if (to < 0 || to >= cards.length) return;
    const next = [...cards];
    [next[current], next[to]] = [next[to], next[current]];
    setCards(next);
    setActive(to);
  };

  if (!card) return null;

  const isFirst = current === 0;
  const buttons = card.buttons || [];

  return (
    <Card
      title={`Cards (${cards.length}/${CAROUSEL.maxCards})`}
      description="Guests swipe through the cards. Each card has its own image or video, text and buttons."
    >
      <div className="space-y-4">
        <Field as="div" label="Card media" hint="Every card uses the same kind.">
          <Segmented label="Card media" options={MEDIA_TYPES} value={mediaType} onChange={changeMediaType} />
        </Field>

        <div role="tablist" aria-label="Cards" className="flex flex-wrap gap-1.5">
          {cards.map((c, index) => (
            <button
              key={index}
              type="button"
              role="tab"
              aria-selected={index === current}
              onClick={() => setActive(index)}
              className={`h-8 rounded-lg px-3 text-xs font-medium transition ${
                index === current
                  ? "bg-primary text-white dark:bg-blue-600"
                  : "border border-app-border! text-app-text-muted hover:text-app-text"
              }`}
            >
              Card {index + 1}
              {!c.media && <span className="ml-1 text-amber-500" aria-label="needs media">•</span>}
            </button>
          ))}
          {cards.length < CAROUSEL.maxCards && (
            <Button variant="dashed" size="sm" icon={Plus} onClick={addCard}>
              Add card
            </Button>
          )}
        </div>

        <div role="tabpanel" className="space-y-4 rounded-lg border border-app-border! p-3">
          <div className="grid gap-4 sm:grid-cols-[12rem_1fr]">
            <MediaPicker
              compact
              mediaType={mediaType}
              label={`Card ${current + 1} ${mediaType === "VIDEO" ? "video" : "image"}`}
              value={card.media}
              onChange={(file) => update("media", file)}
            />
            <Field
              label={
                <span className="flex items-center justify-between">
                  Card text
                  <span className={(card.body || "").length > CAROUSEL.cardBody * 0.9 ? "text-amber-500" : ""}>
                    {(card.body || "").length}/{CAROUSEL.cardBody}
                  </span>
                </span>
              }
              hint="No variables here: they go in the main message."
            >
              <Textarea
                rows={4}
                maxLength={CAROUSEL.cardBody}
                value={card.body || ""}
                onChange={(e) => update("body", e.target.value)}
                placeholder="e.g. Christmas Eve: plum cake by the bonfire and a festive feast"
              />
            </Field>
          </div>

          <div className="space-y-2">
            <p className="text-sm font-medium text-app-text">
              Buttons{" "}
              <span className="font-normal text-app-text-muted">
                {isFirst ? "(1 or 2; the other cards get the same types)" : "(types are set on card 1)"}
              </span>
            </p>

            {buttons.map((button, n) => (
              <div key={n} className="grid gap-3 rounded-lg border border-app-border! p-3 sm:grid-cols-[11rem_1fr_auto]">
                <Field as="div" label="Action">
                  {isFirst ? (
                    <SelectMenu
                      label="Button action"
                      options={CARD_BUTTON_TYPES}
                      value={button.type}
                      onChange={(type) =>
                        setFirstButtons(buttons.map((b, i) => (i === n ? { ...emptyButton(type), text: b.text } : b)))
                      }
                      className="w-full"
                    />
                  ) : (
                    <p className="flex h-9 items-center text-sm text-app-text-muted">{typeLabel(button.type)}</p>
                  )}
                </Field>

                <div className="grid gap-3 sm:grid-cols-2">
                  <Field label={`Label (${button.text?.length || 0}/25)`}>
                    <Input
                      maxLength={25}
                      value={button.text || ""}
                      onChange={(e) => update(`buttons.${n}.text`, e.target.value)}
                      placeholder={button.type === "PHONE_NUMBER" ? "Call us" : button.type === "URL" ? "Book now" : "Tell me more"}
                    />
                  </Field>
                  {button.type === "URL" && (
                    <Field label="Website address">
                      <Input
                        type="url"
                        maxLength={2000}
                        value={button.url || ""}
                        onChange={(e) => update(`buttons.${n}.url`, e.target.value)}
                        placeholder="https://yourhotel.com"
                      />
                    </Field>
                  )}
                  {button.type === "PHONE_NUMBER" && (
                    <Field label="Phone number">
                      <Input
                        type="tel"
                        value={button.phone_number || ""}
                        onChange={(e) => update(`buttons.${n}.phone_number`, e.target.value)}
                        placeholder="+919876543210"
                      />
                    </Field>
                  )}
                </div>

                {isFirst ? (
                  <IconButton
                    icon={Trash2}
                    label="Remove button from every card"
                    tone="danger"
                    disabled={buttons.length <= 1}
                    onClick={() => setFirstButtons(buttons.filter((_, i) => i !== n))}
                    className="self-end"
                  />
                ) : (
                  <span className="hidden sm:block sm:w-8" />
                )}
              </div>
            ))}

            {isFirst && buttons.length < CAROUSEL.maxButtons && (
              <Button
                variant="dashed"
                size="sm"
                icon={Plus}
                onClick={() => setFirstButtons([...buttons, emptyButton("QUICK_REPLY")])}
              >
                Add button
              </Button>
            )}
          </div>

          <div className="flex flex-wrap justify-end gap-2 border-t border-app-border! pt-3">
            <Button variant="secondary" size="sm" icon={ChevronLeft} onClick={() => move(-1)} disabled={current === 0}>
              Move left
            </Button>
            <Button variant="secondary" size="sm" icon={ChevronRight} onClick={() => move(1)} disabled={current === cards.length - 1}>
              Move right
            </Button>
            <Button
              variant="ghost"
              size="sm"
              icon={Trash2}
              onClick={removeCard}
              disabled={cards.length <= CAROUSEL.minCards}
              className="text-red-500!"
            >
              Remove card
            </Button>
          </div>
        </div>
      </div>
    </Card>
  );
};

export default CarouselCards;
