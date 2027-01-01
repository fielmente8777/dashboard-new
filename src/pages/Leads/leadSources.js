// One entry per leads list page. They all share LeadsList; this says what
// each one shows.
//   createdFrom    - the source the page is limited to ("" = every source)
//   columns        - column keys, in order (see LeadsTable)
//   sourceFilter   - offer the "Source" filter
//   campaignFilter - offer the campaign filter (fills the search)
//   canAdd / canImport / canSync - header actions
//   live           - refresh when a new lead arrives over the websocket
//   backfillCalls  - on opening, ask gian to turn past Exotel callers into leads
//                    (once per property; later visits answer straight away)
// The "calls" column (the lead's Exotel calls) is dropped by LeadsList when
// Exotel is not connected.
const BASE_COLUMNS = [
  "created",
  "name",
  "phone",
  "calls",
  "email",
  "notes",
  "assignee",
  "stage",
  "turnAway",
];

const withColumns = (...extra) => {
  const columns = [...BASE_COLUMNS];
  // "source" goes after the time, "campaign" after the notes
  if (extra.includes("source")) columns.splice(1, 0, "source");
  if (extra.includes("campaign")) {
    columns.splice(columns.indexOf("notes") + 1, 0, "campaign");
  }
  return columns;
};

export const LEAD_SOURCES = {
  all: {
    key: "all",
    title: "All Leads",
    description: "Every enquiry, from every source, in one place.",
    createdFrom: "",
    columns: withColumns("source", "campaign"),
    sourceFilter: true,
    canAdd: true,
    canImport: true,
  },
  meta: {
    key: "meta",
    title: "Meta Leads",
    description: "Leads from your Facebook and Instagram lead forms.",
    createdFrom: "facebook",
    columns: withColumns("campaign"),
    campaignFilter: true,
    canSync: true,
    live: true,
  },
  whatsapp: {
    key: "whatsapp",
    title: "WhatsApp Leads",
    description: "People who reached you on WhatsApp.",
    createdFrom: "whatsapp",
    columns: BASE_COLUMNS,
  },
  // DMs only: a guest's first Instagram DM becomes a lead straight away (webhook),
  // so there is nothing to sync. Instagram lead-form ads arrive with the Meta leads.
  instagram: {
    key: "instagram",
    title: "Instagram Leads",
    description: "Guests who messaged your Instagram account (DMs).",
    createdFrom: "instagram",
    columns: BASE_COLUMNS,
    live: true,
  },
  googleAds: {
    key: "googleAds",
    title: "Google Ads Leads",
    description: "Leads from your Google Ads campaigns.",
    createdFrom: "google_ads",
    columns: BASE_COLUMNS,
  },
  webform: {
    key: "webform",
    title: "Webform Leads",
    description: "Enquiries sent from the forms on your website.",
    createdFrom: "webform",
    columns: BASE_COLUMNS,
  },
  // People who opened the site from an email (its link carries utm_medium=email), and
  // leads added with the source Email. They also stay on their Webform / Eazbot page.
  email: {
    key: "email",
    title: "Email Leads",
    description: "Enquiries from people who clicked a link in your emails.",
    createdFrom: "email",
    columns: withColumns("campaign"),
  },
  eazbot: {
    key: "eazbot",
    title: "Eazbot Leads",
    description: "Enquiries collected by your Eazbot chatbot.",
    createdFrom: "eazbot",
    columns: BASE_COLUMNS,
  },
  // Guests who rang the hotel's Exotel number: gian makes one lead per new
  // number (services/callContacts/exotelLeads.ts). A caller who is already a
  // lead from another source stays there, with the calls shown on it.
  exotel: {
    key: "exotel",
    title: "Exotel Leads",
    description:
      "Guests who called your Exotel number. Add a name to any caller; it shows on the Calls page too.",
    createdFrom: "exotel",
    columns: BASE_COLUMNS,
    live: true,
    backfillCalls: true,
  },
  visitors: {
    key: "visitors",
    title: "All Visitors",
    description: "Visitors who left their details on your website.",
    createdFrom: "visitors",
    columns: BASE_COLUMNS,
  },
};

export const NOTES_FILTERS = [
  { value: "", label: "All" },
  { value: "true", label: "Has notes" },
  { value: "false", label: "No notes" },
];

// how many leads can be selected (and deleted) at once
export const MAX_SELECTED_LEADS = 10;
