import {
  BadgePercent,
  CalendarCheck,
  CheckCircle2,
  CreditCard,
  ExternalLink,
  FileText,
  Gift,
  ImageOff,
  Images,
  ListChecks,
  MapPin,
  Palette,
  Percent,
  Save,
  Star,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { useSelector } from "react-redux";
import { Link } from "react-router-dom";
import Button from "../../../components/ui/Button";
import { Field, Input, Textarea } from "../../../components/ui/Field";
import Notice from "../../../components/ui/Notice";
import PageShell from "../../../components/ui/PageShell";
import SaveBar from "../../../components/ui/SaveBar";
import SettingsCard from "../../../components/ui/SettingsCard";
import { ErrorState, Skeleton } from "../../../components/ui/States";
import Switch from "../../../components/ui/Switch";
import TagInput from "../../../components/ui/TagInput";
import Tabs from "../../../components/ui/Tabs";
import { useConfirm } from "../../../context/ConfirmContext";
import { useApiAction } from "../../../hooks/useApiAction";
import { getApiErrorMessage } from "../../../redux/api/baseApi";
import { useGetEngineSettingsQuery, useUpdateEngineSettingsMutation } from "../../../redux/api/engineSettingsApi";
import { selectHid } from "../../../redux/slice/UserSlice";
import ContentPhotoField from "../../CMS/components/ContentPhotoField";
import Icon from "../../../components/ui/Icon";
import { PAGES, dashboardPath } from "../../../routes/paths";
import { ExtrasList, LineList, NearbyList, PromoCodeList } from "./SettingsLists";

// The guest booking page (engine.eazotel.com/?id=…&hid=…). VITE_BOOKING_ENGINE_URL changes it.
const ENGINE_URL = (import.meta.env.VITE_BOOKING_ENGINE_URL || "https://engine.eazotel.com").replace(/\/+$/, "");

// every setting the page edits; only the ones that changed are sent
const FIELDS = [
  "bookingsOpen", "enquiriesOpen", "checkInTime", "checkOutTime", "maxNights", "houseRules", "highlights", "nearby",
  "payFull", "payPart", "payAtHotel", "partPercent", "razorpayKeyId", "addTax", "taxRate",
  "logoUrl", "brandColor", "mapEmbedUrl",
  "cancellationPolicy", "privacyPolicy", "termsAndConditions", "promoCodes", "extras",
];

const TABS = [
  { value: "stay", label: "Bookings & stay" },
  { value: "payments", label: "Payments & tax" },
  { value: "look", label: "Look & location" },
  { value: "policies", label: "Policies" },
  { value: "promos", label: "Promo codes" },
  { value: "extras", label: "Add-ons" },
];

const same = (a, b) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);
const strip = (rows) => rows.map(({ _key, ...row }) => row);

const changes = (saved, form, secret) => {
  const patch = {};
  for (const key of FIELDS) {
    if (same(saved[key], form[key])) continue;
    patch[key] = key === "promoCodes" || key === "extras" ? strip(form[key]) : form[key];
  }
  if (patch.houseRules) patch.houseRules = patch.houseRules.map((l) => l.trim()).filter(Boolean);
  if (patch.nearby) patch.nearby = patch.nearby.filter((n) => n.name.trim());
  if (patch.logoUrl === "") patch.logoUrl = null;
  if (secret.trim()) patch.razorpayKeySecret = secret.trim();
  return patch;
};

