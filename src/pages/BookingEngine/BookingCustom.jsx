import { ExternalLink, ImageOff, Palette, RotateCcw, Settings2 } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { useSelector } from "react-redux";
import { Link } from "react-router-dom";
import Button from "../../components/ui/Button";
import Icon from "../../components/ui/Icon";
import PageShell from "../../components/ui/PageShell";
import SaveBar from "../../components/ui/SaveBar";
import SettingsCard from "../../components/ui/SettingsCard";
import { ErrorState, Skeleton } from "../../components/ui/States";
import { useConfirm } from "../../context/ConfirmContext";
import { useApiAction } from "../../hooks/useApiAction";
import { getApiErrorMessage } from "../../redux/api/baseApi";
import { useGetEngineSettingsQuery, useUpdateEngineSettingsMutation } from "../../redux/api/engineSettingsApi";
import { selectHid } from "../../redux/slice/UserSlice";
import { PAGES, dashboardPath } from "../../routes/paths";
import ContentPhotoField from "../CMS/components/ContentPhotoField";

// The guest booking page (engine.eazotel.com/?id=…&hid=…). VITE_BOOKING_ENGINE_URL changes it.
const ENGINE_URL = (import.meta.env.VITE_BOOKING_ENGINE_URL || "https://engine.eazotel.com").replace(/\/+$/, "");
// the booking page's own colour when the hotel has not picked one (bookingengine globals.css --brand)
const DEFAULT_COLOR = "#9c533e";
const SWATCHES = ["#9c533e", "#0a3a75", "#1f6f50", "#7a2e8a", "#b8860b", "#c0392b", "#20232a", "#0e7490"];
// the three things this page changes; everything else is in Engine settings
const FIELDS = ["logoUrl", "bannerUrl", "brandColor"];

const valueOf = (data) => Object.fromEntries(FIELDS.map((key) => [key, data?.[key] ?? null]));

// A small copy of the top of the booking page, drawn from what is on screen (saved or not).
const Preview = ({ name, logo, banner, color }) => {
  const [brokenLogo, setBrokenLogo] = useState(false);
  const [brokenBanner, setBrokenBanner] = useState(false);
  useEffect(() => setBrokenLogo(false), [logo]);
  useEffect(() => setBrokenBanner(false), [banner]);

  return (
    <div className="overflow-hidden rounded-xl border border-app-border! bg-white text-[#1d1b19] shadow-sm">
      <div className="flex items-center gap-1.5 border-b border-black/5 bg-[#f4f1ec] px-3 py-2">
        <span className="size-2 rounded-full bg-red-400" />
        <span className="size-2 rounded-full bg-amber-400" />
        <span className="size-2 rounded-full bg-emerald-400" />
        <span className="ml-2 truncate rounded bg-white px-2 py-0.5 text-[10px] text-black/50">engine.eazotel.com</span>
      </div>
      <div className="flex items-center justify-between gap-2 px-4 py-3">
        {logo && !brokenLogo ? (
          <img src={logo} alt="" className="h-8 max-w-[55%] object-contain" onError={() => setBrokenLogo(true)} />
        ) : (
          <span className="truncate font-serif text-lg font-semibold" style={{ color }}>
            {name}
          </span>
        )}
        <span className="flex shrink-0 gap-3 text-[10px] text-black/50">
          <span>Rooms</span>
          <span>Offers</span>
          <span>My trips</span>
        </span>
      </div>
      <div className="relative aspect-[16/8] bg-[#e9e3da]">
        {banner && !brokenBanner ? (
          <img src={banner} alt="" className="h-full w-full object-cover" onError={() => setBrokenBanner(true)} />
        ) : (
          <div className="flex h-full flex-col items-center justify-center gap-1 text-black/40">
            <Icon icon={ImageOff} size="xl" />
            <span className="text-xs">No banner photo</span>
          </div>
        )}
        <div className="absolute inset-x-3 bottom-3 grid grid-cols-3 gap-1.5 rounded-lg bg-white/95 p-2 text-[10px] shadow">
          <span className="rounded border border-black/10 px-2 py-1 text-black/50">Check-in</span>
          <span className="rounded border border-black/10 px-2 py-1 text-black/50">Check-out</span>
          <span className="rounded bg-[#1d1b19] px-2 py-1 text-center font-medium text-white">Search</span>
        </div>
      </div>
      <div className="px-4 py-3 text-[11px] text-black/50">Your rooms, prices and offers follow below.</div>
    </div>
  );
};

