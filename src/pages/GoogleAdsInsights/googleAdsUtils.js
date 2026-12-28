import {
  addDays,
  parseISODate,
  presetRange,
  toISODate,
} from "../../utils/datePresets.js";
import { currency as converter } from "../../utils/currency/CurrencyConverter.js";

export const ALL = "all";

const nf = new Intl.NumberFormat("en-IN");
const compact = new Intl.NumberFormat("en-IN", {
  notation: "compact",
  maximumFractionDigits: 1,
});

export const formatNumber = (n) => nf.format(Math.round(n || 0));
export const formatCompact = (n) => compact.format(n || 0);

// Google sends every amount in the ad account's own currency (a Spanish hotel's in euros).
// The page sets it when an account is picked; older accounts without one are in rupees.
let accountCurrency = "INR";
export const setAccountCurrency = (code) => {
  accountCurrency = String(code || "INR").toUpperCase();
};

// The account's own currency, unless the hotel has another one: picked in the top bar, or
// saved in its profile.
const shownIn = () => (converter.chosen || converter.code !== "INR" ? converter.code : accountCurrency);

export const formatCurrency = (n) =>
  converter.format(Number(n) || 0, { from: accountCurrency, to: shownIn(), digits: 2 });
export const formatCurrencyCompact = (n) =>
  converter.format(Number(n) || 0, { from: accountCurrency, to: shownIn(), compact: true });

// Budgets are typed in the account's currency, so the amounts around those boxes are never
// converted: "Now 60 €" must not read "Now ₹5,900" next to a box that takes euros.
export const formatBudget = (n) =>
  converter.format(Number(n) || 0, { from: accountCurrency, to: accountCurrency, digits: 2 });
export const budgetLabel = () => `Daily budget (${accountCurrency})`;
export const formatPercent = (n) => `${((n || 0) * 100).toFixed(2)}%`;
export const formatRoas = (n) => `${(n || 0).toFixed(2)}×`;

// change against the previous period, in % (null when there is nothing to compare)
export const percentChange = (current, previous) =>
  previous ? +(((current - previous) / previous) * 100).toFixed(1) : null;

// The same number of days just before `range`, to compare against.
export const previousRange = ({ start, end }) => {
  const days = Math.round(
    (parseISODate(end) - parseISODate(start)) / 86_400_000,
  );
  const prevEnd = addDays(parseISODate(start), -1);
  return { start: toISODate(addDays(prevEnd, -days)), end: toISODate(prevEnd) };
};

// Sync always pulls the last 90 days, whatever range is on screen.
export const syncRange = () => presetRange("last90");

// Google's device codes
export const DEVICES = {
  2: "Mobile",
  3: "Tablet",
  4: "Desktop",
  5: "Other",
  6: "Smart TV",
};

// what the numbers are for: an ad, an ad group, a campaign or the whole account
export const resolveTarget = ({ account, campaign, adGroup, ad }) => {
  if (ad !== ALL) return { entityId: ad, level: "ad" };
  if (adGroup !== ALL) return { entityId: adGroup, level: "adgroup" };
  if (campaign !== ALL) return { entityId: campaign, level: "campaign" };
  return { entityId: account, level: "account" };
};

// the table under the charts lists the children of what is selected
//   account -> its campaigns, campaign -> its ad groups, ad group or ad -> its ads
export const resolveBreakdown = ({ account, campaign, adGroup }) => {
  if (adGroup !== ALL) return { level: "ad", parentId: adGroup };
  if (campaign !== ALL) return { level: "adgroup", parentId: campaign };
  return { level: "campaign", parentId: account };
};

// "12 Oct 2026"
export const formatDate = (iso) =>
  iso
    ? new Date(iso).toLocaleDateString("en-IN", {
        day: "numeric",
        month: "short",
        year: "numeric",
      })
    : "";

