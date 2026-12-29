export const CATEGORIES = [
  { value: "UTILITY", label: "Utility", hint: "Booking updates, reminders, receipts" },
  { value: "MARKETING", label: "Marketing", hint: "Offers, promotions, re-engagement" },
  { value: "AUTHENTICATION", label: "Authentication", hint: "One-time passwords" },
];

export const LANGUAGES = [
  { value: "en_US", label: "English (US)" },
  { value: "hi", label: "Hindi" },
];

export const HEADER_TYPES = [
  { value: "NONE", label: "None" },
  { value: "TEXT", label: "Text" },
  { value: "IMAGE", label: "Image" },
  { value: "VIDEO", label: "Video" },
];

export const TEMPLATE_TYPES = [
  { value: "STANDARD", label: "Standard" },
  { value: "CAROUSEL", label: "Carousel" },
];

// what Meta takes as header media (a template header or a carousel card)
export const MEDIA_RULES = {
  IMAGE: { accept: "image/jpeg,image/png", maxBytes: 5 * 1024 * 1024, words: "JPG or PNG, up to 5 MB" },
  VIDEO: { accept: "video/mp4,video/3gpp", maxBytes: 16 * 1024 * 1024, words: "MP4 video, up to 16 MB" },
};

export const CAROUSEL = { minCards: 2, maxCards: 10, cardBody: 160, maxButtons: 2 };

// carousel cards can't use tracked links: each card's link is fixed text
export const CARD_BUTTON_TYPES = [
  { value: "URL", label: "Visit website" },
  { value: "PHONE_NUMBER", label: "Call phone number" },
  { value: "QUICK_REPLY", label: "Quick reply" },
];

export const emptyButton = (type = "URL") => ({ type, text: "", url: "", phone_number: "" });

// a new card takes card 1's button types, so every card has the same buttons
export const emptyCard = (buttons = [emptyButton("URL")]) => ({
  media: null,
  body: "",
  buttons: buttons.map((b) => emptyButton(b.type)),
});

/** The first problem with a picked header file, or null. */
export const mediaProblem = (mediaType, file, where = "The header") => {
  const rule = MEDIA_RULES[mediaType];
  if (!rule) return null;
  if (!file) return `${where} needs a file: ${rule.words}.`;
  if (!(file instanceof File)) return null; // already uploaded
  if (!rule.accept.split(",").includes(file.type)) return `${where} must be a ${rule.words}.`;
  if (file.size > rule.maxBytes) return `${where} is too large: ${rule.words}.`;
  return null;
};

/** The first problem with a carousel's cards, or null. Meta refuses all of these. */
export const carouselProblem = ({ category, cards = [], cardMediaType }) => {
  if (category !== "MARKETING") return "Carousel templates must be in the Marketing category.";
  if (cards.length < CAROUSEL.minCards || cards.length > CAROUSEL.maxCards) {
    return `A carousel needs ${CAROUSEL.minCards} to ${CAROUSEL.maxCards} cards.`;
  }
  for (const [index, card] of cards.entries()) {
    const where = `Card ${index + 1}`;
    const media = mediaProblem(cardMediaType, card.media, `${where}'s ${cardMediaType === "VIDEO" ? "video" : "image"}`);
    if (media) return media;
    if (!(card.media instanceof File)) return `${where}: upload its ${cardMediaType === "VIDEO" ? "video" : "image"} again.`;
    if (!card.body?.trim()) return `${where} needs some text.`;
    if (/{{\s*\d+\s*}}/.test(card.body)) return `${where}: variables are only allowed in the main message.`;
    if (!card.buttons?.length) return `${where} needs at least one button.`;
    const problem = buttonsProblem(card.buttons);
    if (problem) return `${where}: ${problem}`;
  }
  return null;
};

export const BUTTON_TYPES = [
  { value: "URL", label: "Visit website" },
  // Eazotel's link <base>/wa/{{1}}: each campaign person gets their own code, so the campaign
  // shows who tapped it; the page it opens is chosen when the campaign is sent
  { value: "TRACKED_URL", label: "Website, tracked" },
  { value: "PHONE_NUMBER", label: "Call phone number" },
  { value: "QUICK_REPLY", label: "Quick reply" },
];

export const CATEGORY_TONE = { MARKETING: "purple", UTILITY: "blue", AUTHENTICATION: "amber" };

export const STATUS_TONE = {
  APPROVED: "green",
  PENDING: "amber",
  IN_APPEAL: "amber",
  REJECTED: "red",
  PAUSED: "gray",
  DISABLED: "gray",
};

// unique {{1}}, {{2}}… in the order they first appear
export const extractVariables = (text = "") => [
  ...new Set(String(text).match(/{{\d+}}/g) || []),
];

// "Booking Confirmed!" -> "booking_confirmed"
export const toTemplateName = (text = "") =>
  text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 50);

// "diwali_offer" -> "diwali_offer_2" when the account already has one
export const uniqueTemplateName = (name, taken = []) => {
  const used = new Set(taken);
  let next = name;
  for (let n = 2; used.has(next); n += 1) next = `${name.slice(0, 46)}_${n}`;
  return next;
};