// Booking engine → Customization: how the guest booking page looks (logo, banner photo, brand
// colour), with a live preview. The rest of the booking page (payments, times, policies, promo
// codes, add-ons) stays in Engine settings. Saved on gian-new through the engine settings.
const BookingCustom = () => {
  const hid = useSelector(selectHid);
  const { confirm } = useConfirm();
  const run = useApiAction();
  const settings = useGetEngineSettingsQuery(hid, { skip: !hid, refetchOnMountOrArgChange: true });
  const [save, { isLoading: isSaving }] = useUpdateEngineSettingsMutation();
  const [form, setForm] = useState(null);

  useEffect(() => {
    setForm(settings.data ? valueOf(settings.data) : null);
  }, [settings.data]);

  const patch = useMemo(() => {
    if (!form || !settings.data) return {};
    const saved = valueOf(settings.data);
    return Object.fromEntries(FIELDS.filter((key) => (form[key] || null) !== (saved[key] || null)).map((key) => [key, form[key] || null]));
  }, [form, settings.data]);
  const hasChanges = Object.keys(patch).length > 0;
  const set = (key, value) => setForm((f) => ({ ...f, [key]: value || null }));

  const onSave = () => run(save({ hid, ...patch }), { success: "Booking page look saved", error: "Could not save the changes." });
  const onDiscard = async () => {
    if (await confirm("Throw away the changes you made?", { title: "Discard changes?", confirmText: "Discard" })) {
      setForm(valueOf(settings.data));
    }
  };

  if (settings.isError) {
    return (
      <PageShell title="Customization">
        <ErrorState message={getApiErrorMessage(settings.error, "Could not load your booking page.")} onRetry={settings.refetch} />
      </PageShell>
    );
  }

  const data = settings.data;
  const link = data ? `${ENGINE_URL}/?id=${encodeURIComponent(data.ndid)}&hid=${encodeURIComponent(data.hid)}` : null;
  const color = form?.brandColor || DEFAULT_COLOR;
  const shownLogo = form?.logoUrl || data?.websiteLogoUrl || "";

  return (
    <PageShell
      title="Customization"
      description="How your booking page looks to guests: your logo, the big banner photo and your brand colour. Changes show in the preview first, and on the booking page once saved."
      actions={
        link && (
          <Button variant="secondary" icon={ExternalLink} onClick={() => window.open(link, "_blank", "noopener")}>
            Open booking page
          </Button>
        )
      }
    >
      {!form ? (
        <Skeleton className="h-96" />
      ) : (
        <div className="space-y-5">
          <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
            <div className="space-y-5">
              <SettingsCard
                title="1. Logo"
                description={form.logoUrl ? "Shown at the top of the booking page and on the browser tab." : "None chosen: your website logo is used. Without either, your hotel name is shown."}
              >
                <ContentPhotoField value={form.logoUrl || ""} aspect="aspect-[3/1]" fit="object-contain p-3" onChange={(url) => set("logoUrl", url)} />
              </SettingsCard>

              <SettingsCard title="2. Banner photo" description="The first, biggest photo guests see. A wide photo of your property works best.">
                <ContentPhotoField value={form.bannerUrl || ""} onChange={(url) => set("bannerUrl", url)} />
              </SettingsCard>

              <SettingsCard
                icon={Palette}
                title="3. Brand colour"
                description="Colours your hotel name at the top of the page when there is no logo."
              >
                <div className="space-y-3">
                  <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Brand colour">
                    {SWATCHES.map((swatch) => (
                      <button
                        key={swatch}
                        type="button"
                        role="radio"
                        aria-checked={color.toLowerCase() === swatch}
                        aria-label={swatch}
                        title={swatch}
                        onClick={() => set("brandColor", swatch === DEFAULT_COLOR ? null : swatch)}
                        className={`size-8 rounded-full border-2 transition ${color.toLowerCase() === swatch ? "border-app-text scale-110" : "border-transparent"}`}
                        style={{ backgroundColor: swatch }}
                      />
                    ))}
                    <label className="flex h-8 cursor-pointer items-center gap-2 rounded-full border border-app-border! px-2 text-xs text-app-text-muted hover:bg-app-surface-secondary">
                      <input
                        type="color"
                        value={color}
                        onChange={(e) => set("brandColor", e.target.value)}
                        className="size-5 cursor-pointer rounded-full border-0 bg-transparent p-0"
                        aria-label="Any colour"
                      />
                      Any colour
                    </label>
                  </div>
                  <div className="flex items-center gap-2 text-xs text-app-text-muted">
                    <span className="font-mono">{color.toUpperCase()}</span>
                    {form.brandColor && (
                      <Button type="button" size="sm" variant="ghost" icon={RotateCcw} onClick={() => set("brandColor", null)}>
                        Use the default
                      </Button>
                    )}
                  </div>
                </div>
              </SettingsCard>
            </div>

            <div className="space-y-3 lg:sticky lg:top-4">
              <p className="text-sm font-medium text-app-text">Preview</p>
              <Preview name={data.name} logo={shownLogo} banner={form.bannerUrl} color={color} />
              <Link
                to={dashboardPath(PAGES.BOOKING_ENGINE_SETTINGS)}
                className="flex items-start gap-3 rounded-xl border border-app-border! bg-app-surface p-3 text-sm hover:border-blue-500!"
              >
                <Icon icon={Settings2} className="mt-0.5 text-blue-500" />
                <span>
                  <span className="block font-medium text-app-text">Looking for payments, check-in times or policies?</span>
                  <span className="text-app-text-muted">They are in Engine settings, with promo codes, add-ons and the map.</span>
                </span>
              </Link>
            </div>
          </div>

          <SaveBar show={hasChanges} onSave={onSave} onDiscard={onDiscard} saving={isSaving} />
        </div>
      )}
    </PageShell>
  );
};

export default BookingCustom;
