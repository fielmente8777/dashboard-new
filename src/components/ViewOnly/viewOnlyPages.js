// Pages a view-only login does not open: account management, buying, and the
// pages served by backends the read-only gateway does not reach (gian-new
// billing and team, GRM). Paths are relative to /dashboard/client/:hid; a page
// matches when it starts with one of these.
export const VIEW_ONLY_HIDDEN_PAGES = [
  "plans", // renew / upgrade (gian-new billing)
  "settings", // account settings and the subscription (gian-new billing)
  "ai-wallet", // buying AI credits
  "admin", // owner-only pages
  "user-management", // the team
  "grm", // guest requests (its own backend)
  "integration", // connecting Exotel, Meta, Google ...
];

export const isHiddenForViewer = (page = "") => {
  const clean = page.replace(/^\/+|\/+$/g, "");
  return VIEW_ONLY_HIDDEN_PAGES.some((prefix) => clean === prefix || clean.startsWith(`${prefix}/`));
};
