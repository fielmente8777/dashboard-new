import { Save } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { useSelector } from "react-redux";
import Card from "../../components/ui/Card";
import { Field, Input, Textarea } from "../../components/ui/Field";
import PageShell from "../../components/ui/PageShell";
import SaveBar from "../../components/ui/SaveBar";
import { ErrorState, Skeleton } from "../../components/ui/States";
import Switch from "../../components/ui/Switch";
import Button from "../../components/ui/Button";
import { useConfirm } from "../../context/ConfirmContext";
import { getApiErrorMessage } from "../../redux/api/baseApi";
import { useGetWebsiteProfileQuery, useUpdateWebsiteProfileMutation } from "../../redux/api/websiteApi";
import { selectHid } from "../../redux/slice/UserSlice";
import ContentPhotoField from "./components/ContentPhotoField";
import { useCmsAction } from "./hooks/useCmsAction";

const CONTACT = [
  { key: "phone", label: "Phone", placeholder: "+91 98xxxxxxx" },
  { key: "whatsapp", label: "WhatsApp number", placeholder: "+91 98xxxxxxx" },
  { key: "email", label: "Email", placeholder: "stay@yourhotel.com", type: "email" },
  { key: "city", label: "City" },
  { key: "address", label: "Address", multiline: true },
  { key: "aboutText", label: "About text (footer)", multiline: true },
  { key: "newsletterText", label: "Newsletter text", multiline: true },
];

const SOCIAL = [
  { key: "facebook", label: "Facebook", host: "facebook.com" },
  { key: "instagram", label: "Instagram", host: "instagram.com" },
  { key: "youtube", label: "YouTube", host: "youtube.com" },
  { key: "linkedin", label: "LinkedIn", host: "linkedin.com" },
  { key: "twitter", label: "X (Twitter)", host: "x.com" },
  { key: "tripadvisor", label: "Tripadvisor", host: "tripadvisor.in" },
  { key: "pinterest", label: "Pinterest", host: "pinterest.com" },
  { key: "whatsapp", label: "WhatsApp link", host: "wa.me" },
  { key: "snapchat", label: "Snapchat", host: "snapchat.com" },
  { key: "reddit", label: "Reddit", host: "reddit.com" },
  { key: "tumblr", label: "Tumblr", host: "tumblr.com" },
];

// what the website's review section uses: links, a Google Place ID or an Instagram feed token,
// so these are saved exactly as typed
const REVIEWS = [
  { key: "google", label: "Google reviews", placeholder: "Google Place ID (ChIJ…) or reviews link" },
  { key: "tripadvisor", label: "Tripadvisor reviews", placeholder: "Tripadvisor link or ID" },
  { key: "facebook", label: "Facebook reviews", placeholder: "Facebook reviews link" },
  { key: "instagram", label: "Instagram feed", placeholder: "Instagram feed token or link" },
  { key: "write", label: "\"Write a review\" link", placeholder: "https://g.page/r/…/review" },
];

const TRACKING = [
  { key: "tagManager", label: "Google Tag Manager", placeholder: "GTM-XXXXXXX" },
  { key: "analytics", label: "Google Analytics", placeholder: "G-XXXXXXXXXX" },
  { key: "searchConsole", label: "Google Search Console", placeholder: "verification code" },
  { key: "pixel", label: "Meta (Facebook) Pixel", placeholder: "Pixel ID" },
  { key: "clarity", label: "Microsoft Clarity", placeholder: "project ID" },
  { key: "pagespeed", label: "PageSpeed Insights", placeholder: "" },
];

const isLink = (v) => !v || /^(https?:\/\/)?\S+\.\S+$/.test(v.trim());
const isEmail = (v) => !v || /^\S+@\S+\.\S+$/.test(v.trim());

// only what changed, in the PATCH /website/profile shape
const changes = (saved, form) => {
  const patch = {};
  for (const section of ["footer", "reviews", "tracking"]) {
    const diff = Object.fromEntries(Object.entries(form[section]).filter(([k, v]) => v !== saved[section][k]).map(([k, v]) => [k, v.trim()]));
    if (Object.keys(diff).length) patch[section] = diff;
  }
  const social = {};
  for (const [k, link] of Object.entries(form.social)) {
    const was = saved.social[k];
    const one = {};
    if (link.url !== was.url) one.url = link.url.trim();
    if (link.show !== was.show && link.show !== null) one.show = link.show;
    if (Object.keys(one).length) social[k] = one;
  }
  if (Object.keys(social).length) patch.social = social;
  return patch;
};