// a button from Meta or the library, as the form edits it
/** a website button that is Eazotel's tracked link */
export const isTrackedUrl = (url) => /\/wa\/\{\{1\}\}$/.test(String(url || ""));

const toFormButton = (button) => {
  const type =
    button.type === "CALL"
      ? "PHONE_NUMBER"
      : button.type === "URL" && isTrackedUrl(button.url)
        ? "TRACKED_URL"
        : BUTTON_TYPES.some((t) => t.value === button.type)
          ? button.type
          : "URL";
  // the library uses a bare "{{n}}" as a stand-in URL; the user enters the real one
  const url = /^{{\d+}}$/.test(button.url || "") ? "" : button.url || "";
  return {
    type,
    text: button.text || "",
    url,
    phone_number: button.phone_number || "",
  };
};

// Meta templates come as `components`, library and AI templates as plain fields.
export const normalizeTemplate = (template) => {
  if (!template) return null;

  if (!template.components) {
    return {
      name: template.name || "",
      language: template.language || "en_US",
      category: template.category || "UTILITY",
      // an AI template may come with the image the hotel picked for its header
      headerType: template.headerType || (template.header ? "TEXT" : "NONE"),
      header: template.header || "",
      headerImage: template.headerImage || null,
      headerVideo: template.headerVideo || null,
      // an AI carousel: text and buttons only, the hotel adds each card's media
      templateType: template.templateType === "CAROUSEL" ? "CAROUSEL" : "STANDARD",
      cardMediaType: template.cardMediaType || "IMAGE",
      cards: (template.cards || []).map((card) => ({
        media: card.media || null,
        body: card.body || "",
        buttons: (card.buttons || []).map(toFormButton),
      })),
      body: template.body || "",
      footer: template.footer || "",
      buttons: (template.buttons || []).map(toFormButton),
      headerVariables: [],
      bodyVariables: template.bodyVariables || [],
    };
  }

  const find = (type) => template.components.find((c) => c.type === type);
  const header = find("HEADER");
  const body = find("BODY");
  // a carousel's cards, with the example media Meta keeps for each
  const cards = (find("CAROUSEL")?.cards || []).map((card) => {
    const part = (type) => (card.components || []).find((c) => c.type === type);
    return {
      format: part("HEADER")?.format || "IMAGE",
      media: part("HEADER")?.example?.header_handle?.[0] || null,
      body: part("BODY")?.text || "",
      buttons: (part("BUTTONS")?.buttons || []).map(toFormButton),
    };
  });

  return {
    id: template.id,
    name: template.name,
    language: template.language,
    category: template.category,
    headerType: header?.format || "NONE",
    header: header?.text || "",
    headerImage: header?.format === "IMAGE" ? header?.example?.header_handle?.[0] || null : null,
    headerVideo: header?.format === "VIDEO" ? header?.example?.header_handle?.[0] || null : null,
    templateType: cards.length ? "CAROUSEL" : "STANDARD",
    cardMediaType: cards[0]?.format || "IMAGE",
    cards: cards.map(({ media, body: text, buttons }) => ({ media, body: text, buttons })),
    body: body?.text || "",
    footer: find("FOOTER")?.text || "",
    buttons: (find("BUTTONS")?.buttons || []).map(toFormButton),
    headerVariables: header?.example?.header_text || [],
    bodyVariables: body?.example?.body_text?.[0] || [],
  };
};

// buttons as Meta expects them (no empty or unused fields)
export const toMetaButtons = (buttons = []) =>
  buttons.map(({ type, text, url, phone_number: phone }) => {
    if (type === "PHONE_NUMBER") return { type, text, phone_number: phone };
    if (type === "QUICK_REPLY") return { type, text };
    // a dynamic URL needs Meta's example of a full link
    if (type === "TRACKED_URL") return { type: "URL", text, url, example: [url.replace("{{1}}", "a1b2c3d4e5f6")] };
    return { type: "URL", text, url };
  });

// first problem with the buttons, or null
export const buttonsProblem = (buttons = []) => {
  for (const [index, button] of buttons.entries()) {
    const n = index + 1;
    if (!button.text?.trim()) return `Button ${n} needs a label.`;
    if (button.type === "TRACKED_URL" && !isTrackedUrl(button.url)) {
      return `Button ${n}: the tracked link isn't ready. Reload the page and pick "Website, tracked" again.`;
    }
    if (button.type === "URL" && !/^https?:\/\/\S+$/.test(button.url || "")) {
      return `Button ${n} needs a website address starting with https://`;
    }
    if (button.type === "PHONE_NUMBER" && !/^\+?\d{8,15}$/.test((button.phone_number || "").replace(/[\s-]/g, ""))) {
      return `Button ${n} needs a phone number with country code, e.g. +919876543210`;
    }
  }
  return null;
};

// Meta's error for a rejected template, in words a user can act on
export const metaMessage = (response, fallback) =>
  response?.error?.error?.error_user_msg ||
  response?.metaError?.error?.error_user_msg ||
  response?.error?.error?.message ||
  response?.responseMessage ||
  fallback;
