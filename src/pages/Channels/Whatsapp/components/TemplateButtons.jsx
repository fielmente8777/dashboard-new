import { Link2, Plus, Trash2 } from "lucide-react";
import { useEffect } from "react";
import { Controller, useFieldArray, useFormContext } from "react-hook-form";
import Button from "../../../../components/ui/Button";
import Card from "../../../../components/ui/Card";
import { Field, Input } from "../../../../components/ui/Field";
import IconButton from "../../../../components/ui/IconButton";
import SelectMenu from "../../../../components/ui/SelectMenu";
import { hasTenant, useTenant } from "../../../../hooks/useTenant";
import { useGetCampaignLimitsQuery } from "../../../../redux/api/broadcastApi";
import { BUTTON_TYPES, isTrackedUrl } from "./templateUtils";

const MAX_BUTTONS = 3;

// Up to three buttons under the message.
const TemplateButtons = () => {
  const { control, register, watch, setValue, getValues } = useFormContext();
  const { fields, append, remove } = useFieldArray({ control, name: "buttons" });
  const buttons = watch("buttons") || [];
  // where tracked links point (gian: <its address>/wa/); only needed once one is picked
  const tenant = useTenant();
  const wantsTracked = buttons.some((b) => b?.type === "TRACKED_URL");
  const limits = useGetCampaignLimitsQuery(tenant.hid, { skip: !wantsTracked || !hasTenant(tenant) });
  const linkBase = limits.data?.linkBase;

  // a tracked button's address is always Eazotel's link with the person's code at the end
  const shape = buttons.map((b) => `${b?.type}|${b?.url}`).join(",");
  useEffect(() => {
    if (!linkBase) return;
    (getValues("buttons") || []).forEach((b, i) => {
      if (b?.type === "TRACKED_URL" && b.url !== `${linkBase}{{1}}`) setValue(`buttons.${i}.url`, `${linkBase}{{1}}`);
      if (b?.type === "URL" && isTrackedUrl(b.url)) setValue(`buttons.${i}.url`, "");
    });
  }, [linkBase, shape, getValues, setValue]);

  return (
    <Card
      title="Buttons (optional)"
      description="Let guests open a link, call you or reply with one tap."
    >
      <div className="space-y-3">
        {fields.map((field, index) => {
          const type = buttons[index]?.type || "URL";
          return (
            <div
              key={field.id}
              className="grid gap-3 rounded-lg border border-app-border! p-3 sm:grid-cols-[11rem_1fr_auto]"
            >
              <Field as="div" label="Action">
                <Controller
                  name={`buttons.${index}.type`}
                  control={control}
                  render={({ field: typeField }) => (
                    <SelectMenu
                      label="Button action"
                      options={BUTTON_TYPES}
                      value={typeField.value}
                      onChange={typeField.onChange}
                      className="w-full"
                    />
                  )}
                />
              </Field>

              <div className="grid gap-3 sm:grid-cols-2">
                <Field label={`Label (${buttons[index]?.text?.length || 0}/25)`}>
                  <Input
                    {...register(`buttons.${index}.text`)}
                    maxLength={25}
                    placeholder={type === "PHONE_NUMBER" ? "Call us" : type === "URL" || type === "TRACKED_URL" ? "View offer" : "Yes, please"}
                  />
                </Field>
                {type === "URL" && (
                  <Field label="Website address">
                    <Input
                      {...register(`buttons.${index}.url`)}
                      type="url"
                      maxLength={2000}
                      placeholder="https://yourhotel.com"
                    />
                  </Field>
                )}
                {type === "TRACKED_URL" && (
                  <p className="flex items-start gap-1.5 self-end pb-2 text-xs text-app-text-muted">
                    <Link2 className="mt-px size-3.5 shrink-0 text-emerald-600" aria-hidden />
                    {linkBase
                      ? "Each guest gets their own link, so campaigns show who tapped it. You choose the page it opens when you send a campaign."
                      : "Getting the tracked link…"}
                  </p>
                )}
                {type === "PHONE_NUMBER" && (
                  <Field label="Phone number">
                    <Input
                      {...register(`buttons.${index}.phone_number`)}
                      type="tel"
                      placeholder="+919876543210"
                    />
                  </Field>
                )}
              </div>

              <IconButton
                icon={Trash2}
                label="Remove button"
                tone="danger"
                onClick={() => remove(index)}
                className="self-end"
              />
            </div>
          );
        })}

        {fields.length < MAX_BUTTONS ? (
          <Button
            variant="dashed"
            size="sm"
            icon={Plus}
            onClick={() => append({ type: "URL", text: "", url: "", phone_number: "" })}
          >
            Add button
          </Button>
        ) : (
          <p className="text-xs text-app-text-muted">WhatsApp allows up to {MAX_BUTTONS} buttons.</p>
        )}
      </div>
    </Card>
  );
};

export default TemplateButtons;