// what the server would refuse, said before saving
const problemOf = (form, patch) => {
  if (patch.checkInTime !== undefined && !/^\d{2}:\d{2}$/.test(form.checkInTime)) return "Choose a check-in time";
  if (patch.checkOutTime !== undefined && !/^\d{2}:\d{2}$/.test(form.checkOutTime)) return "Choose a check-out time";
  if (patch.maxNights !== undefined && !(form.maxNights >= 1 && form.maxNights <= 90)) return "Longest stay: 1 to 90 nights";
  if (patch.taxRate !== undefined && !(form.taxRate >= 0 && form.taxRate <= 28)) return "GST: 0 to 28%";
  if (patch.partPercent !== undefined && !(form.partPercent >= 5 && form.partPercent <= 95)) return "Part payment: 5 to 95%";
  if (patch.razorpayKeyId && !/^rzp_(live|test)_[A-Za-z0-9]+$/.test(form.razorpayKeyId.trim())) return "A Razorpay Key ID starts with rzp_live_ or rzp_test_";
  const badCode = (patch.promoCodes ?? []).find((p) => !/^[A-Z0-9_-]{3,20}$/.test(p.code));
  if (badCode) return `Promo code "${badCode.code || "(empty)"}": 3 to 20 letters or numbers`;
  const badExtra = (patch.extras ?? []).find((e) => !e.name.trim());
  if (badExtra) return "Give every add-on a name";
  return null;
};

const Row = ({ title, hint, children }) => (
  <div className="flex items-start justify-between gap-4 py-3 first:pt-0 last:pb-0">
    <div className="min-w-0">
      <p className="text-sm font-medium text-app-text">{title}</p>
      {hint && <p className="mt-0.5 text-sm text-app-text-muted">{hint}</p>}
    </div>
    <div className="shrink-0">{children}</div>
  </div>
);

// The banner is one of the property's Gallery photos, chosen in Gallery ("Use on booking engine"),
// so photos are uploaded and managed in one place. Here it is only shown, with a way there.
const BannerFromGallery = ({ url, unsaved }) => {
  const [broken, setBroken] = useState(false);
  return (
    <div className="space-y-2">
      <div className="relative aspect-video overflow-hidden rounded-xl border border-app-border! bg-app-surface-secondary">
        {url && !broken ? (
          <img src={url} alt="Booking engine banner" className="h-full w-full object-cover" onError={() => setBroken(true)} />
        ) : (
          <div className="flex h-full flex-col items-center justify-center gap-1 text-app-text-faint">
            <Icon icon={ImageOff} size="xl" />
            <span className="text-xs">{broken ? "This photo no longer exists" : "No banner yet"}</span>
          </div>
        )}
      </div>
      <Link
        to={dashboardPath(PAGES.CMS_GALLERY)}
        className="inline-flex h-8 items-center gap-2 rounded-lg border border-app-border! bg-app-surface px-3 text-xs font-medium text-app-text hover:bg-app-surface-secondary"
      >
        <Icon icon={Images} /> {url ? "Change in Gallery" : "Choose in Gallery"}
      </Link>
      <p className="text-xs text-app-text-faint">
        In Gallery, tap <Icon icon={Star} size="xs" className="inline" /> on any photo to make it the banner. Upload new photos there too.
        {unsaved && " Save your changes here first."}
      </p>
    </div>
  );
};