// "5 minutes ago", "3 hours ago", "2 days ago"
export const timeAgo = (value) => {
  if (!value) return null;
  const minutes = Math.round((Date.now() - new Date(value).getTime()) / 60000);
  if (!Number.isFinite(minutes)) return null;
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes} minute${minutes === 1 ? "" : "s"} ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours} hour${hours === 1 ? "" : "s"} ago`;
  const days = Math.round(hours / 24);
  return `${days} day${days === 1 ? "" : "s"} ago`;
};

export const hasMetrics = (totals) =>
  Boolean(totals && (totals.clicks || totals.cost || totals.impressions));

export const formatCpm = (cost, impressions) =>
  impressions > 0 ? formatCurrency((cost / impressions) * 1000) : "—";

// "SEARCH_PARTNERS" -> "Search partners" (for Google's names we have no label for)
export const humanize = (value) => {
  if (!value) return "—";
  const text = String(value).replace(/_/g, " ").toLowerCase();
  return text.charAt(0).toUpperCase() + text.slice(1);
};
export const labelOf = (map, value) => map[value] || humanize(value);

export const CAMPAIGN_TYPES = {
  SEARCH: "Search",
  DISPLAY: "Display",
  SHOPPING: "Shopping",
  HOTEL: "Hotel",
  VIDEO: "Video",
  MULTI_CHANNEL: "App",
  LOCAL: "Local",
  SMART: "Smart",
  PERFORMANCE_MAX: "Performance Max",
  LOCAL_SERVICES: "Local services",
  TRAVEL: "Travel",
  DEMAND_GEN: "Demand Gen",
};

export const BIDDING = {
  MANUAL_CPC: "Manual CPC",
  ENHANCED_CPC: "Enhanced CPC",
  MAXIMIZE_CLICKS: "Maximize clicks",
  TARGET_SPEND: "Maximize clicks",
  MAXIMIZE_CONVERSIONS: "Maximize conversions",
  MAXIMIZE_CONVERSION_VALUE: "Maximize conversion value",
  TARGET_CPA: "Target CPA",
  TARGET_ROAS: "Target ROAS",
  TARGET_IMPRESSION_SHARE: "Target impression share",
  MANUAL_CPM: "Manual CPM",
  MANUAL_CPV: "Manual CPV",
  TARGET_CPM: "Target CPM",
  COMMISSION: "Commission",
  PERCENT_CPC: "Percent CPC",
};

// campaign.primary_status: why a campaign runs or not, as Google Ads shows it
export const PRIMARY_STATUS = {
  ELIGIBLE: { label: "Eligible", tone: "green" },
  PAUSED: { label: "Paused", tone: "amber" },
  REMOVED: { label: "Removed", tone: "red" },
  ENDED: { label: "Ended", tone: "gray" },
  PENDING: { label: "Pending", tone: "blue" },
  MISCONFIGURED: { label: "Misconfigured", tone: "red" },
  LIMITED: { label: "Limited", tone: "amber" },
  LEARNING: { label: "Learning", tone: "blue" },
  NOT_ELIGIBLE: { label: "Not eligible", tone: "red" },
};

export const MATCH_TYPES = { EXACT: "Exact", PHRASE: "Phrase", BROAD: "Broad" };

export const SEARCH_TERM_STATUS = {
  ADDED: "Added as keyword",
  EXCLUDED: "Excluded",
  ADDED_EXCLUDED: "Added and excluded",
  NONE: "None",
};

export const NETWORKS = {
  SEARCH: "Google Search",
  SEARCH_PARTNERS: "Search partners",
  CONTENT: "Display Network",
  YOUTUBE: "YouTube",
  YOUTUBE_SEARCH: "YouTube search",
  YOUTUBE_WATCH: "YouTube videos",
  MIXED: "Cross-network",
  GOOGLE_TV: "Google TV",
};

export const AGES = {
  AGE_RANGE_18_24: "18-24",
  AGE_RANGE_25_34: "25-34",
  AGE_RANGE_35_44: "35-44",
  AGE_RANGE_45_54: "45-54",
  AGE_RANGE_55_64: "55-64",
  AGE_RANGE_65_UP: "65+",
  AGE_RANGE_UNDETERMINED: "Unknown",
};
export const AGE_ORDER = Object.keys(AGES);

export const GENDERS = { MALE: "Male", FEMALE: "Female", UNDETERMINED: "Unknown" };

export const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

// reports Google gives per ad group; the others are read for the campaign
export const AD_GROUP_VIEWS = ["keyword", "searchTerm", "age", "gender"];

// what a report is read for: the ad group (when it has one), else the campaign, else the account
export const resolveInsightTarget = (view, { account, campaign, adGroup }) => {
  if (adGroup !== ALL && AD_GROUP_VIEWS.includes(view)) return { level: "adgroup", entityId: adGroup };
  if (campaign !== ALL) return { level: "campaign", entityId: campaign };
  return { level: "account", entityId: account };
};

// "0.8123" -> "81%"
export const formatShare = (n) => (n == null ? "—" : `${Math.round(n * 100)}%`);

// ROI: what the ads earned back on top of what they cost, in %.
//   (conversion value − cost) ÷ cost. ₹10,000 value on ₹2,000 spend = 400%.
// ROAS: conversion value ÷ cost, as "×". The same example = 5.00×.
// Both need conversion values set in Google Ads (e.g. booking amounts).
export const roiOf = (conversionsValue, cost) =>
  cost > 0 && conversionsValue > 0 ? (conversionsValue - cost) / cost : null;
export const formatRoi = (n) => (n == null ? "—" : `${n >= 0 ? "" : "−"}${Math.abs(Math.round(n * 100)).toLocaleString("en-IN")}%`);
