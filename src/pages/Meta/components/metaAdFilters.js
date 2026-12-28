// Filters for the Meta page's ad lists (the Ads table and Ad creatives), built from what is
// in the data: only the campaigns, results, formats and statuses that appear are offered.
// No React here (npm run test:meta-filters).

export const ALL = "all";

export const EMPTY_FILTERS = {
  search: "",
  campaign: ALL,
  result: ALL,
  format: ALL,
  status: ALL,
  rating: ALL,
  sort: "spend",
};

// "below": any of Meta's three ratings is below average; "above": none below, one or more above
export const RATING_OPTIONS = [
  { value: ALL, label: "Any rating" },
  { value: "below", label: "Has a below-average rating" },
  { value: "above", label: "Above average, none below" },
];

export const SORT_OPTIONS = [
  { value: "spend", label: "Most spend" },
  { value: "results", label: "Most results" },
  { value: "costPer", label: "Cheapest per result" },
  { value: "ctr", label: "Highest CTR" },
];

const RATINGS = ["quality", "engagement", "conversion"];
const isBelow = (v) => typeof v === "string" && v.startsWith("BELOW_AVERAGE");

const distinct = (rows, pick) =>
  [...new Set(rows.map(pick).filter((v) => v != null && v !== ""))].sort((a, b) => String(a).localeCompare(String(b)));

// the choices each filter offers for these rows: [{ value, label }], "all" first
export const filterOptions = (rows = []) => {
  const list = (values, allLabel) => [{ value: ALL, label: allLabel }, ...values.map((v) => ({ value: v, label: v }))];
  return {
    campaign: list(distinct(rows, (r) => r.campaignName), "All campaigns"),
    result: list(distinct(rows, (r) => r.result?.label), "All results"),
    format: list(distinct(rows, (r) => r.format), "All formats"),
    status: list(distinct(rows, (r) => r.status), "Any status"),
  };
};

const matches = (row, f) => {
  if (f.search) {
    const text = `${row.name || ""} ${row.campaignName || ""}`.toLowerCase();
    if (!text.includes(f.search.trim().toLowerCase())) return false;
  }
  if (f.campaign !== ALL && row.campaignName !== f.campaign) return false;
  if (f.result !== ALL && row.result?.label !== f.result) return false;
  if (f.format !== ALL && row.format !== f.format) return false;
  if (f.status !== ALL && row.status !== f.status) return false;
  if (f.rating === "below" && !RATINGS.some((k) => isBelow(row[k]))) return false;
  if (f.rating === "above" && (RATINGS.some((k) => isBelow(row[k])) || !RATINGS.some((k) => row[k] === "ABOVE_AVERAGE"))) {
    return false;
  }
  return true;
};

const SORTS = {
  spend: (a, b) => (b.metrics?.spend || 0) - (a.metrics?.spend || 0),
  results: (a, b) => (b.result?.count || 0) - (a.result?.count || 0),
  // no cost per result (nothing came in) goes last
  costPer: (a, b) => (a.result?.costPer ?? Infinity) - (b.result?.costPer ?? Infinity),
  ctr: (a, b) => (b.metrics?.ctr || 0) - (a.metrics?.ctr || 0),
};

export const applyFilters = (rows = [], filters = EMPTY_FILTERS) => {
  const f = { ...EMPTY_FILTERS, ...filters };
  return rows.filter((row) => matches(row, f)).sort(SORTS[f.sort] || SORTS.spend);
};

// how many filters differ from the defaults (sort is not a filter)
export const activeFilterCount = (filters) =>
  Object.keys(EMPTY_FILTERS).filter((k) => k !== "sort" && filters[k] !== EMPTY_FILTERS[k]).length;
