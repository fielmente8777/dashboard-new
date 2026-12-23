// Meta's industries for a WhatsApp business profile (the only values it accepts).
export const WHATSAPP_VERTICALS = [
  { value: "HOTEL", label: "Hotel & lodging" },
  { value: "TRAVEL", label: "Travel & transportation" },
  { value: "RESTAURANT", label: "Restaurant" },
  { value: "EVENT_PLAN", label: "Event planning & service" },
  { value: "ENTERTAIN", label: "Entertainment" },
  { value: "BEAUTY", label: "Beauty, spa & salon" },
  { value: "HEALTH", label: "Medical & health" },
  { value: "RETAIL", label: "Shopping & retail" },
  { value: "GROCERY", label: "Food & grocery" },
  { value: "PROF_SERVICES", label: "Professional services" },
  { value: "EDU", label: "Education" },
  { value: "OTHER", label: "Other" },
];

export const PROFILE_LIMITS = { about: 139, address: 256, description: 512, email: 128 };

// values left in hotel records from sign-up forms, never worth showing to guests
const PLACEHOLDER_TEXT = /^(best hotel|test|na|n\/a|-+)$/i;
const PLACEHOLDER_PIN = /^(0+|112233|123456)$/;

/**
 * "Fill from hotel details": the WhatsApp business profile fields we can take from what we
 * know about the hotel. First its Facebook Page as Meta has it (gian sends it with the profile
 * as `facebookPage`), then the hotel's own record (email, description, address of the selected
 * location). Only real values are used, and only into fields that are still empty; nothing is
 * sent to Meta until the hotel presses Save.
 */
export class HotelProfileFill {
  constructor(hotelProfile, hid, facebookPage = null) {
    this.profile = hotelProfile || {};
    this.location = this.profile.hotels?.[hid] || null;
    this.page = facebookPage || {};
  }

  // the Facebook Page's value for a field, within WhatsApp's limit
  fromPage(key) {
    return HotelProfileFill.clean(this.page[key], PROFILE_LIMITS[key]);
  }

  static clean(value, limit) {
    const text = String(value ?? "").replace(/\s+/g, " ").trim();
    if (!text || PLACEHOLDER_TEXT.test(text)) return "";
    return limit && text.length > limit ? `${text.slice(0, limit - 1).trimEnd()}…` : text;
  }

  get email() {
    const email = this.fromPage("email") || HotelProfileFill.clean(this.profile.hotelEmail || this.profile.marketingEmail, PROFILE_LIMITS.email);
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ? email : "";
  }

  get description() {
    return this.fromPage("description") || HotelProfileFill.clean(this.profile.hotelDescription, PROFILE_LIMITS.description);
  }

  get about() {
    return this.fromPage("about");
  }

  get website() {
    const site = HotelProfileFill.clean(this.page.website);
    return /^https?:\/\//i.test(site) && site.length <= 256 ? site : "";
  }

  get address() {
    const fromPage = this.fromPage("address");
    if (fromPage) return fromPage;
    const l = this.location;
    if (!l) return "";
    const pin = PLACEHOLDER_PIN.test(String(l.pinCode || "").trim()) ? "" : l.pinCode;
    const parts = [l.address, l.local, l.city, l.state, l.country, pin]
      .map((part) => HotelProfileFill.clean(part))
      .filter(Boolean)
      // "Arkaya, Mukteshwar" - drop a part that repeats the one before
      .filter((part, i, all) => i === 0 || part.toLowerCase() !== all[i - 1].toLowerCase());
    return HotelProfileFill.clean(parts.join(", "), PROFILE_LIMITS.address);
  }

  /** The form with the empty fields filled in, and the labels of the ones that were. */
  fill(form) {
    const next = { ...form };
    const filled = [];
    const take = (key, label, value) => {
      if (!value || String(form[key] || "").trim()) return;
      next[key] = value;
      filled.push(label);
    };
    take("about", "about", this.about);
    take("email", "email", this.email);
    take("description", "description", this.description);
    take("address", "address", this.address);
    if (this.website && !(form.websites || []).some((w) => String(w).trim())) {
      next.websites = [this.website];
      filled.push("website");
    }
    if (!form.vertical || form.vertical === "UNDEFINED") {
      next.vertical = "HOTEL";
      filled.push("industry");
    }
    return { form: next, filled };
  }
}

/** How many empty WhatsApp profile fields (or the missing logo) the Facebook Page can fill. */
export const pageCanFillProfile = (profile, page) => {
  if (!page) return 0;
  const p = profile || {};
  return [
    !p.about && page.about,
    !p.email && page.email,
    !p.address && page.address,
    !p.websites?.length && page.website,
    !p.description && page.description,
    !p.profile_picture_url && page.picture,
  ].filter(Boolean).length;
};
