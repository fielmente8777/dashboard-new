// What the home page shows, and in which order: the rules shared by the home page and
// Settings › Home page. No React here (npm run test:home).
//
// A layout is { headline, sections: [{ key, visible }] } (gian-new home_layouts). Nothing saved
// yet: "automatic", the blocks of the apps the hotel uses come first and the others are hidden.

// Every block, in the default order. `apps`: gian-new integration ids that mean the hotel uses it.
// `headline`: it can give the four numbers at the top of the page.
export const HOME_BLOCKS = [
  {
    key: "leads",
    label: "Leads",
    description: "New leads, where they came from and the pipeline stages",
    apps: ["whatsapp", "meta_leads"],
    headline: true,
  },
  {
    key: "recent_leads",
    label: "Recent leads",
    description: "The leads of the last 24 hours, under the top numbers",
    apps: ["whatsapp", "meta_leads"],
    headline: false,
  },
  {
    key: "google_ads",
    label: "Google Ads",
    description: "Spend, clicks, the daily chart and where conversions came from",
    apps: ["google_ads"],
    headline: true,
  },
  {
    key: "meta",
    label: "Meta (Facebook & Instagram)",
    description: "Ad spend, people reached, enquiries and the page's reach and followers",
    apps: ["meta_leads"],
    headline: true,
  },
  {
    key: "website",
    label: "Website (Google Analytics)",
    description: "Visitors and where they came from",
    apps: ["google_analytics"],
    headline: true,
  },
  {
    key: "search_console",
    label: "Google Search Console",
    description: "The Google searches that showed your website",
    apps: ["google_analytics"],
    headline: false,
  },
  {
    key: "email",
    label: "Email marketing",
    description: "Emails sent, delivered, opened and clicked",
    apps: ["sender_email"],
    headline: true,
  },
  {
    key: "calls",
    label: "Calls",
    description: "Calls answered and missed, and calls per day",
    apps: ["exotel"],
    headline: true,
  },
];

const BLOCK_KEYS = HOME_BLOCKS.map((b) => b.key);
export const blockOf = (key) => HOME_BLOCKS.find((b) => b.key === key) || null;
export const canBeHeadline = (key) => Boolean(blockOf(key)?.headline);

const LEAD_BLOCKS = new Set(["leads", "recent_leads"]);

// Whether the hotel uses a block: one of its apps is connected; for leads also any lead at all
// (website forms need no app).
export const isUsed = (key, { apps, hasLeads = false } = {}) => {
  if (LEAD_BLOCKS.has(key) && hasLeads) return true;
  return (blockOf(key)?.apps || []).some((app) => apps?.[app]?.connected);
};

// The saved order, then every block missing from it, hidden. Unknown keys are dropped.
export const completeSections = (sections = []) => {
  const seen = new Set();
  const out = [];
  for (const s of sections) {
    if (!BLOCK_KEYS.includes(s?.key) || seen.has(s.key)) continue;
    seen.add(s.key);
    out.push({ key: s.key, visible: s.visible !== false });
  }
  for (const key of BLOCK_KEYS) if (!seen.has(key)) out.push({ key, visible: false });
  return out;
};

const firstHeadline = (sections) =>
  sections.find((s) => s.visible && canBeHeadline(s.key))?.key || "leads";

// Nothing saved: the blocks the hotel uses first (default order), the rest hidden. A hotel that
// uses nothing yet (or before the apps answer) sees every block, as before.
export const automaticLayout = ({ apps, hasLeads } = {}) => {
  if (!apps) {
    const sections = BLOCK_KEYS.map((key) => ({ key, visible: true }));
    return { headline: "leads", sections, automatic: true };
  }
  const used = BLOCK_KEYS.filter((key) => isUsed(key, { apps, hasLeads }));
  if (!used.length) {
    return { headline: "leads", sections: BLOCK_KEYS.map((key) => ({ key, visible: true })), automatic: true };
  }
  const sections = [
    ...used.map((key) => ({ key, visible: true })),
    ...BLOCK_KEYS.filter((key) => !used.includes(key)).map((key) => ({ key, visible: false })),
  ];
  return { headline: firstHeadline(sections), sections, automatic: true };
};

// What the home page shows: the saved layout, or automatic. `headline` null in a saved layout
// also means automatic: the first visible block that has top numbers.
export const resolveLayout = (saved, context = {}) => {
  if (!saved?.saved) return automaticLayout(context);
  const sections = completeSections(saved.sections);
  const headline =
    saved.headline && canBeHeadline(saved.headline) ? saved.headline : firstHeadline(sections);
  return { headline, sections, automatic: false };
};

// The sections under the top numbers, top to bottom: visible blocks, without "recent leads"
// (it has its own place under the top numbers).
export const shownSections = (layout) =>
  layout.sections.filter((s) => s.visible && s.key !== "recent_leads").map((s) => s.key);

export const showsRecentLeads = (layout) =>
  layout.sections.some((s) => s.key === "recent_leads" && s.visible);

// Settings: move one block up (-1) or down (+1).
export const moveSection = (sections, key, step) => {
  const from = sections.findIndex((s) => s.key === key);
  const to = from + step;
  if (from < 0 || to < 0 || to >= sections.length) return sections;
  const next = [...sections];
  [next[from], next[to]] = [next[to], next[from]];
  return next;
};
