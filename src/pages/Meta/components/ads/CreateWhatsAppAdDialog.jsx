import { ImagePlus } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import Button from "../../../../components/ui/Button";
import Chip from "../../../../components/ui/Chip";
import Dialog from "../../../../components/ui/Dialog";
import { Field, FieldError, Input, Select, Textarea } from "../../../../components/ui/Field";
import FileDropZone from "../../../../components/ui/FileDropZone";
import Icon from "../../../../components/ui/Icon";
import Notice from "../../../../components/ui/Notice";
import Segmented from "../../../../components/ui/Segmented";
import { ErrorState, Skeleton } from "../../../../components/ui/States";
import Stepper from "../../../../components/ui/Stepper";
import { useToast } from "../../../../context/ToastContext";
import { getApiErrorMessage } from "../../../../redux/api/baseApi";
import { useCreateWhatsAppAdMutation, useGetMetaAdOptionsQuery } from "../../../../redux/api/metaAdsApi";
import { integrationPath, settingsPath } from "../../../../routes/paths";
import { budgetIn } from "./adMoney";
import { ChatPreview, FeedPreview } from "./AdPreviews";
import PlacePicker from "./PlacePicker";
import { AGES, blank, budgetPicks, DAYS, LIMITS, oneCity, payload, PICTURE_TYPES, pictureProblem, RADIUS, stepProblems, STEPS } from "./whatsAppAdForm";

const sizeOf = async (file) => {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    return { width: img.naturalWidth, height: img.naturalHeight };
  } catch {
    return { width: 0, height: 0 };
  } finally {
    URL.revokeObjectURL(url);
  }
};

const Counter = ({ value, max }) => (
  <span className={`block text-right text-[11px] tabular-nums ${value.trim().length > max ? "text-red-500" : "text-app-text-faint"}`}>
    {value.trim().length}/{max}
  </span>
);

const Fact = ({ label, children }) => (
  <div>
    <dt className="text-xs text-app-text-muted">{label}</dt>
    <dd className="font-medium text-app-text">{children}</dd>
  </div>
);

// Meta could not offer an ad account, or no WhatsApp number is connected: what to do first.
const NotReady = ({ options }) => {
  const navigate = useNavigate();
  const noNumber = !options.numbers.length;
  const reason = options.problem || options.accounts.find((a) => a.reason)?.reason;
  return (
    <div className="space-y-3">
      {!options.accounts.some((a) => a.usable) && (
        <Notice
          tone="warning"
          title="No ad account is ready"
          actions={
            <Button size="sm" variant="secondary" onClick={() => navigate(integrationPath("meta-lead-ads"))}>
              Open Integrations
            </Button>
          }
        >
          {reason}
        </Notice>
      )}
      {noNumber && (
        <Notice
          tone="warning"
          title="No WhatsApp number is connected"
          actions={
            <Button size="sm" variant="secondary" onClick={() => navigate(settingsPath("whatsapp"))}>
              Connect WhatsApp
            </Button>
          }
        >
          Guests who tap the ad write to your own WhatsApp number, so connect it first.
        </Notice>
      )}
    </div>
  );
};