// Profile and links on gian-new (/api/v1/website/profile): footer contact details and logo, social
// links (with "show on website"), review links and tracking codes. Only changed fields are saved.
const Profile = () => {
  const hid = useSelector(selectHid);
  const { confirm } = useConfirm();
  const run = useCmsAction();
  const profile = useGetWebsiteProfileQuery(hid, { skip: !hid, refetchOnMountOrArgChange: true });
  const [save, { isLoading: isSaving }] = useUpdateWebsiteProfileMutation();
  const [form, setForm] = useState(null);

  // the saved values into the form (again after every save or property switch)
  useEffect(() => {
    setForm(profile.data ? structuredClone(profile.data) : null);
  }, [profile.data]);

  const patch = useMemo(() => (form && profile.data ? changes(profile.data, form) : {}), [form, profile.data]);
  const hasChanges = Object.keys(patch).length > 0;
  // only the fields being changed are checked: an old odd value saved earlier must not block
  // saving the rest (e.g. a new logo)
  const problem = useMemo(() => {
    if (patch.footer?.email !== undefined && !isEmail(patch.footer.email)) return "Check the email address";
    const badSocial = SOCIAL.find((s) => patch.social?.[s.key]?.url !== undefined && !isLink(patch.social[s.key].url));
    return badSocial ? `Check the ${badSocial.label} link` : null;
  }, [patch]);
  const isChanged = (section, key) => (section === "social" ? patch.social?.[key]?.url !== undefined : patch[section]?.[key] !== undefined);

  const set = (section, key, value) => setForm((f) => ({ ...f, [section]: { ...f[section], [key]: value } }));
  const setLink = (key, patchOne) => setForm((f) => ({ ...f, social: { ...f.social, [key]: { ...f.social[key], ...patchOne } } }));

  const onSave = () => run(save({ hid, ...patch }), { success: "Profile saved", error: "Could not save the profile." });
  const onDiscard = async () => {
    if (await confirm("Throw away the changes you made?", { title: "Discard changes?", confirmText: "Discard" })) setForm(structuredClone(profile.data));
  };

  if (profile.isError) {
    return (
      <PageShell title="Profile and Links">
        <ErrorState message={getApiErrorMessage(profile.error, "Could not load the profile.")} onRetry={profile.refetch} />
      </PageShell>
    );
  }

  return (
    <PageShell
      title="Profile and Links"
      description="Contact details, logo, social links and tracking codes used across your website and booking engine."
      actions={
        <Button icon={Save} loading={isSaving} disabled={!hasChanges || Boolean(problem)} onClick={onSave}>
          Save changes
        </Button>
      }
    >
      {!form ? (
        <div className="grid gap-5 lg:grid-cols-2">
          <Skeleton className="h-96" />
          <Skeleton className="h-96" />
        </div>
      ) : (
        <div className="space-y-5">
          <div className="grid items-start gap-5 lg:grid-cols-2">
            <div className="space-y-5">
              <Card title="Logo" description="Shown in your website's header and footer.">
                <div className="max-w-xs">
                  <ContentPhotoField
                    value={form.footer.logo}
                    onChange={(logo) => set("footer", "logo", logo)}
                    aspect="aspect-[3/2]"
                    fit="object-contain p-3"
                    hint="PNG or WebP with a transparent or white background works best."
                  />
                </div>
              </Card>

              <Card title="Contact details">
                <div className="grid gap-4 sm:grid-cols-2">
                  {CONTACT.map(({ key, label, placeholder, multiline, type }) => {
                    const Control = multiline ? Textarea : Input;
                    return (
                      <Field
                        key={key}
                        label={label}
                        className={multiline ? "sm:col-span-2" : ""}
                        error={key === "email" && isChanged("footer", "email") && !isEmail(form.footer.email) ? "Check the email address" : null}
                      >
                        <Control type={type} value={form.footer[key]} onChange={(e) => set("footer", key, e.target.value)} placeholder={placeholder ?? ""} />
                      </Field>
                    );
                  })}
                </div>
              </Card>
            </div>

            <div className="space-y-5">
              <Card title="Social links" description="Switch a link off to hide its icon on your website without deleting it.">
                <ul className="space-y-3">
                  {SOCIAL.map(({ key, label, host }) => {
                    const link = form.social[key];
                    return (
                      <li key={key}>
                        <Field label={label} error={!isChanged("social", key) || isLink(link.url) ? null : "Use a full link, e.g. https://" + host + "/yourhotel"}>
                          <div className="flex items-center gap-3">
                            <Input value={link.url} onChange={(e) => setLink(key, { url: e.target.value })} placeholder={`https://${host}/yourhotel`} />
                            <Switch
                              checked={link.show !== false && Boolean(link.url)}
                              disabled={!link.url}
                              onChange={(show) => setLink(key, { show })}
                              label={`Show ${label} on the website`}
                            />
                          </div>
                        </Field>
                      </li>
                    );
                  })}
                </ul>
              </Card>
            </div>
          </div>

          <div className="grid items-start gap-5 lg:grid-cols-2">
            <Card title="Reviews" description="What your website's review section uses: a link, a Google Place ID or a feed token. Saved exactly as you type it.">
              <div className="space-y-4">
                {REVIEWS.map(({ key, label, placeholder }) => (
                  <Field key={key} label={label}>
                    <Input value={form.reviews[key]} onChange={(e) => set("reviews", key, e.target.value)} placeholder={placeholder} />
                  </Field>
                ))}
              </div>
            </Card>
            <Card title="Tracking codes" description="IDs of the analytics tools connected to your website.">
              <div className="space-y-4">
                {TRACKING.map(({ key, label, placeholder }) => (
                  <Field key={key} label={label}>
                    <Input value={form.tracking[key]} onChange={(e) => set("tracking", key, e.target.value)} placeholder={placeholder} />
                  </Field>
                ))}
              </div>
            </Card>
          </div>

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

export default Profile;
