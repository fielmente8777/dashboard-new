import { Plus } from "lucide-react";
import { useEffect } from "react";
import { useFormContext } from "react-hook-form";
import Button from "../../../../components/ui/Button";
import Card from "../../../../components/ui/Card";
import { Field, Input, Textarea } from "../../../../components/ui/Field";
import Segmented from "../../../../components/ui/Segmented";
import MediaPicker from "./MediaPicker";
import { extractVariables, HEADER_TYPES, MEDIA_RULES } from "./templateUtils";
import VariableSamples from "./VariableSample";

const Counter = ({ value = "", max }) => (
  <span className={value.length > max * 0.9 ? "text-amber-500" : ""}>
    {value.length}/{max}
  </span>
);

// The header, body and footer of the message.
const TemplateContent = () => {
  const {
    register,
    watch,
    setValue,
    formState: { errors },
  } = useFormContext();

  const headerType = watch("headerType") || "NONE";
  const header = watch("header") || "";
  const body = watch("body") || "";
  const footer = watch("footer") || "";
  const headerImage = watch("headerImage");
  const headerVideo = watch("headerVideo");
  // a carousel has no header or footer: its cards carry the media and buttons
  const isCarousel = watch("templateType") === "CAROUSEL";

  // a header of another type is cleared
  useEffect(() => {
    if (headerType !== "TEXT") setValue("header", "");
    if (headerType !== "IMAGE") setValue("headerImage", null);
    if (headerType !== "VIDEO") setValue("headerVideo", null);
  }, [headerType, setValue]);

  const addVariable = (name, text, limit) => {
    if (limit && extractVariables(text).length >= limit) return;
    const next = extractVariables(text).length + 1;
    const spacer = text && !text.endsWith(" ") ? " " : "";
    setValue(name, `${text}${spacer}{{${next}}}`, { shouldValidate: true });
  };

  return (
    <Card
      title="Message"
      description={
        isCarousel
          ? "Shown above the cards. Use variables like {{1}} for details that change, such as the guest's name."
          : "Use variables like {{1}} for details that change, such as the guest's name."
      }
    >
      <div className="space-y-5">
        {!isCarousel && (
        <Field as="div" label="Header (optional)">
          <Segmented
            label="Header type"
            options={HEADER_TYPES}
            value={headerType}
            onChange={(value) => setValue("headerType", value)}
          />
        </Field>
        )}

        {!isCarousel && headerType === "TEXT" && (
          <Field
            label={
              <span className="flex items-center justify-between">
                Header text
                <Counter value={header} max={60} />
              </span>
            }
            hint="Up to one variable."
          >
            <div className="flex gap-2">
              <Input {...register("header")} maxLength={60} placeholder="e.g. Booking confirmed" />
              <Button
                variant="secondary"
                icon={Plus}
                onClick={() => addVariable("header", header, 1)}
                disabled={extractVariables(header).length >= 1}
              >
                Variable
              </Button>
            </div>
          </Field>
        )}

        {!isCarousel && (headerType === "IMAGE" || headerType === "VIDEO") && (
          <Field
            as="div"
            label={headerType === "VIDEO" ? "Header video" : "Header image"}
            hint={`${MEDIA_RULES[headerType].words}.`}
          >
            <MediaPicker
              mediaType={headerType}
              label={headerType === "VIDEO" ? "Header video" : "Header image"}
              value={headerType === "VIDEO" ? headerVideo : headerImage}
              onChange={(file) =>
                setValue(headerType === "VIDEO" ? "headerVideo" : "headerImage", file, {
                  shouldDirty: true,
                  shouldValidate: true,
                })
              }
            />
          </Field>
        )}

        <Field
          label={
            <span className="flex items-center justify-between">
              Body
              <Counter value={body} max={1024} />
            </span>
          }
          error={errors.body?.message}
        >
          <Textarea
            {...register("body")}
            rows={6}
            maxLength={1024}
            placeholder={
              isCarousel
                ? "Hi {{1}}, spend the holidays in the Himalayas with us. Swipe to see what's planned."
                : "Hi {{1}}, your booking at {{2}} is confirmed."
            }
          />
        </Field>
        <Button
          variant="dashed"
          size="sm"
          icon={Plus}
          onClick={() => addVariable("body", body)}
          className="-mt-3"
        >
          Add variable
        </Button>

        {!isCarousel && (
        <Field
          label={
            <span className="flex items-center justify-between">
              Footer (optional)
              <Counter value={footer} max={60} />
            </span>
          }
        >
          <Input {...register("footer")} maxLength={60} placeholder="e.g. Reply STOP to opt out" />
        </Field>
        )}

        <VariableSamples />
      </div>
    </Card>
  );
};

export default TemplateContent;
