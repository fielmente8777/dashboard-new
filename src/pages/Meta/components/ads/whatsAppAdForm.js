// The "New WhatsApp ad" form without any screen: what it starts with, what is missing on each
// step, and what is sent. gian checks everything again (src/services/metaAds/whatsAppAd.ts):
// keep the limits the same.

export const STEPS = ["Ad", "Chat", "People", "Budget", "Review"];

export const LIMITS = {
  name: 100,
  message: 1000,
  headline: 40,
  greeting: 250,
  firstMessage: 80,
  places: 20,
  maxDailyBudget: 100000,
  pictureBytes: 8 * 1024 * 1024,
  minSide: 600,
  minRatio: 0.79,
  maxRatio: 1.92,
};

export const RADIUS = [17, 25, 40, 60, 80];
export const DAYS = [
  { value: "7", label: "7 days" },
  { value: "14", label: "14 days" },
  { value: "30", label: "30 days" },
  { value: "", label: "No end date" },
];
export const AGES = Array.from({ length: 48 }, (_, i) => 18 + i);
export const PICTURE_TYPES = ["image/jpeg", "image/png", "image/webp"];

// ready to pick on the Budget step
export const budgetPicks = (currency) => (currency === "INR" ? [300, 500, 1000, 2000] : [10, 20, 50, 100]);

export const blank = (hotel = "") => ({
  picture: null, // File
  message: "",
  headline: "",
  phoneNumberId: "",
  greeting: `Hi! Thanks for your interest${hotel ? ` in ${hotel}` : ""}. Tell us your dates and how many guests, and we'll share the best rate.`.slice(0, LIMITS.greeting),
  firstMessage: "Hi, I'd like to know your room rates",
  places: [],
  radiusKm: 40,
  ageMin: 25,
  ageMax: 65,
  adAccountId: "",
  name: "",
  dailyBudget: "",
  days: "7",
});

export const oneCity = (form) => form.places.length === 1 && form.places[0].type === "city";

/** why a picture can't be used, or "" ({ type, size, width, height }) */
export const pictureProblem = ({ type, size, width, height }) => {
  if (!PICTURE_TYPES.includes(type)) return "Use a JPG, PNG or WebP picture.";
  if (size > LIMITS.pictureBytes) return "The picture can be up to 8 MB.";
  if (!width || !height) return "This file could not be read as a picture.";
  if (Math.min(width, height) < LIMITS.minSide) return "The picture is too small. Use one of at least 600 × 600 pixels.";
  const ratio = width / height;
  if (ratio < LIMITS.minRatio || ratio > LIMITS.maxRatio) {
    return "The picture is too tall or too wide. Use a square, 4:5 or landscape (1.91:1) one.";
  }
  return "";
};

const line = (value, max, missing, name) => {
  const text = value.trim();
  if (!text) return missing;
  return text.length > max && `${name} can be up to ${max} characters`;
};

/** what is missing on each step (an empty list = the step is fine) */
export const stepProblems = (form, account) => {
  const budget = Number(form.dailyBudget);
  const countries = new Set(form.places.filter((p) => p.type === "country").map((p) => p.key));
  const inside = form.places.find((p) => p.type !== "country" && countries.has(p.country));
  return [
    [
      !form.picture && "Add a picture",
      line(form.message, LIMITS.message, "Write the ad text", "The ad text"),
      line(form.headline, LIMITS.headline, "Write a headline", "The headline"),
    ],
    [
      !form.phoneNumberId && "Pick a WhatsApp number",
      line(form.greeting, LIMITS.greeting, "Write the greeting", "The greeting"),
      line(form.firstMessage, LIMITS.firstMessage, "Write the guest's first message", "The guest's first message"),
    ],
    [
      !form.places.length && "Pick at least one place",
      inside && `${inside.name} is already inside a country you picked. Keep one of them`,
      Number(form.ageMin) > Number(form.ageMax) && "The youngest age is above the oldest",
    ],
    [
      !account?.usable && "Pick an ad account",
      line(form.name, LIMITS.name, "Give the ad a name", "The name"),
      !(budget > 0) && "Enter a daily budget",
      budget > LIMITS.maxDailyBudget && "A budget this high has to be set in Ads Manager",
      budget > 0 && account?.minDailyBudget > budget && `Meta's smallest daily budget here is ${account.minDailyBudget} ${account.currency}`,
    ],
    [],
  ].map((list) => list.filter(Boolean));
};

/** the ad as gian takes it (the picture is sent next to it) */
export const payload = (form) => ({
  adAccountId: form.adAccountId,
  phoneNumberId: form.phoneNumberId,
  name: form.name.trim(),
  dailyBudget: Number(form.dailyBudget),
  days: form.days === "" ? null : Number(form.days),
  places: form.places.map(({ key, type, name, country }) => ({ key, type, name, country })),
  radiusKm: oneCity(form) ? Number(form.radiusKm) : null,
  ageMin: Number(form.ageMin),
  ageMax: Number(form.ageMax),
  message: form.message.trim(),
  headline: form.headline.trim(),
  greeting: form.greeting.trim(),
  firstMessage: form.firstMessage.trim(),
});