// A new ad that opens a WhatsApp chat, step by step: the ad, the chat, who sees it, the budget.
// gian makes it in the hotel's own Meta ad account, PAUSED: nothing is spent until someone
// switches it on in the list (WhatsAppAdsCard).
const CreateWhatsAppAdDialog = ({ open, hid, onClose }) => {
  const { showToast } = useToast();
  const { data: options, isFetching, isError, error, refetch } = useGetMetaAdOptionsQuery(hid, { skip: !open || !hid });
  const [create, { isLoading: creating }] = useCreateWhatsAppAdMutation();
  const [form, setForm] = useState(() => blank());
  const [step, setStep] = useState(0);
  const [pictureUrl, setPictureUrl] = useState("");
  const [pictureError, setPictureError] = useState("");
  const [refused, setRefused] = useState("");

  const accounts = useMemo(() => (options?.accounts || []).filter((a) => a.usable), [options]);
  const numbers = useMemo(() => options?.numbers || [], [options]);
  const ready = accounts.length > 0 && numbers.length > 0;

  const set = (patch) => {
    setForm((f) => ({ ...f, ...patch }));
    setRefused("");
  };

  // what Meta offered fills the form once: the page's name in the greeting, the only account / number
  useEffect(() => {
    if (!options) return;
    setForm((f) => ({
      ...f,
      greeting: f.greeting === blank().greeting ? blank(options.page?.name || "").greeting : f.greeting,
      adAccountId: accounts.some((a) => a.id === f.adAccountId) ? f.adAccountId : accounts[0]?.id || "",
      phoneNumberId: numbers.some((n) => n.id === f.phoneNumberId) ? f.phoneNumberId : numbers[0]?.id || "",
    }));
  }, [options, accounts, numbers]);

  useEffect(() => {
    if (!form.picture) {
      setPictureUrl("");
      return undefined;
    }
    const url = URL.createObjectURL(form.picture);
    setPictureUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [form.picture]);

  const pickPicture = async ([file]) => {
    if (!file) return;
    const problem = pictureProblem({ type: file.type, size: file.size, ...(await sizeOf(file)) });
    setPictureError(problem);
    if (!problem) set({ picture: file });
  };

  const account = accounts.find((a) => a.id === form.adAccountId);
  const number = numbers.find((n) => n.id === form.phoneNumberId);
  const currency = account?.currency || "INR";
  const problems = useMemo(() => stepProblems(form, account), [form, account]);
  const firstBad = problems.findIndex((p) => p.length > 0);
  const reachable = firstBad === -1 ? STEPS.length - 1 : firstBad;
  const current = problems[step];
  const last = step === STEPS.length - 1;
  const budget = Number(form.dailyBudget) || 0;
  const perDay = budget ? budgetIn(budget, currency) : "";
  const total = form.days ? `about ${budgetIn(budget * Number(form.days), currency)} in ${form.days} days` : `about ${budgetIn(budget * 30.4, currency)} a month`;

  const submit = async () => {
    try {
      await create({ hid, ad: payload(form), picture: form.picture }).unwrap();
      showToast({ message: "Ad created, paused. Switch it on in the list when you are ready.", type: "success" });
      setForm(blank());
      setStep(0);
      onClose();
    } catch (e) {
      // stays on screen: it can say what to look for in Ads Manager
      setRefused(getApiErrorMessage(e, "Meta did not accept the ad."));
    }
  };

  const footer = ready && !isFetching && (
    <>
      {step > 0 && (
        <Button variant="ghost" disabled={creating} onClick={() => setStep(step - 1)}>
          Back
        </Button>
      )}
      {last ? (
        <Button loading={creating} disabled={firstBad !== -1} onClick={submit}>
          Create ad (paused)
        </Button>
      ) : (
        <Button disabled={current.length > 0} onClick={() => setStep(step + 1)}>
          Next
        </Button>
      )}
    </>
  );

  const body = () => {
    if (isFetching) {
      return (
        <div className="space-y-3" aria-busy="true">
          <p className="text-sm text-app-text-muted">Asking Meta for your ad accounts. This can take a few seconds.</p>
          <Skeleton className="h-9" />
          <Skeleton className="h-40" />
        </div>
      );
    }
    if (isError || !options) {
      return <ErrorState message={getApiErrorMessage(error, "Could not read your ad accounts from Meta.")} onRetry={refetch} />;
    }
    if (!ready) return <NotReady options={options} />;
    return (
      <div className="space-y-5">
        <Stepper steps={STEPS} current={step} onSelect={creating ? undefined : setStep} reachable={reachable} className="overflow-x-auto" />

        {step === 0 && (
          <div className="grid gap-5 lg:grid-cols-2">
            <div className="space-y-4">
              <Field label="Picture" as="div" hint="Square, 4:5 or landscape. At least 600 × 600 pixels, up to 8 MB.">
                <FileDropZone accept={PICTURE_TYPES.join(",")} onFiles={pickPicture}>
                  <Icon icon={ImagePlus} tone="muted" />
                  <span className="max-w-full truncate text-sm text-app-text">
                    {form.picture ? `${form.picture.name} · click to change` : "Drop a picture, or click to choose"}
                  </span>
                </FileDropZone>
                <FieldError>{pictureError}</FieldError>
              </Field>
              <Field label="Ad text">
                <Textarea rows={4} value={form.message} placeholder="A quiet weekend in the hills, two hours from the city…" onChange={(e) => set({ message: e.target.value })} />
                <Counter value={form.message} max={LIMITS.message} />
              </Field>
              <Field label="Headline">
                <Input value={form.headline} placeholder="e.g. Weekend stay from ₹4,999" onChange={(e) => set({ headline: e.target.value })} />
                <Counter value={form.headline} max={LIMITS.headline} />
              </Field>
            </div>
            <div>
              <p className="mb-1.5 text-xs font-medium text-app-text-muted">Preview</p>
              <FeedPreview page={options.page?.name} picture={pictureUrl} message={form.message} headline={form.headline} />
            </div>
          </div>
        )}

        {step === 1 && (
          <div className="grid gap-5 lg:grid-cols-2">
            <div className="space-y-4">
              <Field label="WhatsApp number guests write to" as="div">
                <Select
                  aria-label="WhatsApp number"
                  value={form.phoneNumberId}
                  options={numbers.map((n) => ({ value: n.id, label: n.name ? `${n.display} · ${n.name}` : n.display }))}
                  onChange={(e) => set({ phoneNumberId: e.target.value })}
                />
              </Field>
              <Field label="Greeting the guest reads when the chat opens">
                <Textarea rows={4} value={form.greeting} onChange={(e) => set({ greeting: e.target.value })} />
                <Counter value={form.greeting} max={LIMITS.greeting} />
              </Field>
              <Field label="First message, ready for the guest to send">
                <Input value={form.firstMessage} onChange={(e) => set({ firstMessage: e.target.value })} />
                <Counter value={form.firstMessage} max={LIMITS.firstMessage} />
              </Field>
            </div>
            <div>
              <p className="mb-1.5 text-xs font-medium text-app-text-muted">Preview</p>
              <ChatPreview name={number?.name || number?.display} greeting={form.greeting} firstMessage={form.firstMessage} />
            </div>
          </div>
        )}

        {step === 2 && (
          <div className="space-y-4">
            <PlacePicker hid={hid} value={form.places} onChange={(places) => set({ places })} />
            {oneCity(form) && (
              <Field label="Distance around the city" as="div">
                <Segmented
                  label="Distance around the city"
                  options={RADIUS.map((km) => ({ value: km, label: `${km} km` }))}
                  value={form.radiusKm}
                  onChange={(radiusKm) => set({ radiusKm })}
                />
              </Field>
            )}
            <div className="grid max-w-sm grid-cols-2 gap-3">
              <Field label="Youngest age" as="div">
                <Select aria-label="Youngest age" value={form.ageMin} options={AGES.map((a) => ({ value: a, label: String(a) }))} onChange={(e) => set({ ageMin: Number(e.target.value) })} />
              </Field>
              <Field label="Oldest age" as="div">
                <Select aria-label="Oldest age" value={form.ageMax} options={AGES.map((a) => ({ value: a, label: a === 65 ? "65+" : String(a) }))} onChange={(e) => set({ ageMax: Number(e.target.value) })} />
              </Field>
            </div>
          </div>
        )}

        {step === 3 && (
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Ad account that pays" as="div" className="sm:col-span-2" hint="Meta charges this account's own payment method. Eazotel does not take the money.">
              <Select
                aria-label="Ad account"
                value={form.adAccountId}
                options={accounts.map((a) => ({ value: a.id, label: `${a.name} (${a.currency})` }))}
                onChange={(e) => set({ adAccountId: e.target.value })}
              />
            </Field>
            <Field label="Name, only you see it" className="sm:col-span-2">
              <Input value={form.name} maxLength={LIMITS.name} placeholder="e.g. Weekend stay, January" onChange={(e) => set({ name: e.target.value })} />
            </Field>
            <Field label={`Daily budget (${currency})`} as="div" hint={budget ? `That is ${total}` : "The average to spend each day"}>
              <Input type="number" min="1" inputMode="decimal" aria-label={`Daily budget in ${currency}`} value={form.dailyBudget} onChange={(e) => set({ dailyBudget: e.target.value })} />
              <div className="mt-2 flex flex-wrap gap-1.5">
                {budgetPicks(currency).map((amount) => (
                  <Chip key={amount} selected={budget === amount} onClick={() => set({ dailyBudget: String(amount) })}>
                    {budgetIn(amount, currency)}
                  </Chip>
                ))}
              </div>
            </Field>
            <Field label="Run for" as="div" hint="Counted from the moment you switch the ad on.">
              <Select aria-label="Run for" value={form.days} placeholder="No end date" options={DAYS} onChange={(e) => set({ days: e.target.value })} />
            </Field>
          </div>
        )}

        {last && (
          <div className="grid gap-5 lg:grid-cols-2">
            <div className="space-y-4">
              <dl className="grid gap-3 text-sm sm:grid-cols-2">
                <Fact label="Name">{form.name}</Fact>
                <Fact label="Budget">{`${perDay} a day, ${total}`}</Fact>
                <Fact label="Runs for">{DAYS.find((d) => d.value === form.days)?.label}</Fact>
                <Fact label="Paid by">{account?.name}</Fact>
                <Fact label="Places">
                  {form.places.map((p) => p.name).join("; ")}
                  {oneCity(form) && ` (${form.radiusKm} km around)`}
                </Fact>
                <Fact label="Ages">{`${form.ageMin} to ${form.ageMax === 65 ? "65+" : form.ageMax}`}</Fact>
                <Fact label="Chats go to">{number?.display}</Fact>
              </dl>
              <Notice>
                The ad is made <b>paused</b> in your Meta ad account and spends nothing until you switch it on. Meta then reviews it before
                it shows. On some days Meta spends a little more than the daily budget, on others less.
              </Notice>
              {refused && (
                <Notice tone="warning" role="alert" title="The ad was not created">
                  {refused}
                </Notice>
              )}
            </div>
            <FeedPreview page={options.page?.name} picture={pictureUrl} message={form.message} headline={form.headline} />
          </div>
        )}

        {current.length > 0 && (
          <ul className="list-inside list-disc text-xs text-amber-700 dark:text-amber-300">
            {current.map((p) => (
              <li key={p}>{p}</li>
            ))}
          </ul>
        )}
      </div>
    );
  };

  return (
    <Dialog
      open={open}
      onClose={creating ? () => {} : onClose}
      title="New WhatsApp ad"
      description="Shows on Facebook and Instagram and opens a chat with your hotel"
      size="lg"
      sheetOnPhone
      stickyFooter
      footer={footer}
    >
      {body()}
    </Dialog>
  );
};

export default CreateWhatsAppAdDialog;