// Booking engine → Engine settings: everything the guest booking page offers and shows, on
// gian-new. The same settings are editable by Eazotel staff from the admin console.
const EngineSettings = () => {
  const hid = useSelector(selectHid);
  const { confirm } = useConfirm();
  const run = useApiAction();
  const settings = useGetEngineSettingsQuery(hid, { skip: !hid, refetchOnMountOrArgChange: true });
  const [save, { isLoading: isSaving }] = useUpdateEngineSettingsMutation();
  const [form, setForm] = useState(null);
  const [secret, setSecret] = useState("");
  const [tab, setTab] = useState("stay");

  useEffect(() => {
    setForm(settings.data ? structuredClone(settings.data) : null);
    setSecret("");
  }, [settings.data]);

  const patch = useMemo(() => (form && settings.data ? changes(settings.data, form, secret) : {}), [form, settings.data, secret]);
  const hasChanges = Object.keys(patch).length > 0;
  const problem = useMemo(() => (form ? problemOf(form, patch) : null), [form, patch]);
  const set = (key, value) => setForm((f) => ({ ...f, [key]: value }));

  const onSave = () => run(save({ hid, ...patch }), { success: "Booking engine settings saved", error: "Could not save the settings." });
  const onDiscard = async () => {
    if (await confirm("Throw away the changes you made?", { title: "Discard changes?", confirmText: "Discard" })) {
      setForm(structuredClone(settings.data));
      setSecret("");
    }
  };

  if (settings.isError) {
    return (
      <PageShell title="Engine settings">
        <ErrorState message={getApiErrorMessage(settings.error, "Could not load the booking engine settings.")} onRetry={settings.refetch} />
      </PageShell>
    );
  }

  const link = form ? `${ENGINE_URL}/?id=${encodeURIComponent(form.ndid)}&hid=${encodeURIComponent(form.hid)}` : null;
  const onlineKeys = form && (form.razorpayKeyId.trim() || "") && (form.hasRazorpaySecret || secret.trim());

  return (
    <PageShell
      title="Engine settings"
      description="What your booking page offers guests: payments, tax, times, rules, look, map, policies, promo codes and add-ons."
      actions={
        <>
          {link && (
            <Button variant="secondary" icon={ExternalLink} onClick={() => window.open(link, "_blank", "noopener")}>
              Open booking page
            </Button>
          )}
          <Button icon={Save} loading={isSaving} disabled={!hasChanges || Boolean(problem)} onClick={onSave}>
            Save changes
          </Button>
        </>
      }
    >
      {!form ? (
        <Skeleton className="h-96" />
      ) : (
        <div className="space-y-5">
          <Tabs
            tabs={TABS.map((t) => ({
              ...t,
              count: t.value === "promos" ? form.promoCodes.length : t.value === "extras" ? form.extras.length : 0,
            }))}
            value={tab}
            onChange={setTab}
          />
          {form.updatedAt && (
            <p className="text-xs text-app-text-muted">
              Last changed {new Date(form.updatedAt).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" })}
              {form.updatedBy ? ` by ${form.updatedBy}` : ""}
            </p>
          )}

          {tab === "stay" && (
            <div className="grid items-start gap-5 lg:grid-cols-2">
              <SettingsCard icon={CalendarCheck} title="Bookings" description="Pause bookings any time; the page then says bookings are paused.">
                <div className="divide-y divide-app-border">
                  <Row title="Take bookings online" hint="Guests can book and pay on your booking page.">
                    <Switch checked={form.bookingsOpen} onChange={(v) => set("bookingsOpen", v)} label="Take bookings online" />
                  </Row>
                  <Row title="Take group enquiries" hint="The “Travelling as a group?” form; enquiries go to Leads.">
                    <Switch checked={form.enquiriesOpen} onChange={(v) => set("enquiriesOpen", v)} label="Take group enquiries" />
                  </Row>
                </div>
                <div className="mt-4 grid gap-3 sm:grid-cols-3">
                  <Field label="Check-in from">
                    <Input type="time" value={form.checkInTime} onChange={(e) => set("checkInTime", e.target.value)} />
                  </Field>
                  <Field label="Check-out by">
                    <Input type="time" value={form.checkOutTime} onChange={(e) => set("checkOutTime", e.target.value)} />
                  </Field>
                  <Field label="Longest stay (nights)">
                    <Input type="number" min={1} max={90} value={form.maxNights} onChange={(e) => set("maxNights", Number(e.target.value))} />
                  </Field>
                </div>
              </SettingsCard>

              <SettingsCard icon={ListChecks} title="House rules & highlights" description="Shown under “Property rules” and near your hotel's name.">
                <div className="space-y-5">
                  <Field as="div" label="House rules">
                    <LineList
                      value={form.houseRules}
                      onChange={(v) => set("houseRules", v)}
                      placeholder="Valid government photo ID required at check-in."
                      addLabel="Add a rule"
                      empty="No house rules."
                    />
                  </Field>
                  <Field as="div" label="Highlights" hint="Short points, e.g. “Beach access” or “Free breakfast”. Up to 8.">
                    <TagInput value={form.highlights} onChange={(v) => set("highlights", v.slice(0, 8))} placeholder="Add a highlight" />
                  </Field>
                </div>
              </SettingsCard>
            </div>
          )}

          {tab === "payments" && (
            <div className="grid items-start gap-5 lg:grid-cols-2">
              <SettingsCard icon={CreditCard} title="How guests pay" description="Online payments go straight to your own Razorpay account.">
                <div className="divide-y divide-app-border">
                  <Row title="Pay in full online" hint="UPI, cards and netbanking through Razorpay.">
                    <Switch checked={form.payFull} onChange={(v) => setForm((f) => ({ ...f, payFull: v, payPart: v ? f.payPart : false }))} label="Pay in full online" />
                  </Row>
                  <Row title="Pay part now, rest at the hotel" hint={`Guests pay ${form.partPercent}% online when they book.`}>
                    <Switch checked={form.payPart} disabled={!form.payFull} onChange={(v) => set("payPart", v)} label="Pay part now" />
                  </Row>
                  <Row title="Pay at the hotel" hint="The booking is confirmed without paying online.">
                    <Switch checked={form.payAtHotel} onChange={(v) => set("payAtHotel", v)} label="Pay at the hotel" />
                  </Row>
                </div>
                {form.payPart && (
                  <Field label="Paid now (%)" className="mt-4 max-w-40">
                    <Input type="number" min={5} max={95} value={form.partPercent} onChange={(e) => set("partPercent", Number(e.target.value))} />
                  </Field>
                )}
                {!form.payFull && !form.payAtHotel && (
                  <Notice tone="warning" className="mt-4">Guests can't book until at least one way of paying is on.</Notice>
                )}
              </SettingsCard>

              <div className="space-y-5">
                <SettingsCard icon={CreditCard} title="Razorpay keys" description="Razorpay Dashboard → Account & Settings → API Keys.">
                  <div className="space-y-3">
                    <Field label="Key ID">
                      <Input value={form.razorpayKeyId} placeholder="rzp_live_…" className="font-mono" onChange={(e) => set("razorpayKeyId", e.target.value.trim())} />
                    </Field>
                    <Field label="Key Secret" hint={form.hasRazorpaySecret ? "A secret is saved. Type a new one only to replace it." : "Never shown again after saving."}>
                      <Input type="password" autoComplete="new-password" value={secret} placeholder={form.hasRazorpaySecret ? "•••••••• (saved)" : ""} onChange={(e) => setSecret(e.target.value)} />
                    </Field>
                    {form.payFull && !onlineKeys && <Notice tone="warning">Add both keys, or online payment stays off on your booking page.</Notice>}
                    {settings.data.razorpayReady && !secret && <Notice tone="accent" icon={CheckCircle2}>Online payment is ready.</Notice>}
                  </div>
                </SettingsCard>
                <SettingsCard icon={Percent} title="Tax (GST)" description="Added on top of room and add-on prices.">
                  <Row title="Add GST" hint="Prices you set stay before tax.">
                    <Switch checked={form.addTax} onChange={(v) => set("addTax", v)} label="Add GST" />
                  </Row>
                  {form.addTax && (
                    <Field label="GST rate (%)" className="mt-3 max-w-40">
                      <Input type="number" min={0} max={28} step="0.5" value={form.taxRate} onChange={(e) => set("taxRate", Number(e.target.value))} />
                    </Field>
                  )}
                </SettingsCard>
              </div>
            </div>
          )}

          {tab === "look" && (
            <div className="grid items-start gap-5 lg:grid-cols-2">
              <SettingsCard icon={Palette} title="Logo, banner and colour">
                <div className="space-y-5">
                  <Field as="div" label="Logo" hint={form.logoUrl ? "Shown in the header, footer and browser tab." : "Empty: your website logo is used."}>
                    <ContentPhotoField value={form.logoUrl || form.websiteLogoUrl || ""} aspect="aspect-[3/1]" fit="object-contain p-3" onChange={(url) => set("logoUrl", url || null)} />
                  </Field>
                  <Field as="div" label="Banner photo" hint="The first, biggest photo on the booking page. Chosen in Gallery, where all your photos live.">
                    <BannerFromGallery url={settings.data.bannerUrl} unsaved={hasChanges} />
                  </Field>
                  <Field label="Brand colour" hint="Your hotel's name in the header.">
                    <span className="flex items-center gap-2">
                      <input
                        type="color"
                        value={form.brandColor || "#0a3a75"}
                        onChange={(e) => set("brandColor", e.target.value)}
                        className="h-9 w-12 shrink-0 cursor-pointer rounded-lg border border-app-border! bg-app-surface p-1"
                        aria-label="Brand colour"
                      />
                      <Input readOnly tabIndex={-1} value={(form.brandColor || "Default").toUpperCase()} className="font-mono" aria-hidden="true" />
                      {form.brandColor && (
                        <Button type="button" size="sm" variant="ghost" onClick={() => set("brandColor", null)}>
                          Reset
                        </Button>
                      )}
                    </span>
                  </Field>
                </div>
              </SettingsCard>
              <SettingsCard icon={MapPin} title="Map and nearby places" description="The map shows only when one is set.">
                <div className="space-y-4">
                  <Field label="Google map" hint="Google Maps → Share → Embed a map → copy HTML, and paste it here. Or just type your address.">
                    <Textarea rows={3} value={form.mapEmbedUrl ?? ""} placeholder="<iframe src=&quot;https://www.google.com/maps/embed?…" onChange={(e) => set("mapEmbedUrl", e.target.value)} />
                  </Field>
                  {settings.data.mapEmbedUrl && same(form.mapEmbedUrl, settings.data.mapEmbedUrl) && (
                    <iframe title="Map preview" src={settings.data.mapEmbedUrl} className="h-48 w-full rounded-xl border border-app-border!" loading="lazy" />
                  )}
                  <Field
                    as="div"
                    label="Nearby places (optional)"
                    hint="Shown under the map on your booking page, e.g. “Airport · 40 min drive”, so guests can judge your location before they book. Leave it empty and the section is not shown."
                  >
                    <NearbyList value={form.nearby} onChange={(v) => set("nearby", v)} />
                  </Field>
                </div>
              </SettingsCard>
            </div>
          )}

          {tab === "policies" && (
            <SettingsCard icon={FileText} title="Policies" description="Shown on the booking page and its Policies page. Leave a blank line between paragraphs.">
              <div className="grid gap-4 lg:grid-cols-3">
                <Field label="Cancellation and refund">
                  <Textarea rows={12} value={form.cancellationPolicy} onChange={(e) => set("cancellationPolicy", e.target.value)} />
                </Field>
                <Field label="Privacy">
                  <Textarea rows={12} value={form.privacyPolicy} onChange={(e) => set("privacyPolicy", e.target.value)} />
                </Field>
                <Field label="Terms and conditions">
                  <Textarea rows={12} value={form.termsAndConditions} onChange={(e) => set("termsAndConditions", e.target.value)} />
                </Field>
              </div>
            </SettingsCard>
          )}

          {tab === "promos" && (
            <SettingsCard icon={BadgePercent} title="Promo codes" description="A percent off the room price, before tax. The code box appears at checkout while any code works.">
              <PromoCodeList value={form.promoCodes} onChange={(v) => set("promoCodes", v)} />
            </SettingsCard>
          )}

          {tab === "extras" && (
            <SettingsCard icon={Gift} title="Add-ons" description="Guests choose them after picking a room. GST is added at your rate.">
              <ExtrasList value={form.extras} onChange={(v) => set("extras", v)} />
            </SettingsCard>
          )}

          <SaveBar
            show={hasChanges}
            message={problem ?? "You have unsaved changes."}
            onSave={onSave}
            onDiscard={onDiscard}
            saving={isSaving}
            disabled={Boolean(problem)}
            saveIcon={Save}
          />
        </div>
      )}
    </PageShell>
  );
};

export default EngineSettings;
