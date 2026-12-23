import { Camera, Pencil, Plug, Plus, Store, Wand2, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { FaFacebook } from "react-icons/fa6";
import Button from "../../../../components/ui/Button";
import Card from "../../../../components/ui/Card";
import { Field, Input, Textarea } from "../../../../components/ui/Field";
import Icon from "../../../../components/ui/Icon";
import IconButton from "../../../../components/ui/IconButton";
import Notice from "../../../../components/ui/Notice";
import SelectMenu from "../../../../components/ui/SelectMenu";
import { ErrorState } from "../../../../components/ui/States";
import { useToast } from "../../../../context/ToastContext";
import { HotelProfileFill, PROFILE_LIMITS, WHATSAPP_VERTICALS, pageCanFillProfile } from "./profileFill";

const MAX_IMAGE = 5 * 1024 * 1024;

const toForm = (profile) => ({
  about: profile?.about || "",
  description: profile?.description || "",
  vertical: profile?.vertical && profile.vertical !== "UNDEFINED" ? profile.vertical : "",
  websites: profile?.websites?.length ? [...profile.websites] : [""],
  address: profile?.address || "",
  email: profile?.email || "",
  image: null,
});

// the fields guests read; when most are empty the card offers to fill them
const GUEST_FIELDS = ["about", "description", "email", "address", "websites"];

const verticalLabel = (value) => WHATSAPP_VERTICALS.find((v) => v.value === value)?.label || value;

// one detail row: a value, or a quiet "not added yet" so an empty profile reads as empty,
// with what the hotel's Facebook Page says when it has it
const ProfileDetail = ({ label, children, wide, fromPage }) => (
  <div className={`min-w-0 ${wide ? "sm:col-span-2" : ""}`}>
    <dt className="text-xs text-app-text-muted">{label}</dt>
    <dd className="mt-0.5 break-words text-sm">
      {children ? (
        <span className="font-medium text-app-text">{children}</span>
      ) : (
        <>
          <span className="text-app-text-faint italic">Not added on WhatsApp</span>
          {fromPage && (
            <span className="mt-0.5 flex items-start gap-1 text-xs text-app-text-muted">
              <FaFacebook className="mt-0.5 size-3 shrink-0 text-[#1877F2]" aria-hidden />
              <span className="min-w-0">
                <span className="sr-only">On your Facebook Page: </span>
                {fromPage}
              </span>
            </span>
          )}
        </>
      )}
    </dd>
  </div>
);

/**
 * The business profile guests see when they open the chat with the hotel.
 * problem: { code: "disconnected" | "meta_unavailable" | …, message } when it couldn't be read.
 * hotelProfile / hid: the hotel's own record, for "Fill from hotel details".
 * facebookPage: what the hotel's Facebook Page says on Meta ({ pageName, about, email, website,
 *   address, description, picture, link }) or null; shown under the empty fields and used first by the fill.
 * sync: { filled, pageLink } after the page filled the empty fields by itself (auto-detect).
 * onSave resolves true when saved (the form then closes).
 */
const WhatsAppProfileCard = ({ profile, problem, hotelProfile, hid, facebookPage, sync, onSave, onRetry, onReconnect, loading }) => {
  const { showToast } = useToast();
  const [isEditing, setIsEditing] = useState(false);
  const [form, setForm] = useState(() => toForm(profile));
  const [preview, setPreview] = useState(null);
  const fileRef = useRef(null);

  // a reloaded profile replaces the form, unless the user is editing it
  useEffect(() => {
    if (!isEditing) setForm(toForm(profile));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [profile]);

  const title = (
    <span className="flex items-center gap-2">
      <Store className="size-4 text-app-text-muted" />
      Business profile
    </span>
  );

  if (problem?.code === "disconnected") {
    return (
      <Card title={title} description="What guests see when they tap your name in WhatsApp.">
        <Notice
          tone="warning"
          title="This number is not on the WhatsApp Cloud API any more"
          actions={
            onReconnect && (
              <Button size="sm" icon={Plug} onClick={onReconnect}>
                Reconnect WhatsApp
              </Button>
            )
          }
        >
          It was removed or moved in Meta, so its profile can't be read or changed here. Reconnect the
          number to manage it again.
        </Notice>
      </Card>
    );
  }

  if (problem) {
    return (
      <Card title={title} description="What guests see when they tap your name in WhatsApp.">
        <ErrorState message={problem.message || "Couldn't load the business profile."} onRetry={onRetry} />
      </Card>
    );
  }

  if (!profile) return null;

  const set = (key) => (e) => setForm({ ...form, [key]: e.target.value });
  const filler = new HotelProfileFill(hotelProfile, hid, facebookPage);
  const page = facebookPage || {};
  // the empty WhatsApp fields the Facebook Page can fill
  const pageCanFill = pageCanFillProfile(profile, page);
  const pageLink = sync?.pageLink || page.link;
  const emptyCount = GUEST_FIELDS.filter((key) =>
    Array.isArray(profile[key]) ? !profile[key].length : !profile[key],
  ).length;

  const pickImage = (e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (file.size > MAX_IMAGE) {
      showToast({ message: "The picture must be smaller than 5 MB.", type: "error" });
      return;
    }
    setForm({ ...form, image: file });
    setPreview(URL.createObjectURL(file));
  };

  const cancel = () => {
    setIsEditing(false);
    setPreview(null);
    setForm(toForm(profile));
  };

  // fills the empty fields from the hotel's record; nothing goes to WhatsApp until Save
  const fillFromHotel = (startFrom = form) => {
    const { form: next, filled } = filler.fill(startFrom);
    setForm(next);
    setIsEditing(true);
    showToast({
      message: filled.length
        ? `Filled ${filled.join(", ")}${pageCanFill ? " from your Facebook Page and hotel details" : " from your hotel details"}. Check them, then save to WhatsApp.`
        : "Your hotel details have nothing to add here. Type the details in.",
      type: filled.length ? "success" : "info",
    });
  };

  const save = async () => {
    const saved = await onSave?.({ ...form, websites: form.websites.map((w) => w.trim()).filter(Boolean) });
    if (saved === false) return; // the toast says why; the form stays open
    setIsEditing(false);
    setPreview(null);
  };

  const setWebsite = (index, value) =>
    setForm({ ...form, websites: form.websites.map((w, i) => (i === index ? value : w)) });

  // the Facebook Page logo is shown (faded) until WhatsApp has one of its own
  const picture = preview || profile.profile_picture_url || (!isEditing && page.picture) || "";
  const pictureFromPage = !preview && !profile.profile_picture_url && Boolean(page.picture);
  const counter = (key) => `${form[key].length}/${PROFILE_LIMITS[key]}`;

  return (
    <Card
      title={title}
      description="What guests see when they tap your name in WhatsApp."
      actions={
        !isEditing && (
          <Button size="sm" variant="secondary" icon={Pencil} onClick={() => setIsEditing(true)}>
            Edit
          </Button>
        )
      }
    >
      {!isEditing && sync?.filled?.length > 0 && (
        <Notice
          tone="info"
          className="mb-4"
          title="Filled from your Facebook Page"
          actions={
            pageLink && (
              <a href={pageLink} target="_blank" rel="noreferrer" className="text-xs font-medium text-blue-600 hover:underline dark:text-blue-400">
                View the Page
              </a>
            )
          }
        >
          {sync.filled.join(", ")} came from {page.pageName || "your Facebook Page"}, because WhatsApp had none. Change
          anything with Edit; what you save is kept and never replaced.
        </Notice>
      )}
      {!isEditing && !sync?.filled?.length && pageCanFill > 0 && (
        <Notice
          tone="accent"
          className="mb-4"
          title={`Your Facebook Page${page.pageName ? ` (${page.pageName})` : ""} has details WhatsApp is missing`}
          actions={
            <Button size="sm" icon={FaFacebook} onClick={() => fillFromHotel(toForm(profile))}>
              Use Facebook Page details
            </Button>
          }
        >
          They are shown under the empty fields below. Copy them in, check them, then save to put them on
          WhatsApp.
        </Notice>
      )}
      {!isEditing && !pageCanFill && emptyCount >= 3 && (
        <Notice
          tone="accent"
          className="mb-4"
          title="Guests see an almost empty profile"
          actions={
            <Button size="sm" variant="secondary" icon={Wand2} onClick={() => fillFromHotel(toForm(profile))}>
              Fill from hotel details
            </Button>
          }
        >
          Add an about line, email, address and website so guests know who they are chatting with.
        </Notice>
      )}

      <div className="flex flex-col gap-5 sm:flex-row-reverse">
        <div className="flex shrink-0 flex-col items-center gap-2">
          <button
            type="button"
            disabled={!isEditing}
            onClick={() => fileRef.current?.click()}
            className="group relative size-20 overflow-hidden rounded-full border border-app-border! bg-app-surface-secondary disabled:cursor-default"
            aria-label="Change profile picture"
          >
            {picture ? (
              <img src={picture} alt="" className={`size-full object-cover ${pictureFromPage ? "opacity-60" : ""}`} />
            ) : (
              <Icon icon={Store} size="2xl" tone="faint" className="mx-auto" />
            )}
            {isEditing && (
              <span className="absolute inset-0 flex items-center justify-center bg-black/40 text-white opacity-0 transition group-hover:opacity-100">
                <Icon icon={Camera} size="lg" />
              </span>
            )}
          </button>
          {isEditing && <p className="text-[11px] text-app-text-faint">JPG or PNG, 5 MB</p>}
          {!isEditing && !picture && (
            <p className="text-[11px] text-app-text-faint">{page.picture ? "Logo on your Facebook Page" : "No picture yet"}</p>
          )}
          <input ref={fileRef} type="file" hidden accept="image/jpeg,image/png" onChange={pickImage} />
        </div>

        <div className="min-w-0 flex-1">
          {isEditing ? (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-app-surface-secondary px-3 py-2 text-xs text-app-text-muted">
                <span>Empty fields can be copied from your hotel details.</span>
                <Button size="sm" variant="ghost" icon={Wand2} onClick={() => fillFromHotel()}>
                  Fill from hotel details
                </Button>
              </div>
              <Field label="About" hint={`A short line under your name · ${counter("about")}`}>
                <Textarea rows={2} maxLength={PROFILE_LIMITS.about} value={form.about} onChange={set("about")} placeholder="e.g. Boutique beach villas in Mandrem, Goa" />
              </Field>
              <Field label="Description" hint={counter("description")}>
                <Textarea rows={3} maxLength={PROFILE_LIMITS.description} value={form.description} onChange={set("description")} />
              </Field>
              <div className="grid gap-3 sm:grid-cols-2">
                <Field label="Email">
                  <Input type="email" maxLength={PROFILE_LIMITS.email} value={form.email} onChange={set("email")} />
                </Field>
                <Field as="div" label="Industry">
                  <SelectMenu
                    label="Industry"
                    options={WHATSAPP_VERTICALS}
                    value={form.vertical}
                    onChange={(value) => setForm({ ...form, vertical: value })}
                    placeholder="Choose an industry"
                  />
                </Field>
              </div>
              <Field label="Address">
                <Input maxLength={PROFILE_LIMITS.address} value={form.address} onChange={set("address")} />
              </Field>
              <Field as="div" label="Websites" hint="Start with https://">
                <div className="space-y-2">
                  {form.websites.map((site, index) => (
                    <div key={index} className="flex gap-2">
                      <Input
                        value={site}
                        onChange={(e) => setWebsite(index, e.target.value)}
                        placeholder="https://yourhotel.com"
                      />
                      {form.websites.length > 1 && (
                        <IconButton
                          icon={X}
                          label="Remove website"
                          tone="danger"
                          onClick={() =>
                            setForm({ ...form, websites: form.websites.filter((_, i) => i !== index) })
                          }
                        />
                      )}
                    </div>
                  ))}
                  {/* WhatsApp allows two websites */}
                  {form.websites.length < 2 && (
                    <Button
                      size="sm"
                      variant="dashed"
                      icon={Plus}
                      onClick={() => setForm({ ...form, websites: [...form.websites, ""] })}
                    >
                      Add website
                    </Button>
                  )}
                </div>
              </Field>
              <div className="flex justify-end gap-2 pt-1">
                <Button variant="secondary" onClick={cancel} disabled={loading}>
                  Cancel
                </Button>
                <Button onClick={save} loading={loading}>
                  Save profile
                </Button>
              </div>
            </div>
          ) : (
            <dl className="grid gap-4 sm:grid-cols-2">
              <ProfileDetail label="About" wide fromPage={page.about}>{profile.about}</ProfileDetail>
              {profile.description && <ProfileDetail label="Description" wide>{profile.description}</ProfileDetail>}
              <ProfileDetail label="Email" fromPage={page.email}>{profile.email}</ProfileDetail>
              <ProfileDetail label="Industry">
                {profile.vertical && profile.vertical !== "UNDEFINED" ? verticalLabel(profile.vertical) : null}
              </ProfileDetail>
              <ProfileDetail label="Address" wide fromPage={page.address}>{profile.address}</ProfileDetail>
              <ProfileDetail label="Website" wide fromPage={page.website}>
                {profile.websites?.length
                  ? profile.websites.map((site) => (
                      <a
                        key={site}
                        href={site}
                        target="_blank"
                        rel="noreferrer"
                        className="block break-all text-blue-600 hover:underline dark:text-blue-400"
                      >
                        {site}
                      </a>
                    ))
                  : null}
              </ProfileDetail>
            </dl>
          )}
        </div>
      </div>
    </Card>
  );
};

export default WhatsAppProfileCard;
