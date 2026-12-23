import { formatCurrency, formatPercent, formatShare } from "./googleAdsUtils";

const MAX = 6;

// Plain advice worked out from the numbers on the page, most useful first.
// Each: { id, tone, title, text, tab? } — `tab` opens the report that shows it.
export const buildSuggestions = ({ totals = {}, derived = {}, overview, items = [], itemNoun, keywords = [], searchTerms = [] }) => {
  const list = [];
  const share = overview?.impressionShare;

  if (share && share.lostToBudget >= 0.15) {
    list.push({
      id: "budget",
      tone: "amber",
      title: `Budget is cutting your ads off (${formatShare(share.lostToBudget)} of searches missed)`,
      text: "Your ads stopped showing because the daily budget ran out. If these clicks convert well, raise the budget of the campaigns with the best cost per conversion.",
    });
  }
  if (share && share.lostToRank >= 0.4) {
    list.push({
      id: "rank",
      tone: "amber",
      title: `Ad rank lost ${formatShare(share.lostToRank)} of searches`,
      text: "Other advertisers ranked higher. Improve ad text and landing page (quality score), or raise bids on your best keywords.",
      tab: "keywords",
    });
  }

  const wasted = searchTerms
    .filter((t) => t.cost > 0 && !t.conversions && t.info?.status !== "EXCLUDED")
    .sort((a, b) => b.cost - a.cost)
    .slice(0, 3);
  const wastedCost = wasted.reduce((sum, t) => sum + t.cost, 0);
  if (wasted.length && totals.cost > 0 && wastedCost / totals.cost >= 0.05) {
    list.push({
      id: "negatives",
      tone: "red",
      title: `${formatCurrency(wastedCost)} went to searches that never converted`,
      text: `For example: "${wasted.map((t) => t.label).join('", "')}". Add the ones that don't fit your hotel as negative keywords.`,
      tab: "searchTerms",
    });
  }

  const lowQuality = keywords.filter((k) => k.info?.qualityScore != null && k.info.qualityScore <= 4 && k.cost > 0);
  if (lowQuality.length) {
    list.push({
      id: "quality",
      tone: "amber",
      title: `${lowQuality.length} keyword${lowQuality.length === 1 ? " has" : "s have"} a low quality score (4/10 or less)`,
      text: `Such as "${lowQuality[0].label}". Low scores make each click cost more. Put the keyword in the ad headline and make the landing page about it.`,
      tab: "keywords",
    });
  }

  const noConv = items.filter((r) => r.cost > 0 && !r.conversions).sort((a, b) => b.cost - a.cost);
  if (noConv.length && noConv[0].cost >= Math.max(500, (totals.cost || 0) * 0.1)) {
    list.push({
      id: "no-conv",
      tone: "red",
      title: `${noConv[0].name}: ${formatCurrency(noConv[0].cost)} spent, no conversions`,
      text: `Check its keywords and landing page, or pause it and move the budget to a ${itemNoun} that converts.`,
      tab: "items",
    });
  }

  const best = items.filter((r) => r.conversions >= 2).sort((a, b) => a.costPerConversion - b.costPerConversion)[0];
  if (best && derived.costPerConversion && best.costPerConversion < derived.costPerConversion * 0.7) {
    list.push({
      id: "best",
      tone: "green",
      title: `${best.name} gets conversions cheapest (${formatCurrency(best.costPerConversion)} each)`,
      text: "Give it more of the budget: it gets enquiries for much less than the average.",
      tab: "items",
    });
  }

  if (totals.impressions > 500 && derived.ctr < 0.02) {
    list.push({
      id: "ctr",
      tone: "amber",
      title: `Few people click your ads (CTR ${formatPercent(derived.ctr)})`,
      text: "Search ads usually get 3% or more. Write headlines with the place name, a price or an offer (\"Free breakfast\", \"Book direct and save\").",
    });
  }
  if (totals.clicks > 50 && !totals.conversions) {
    list.push({
      id: "tracking",
      tone: "red",
      title: "Clicks but no conversions",
      text: "Conversion tracking may be missing. In Google Ads set up conversions for calls, enquiry forms and bookings, so Google can find more people who book.",
      tab: "conversions",
    });
  } else if (totals.conversions > 0 && !totals.conversionsValue) {
    list.push({
      id: "values",
      tone: "blue",
      title: "Add a value to your conversions",
      text: "With the booking amount on each conversion you see ROAS and ROI, and Google can aim for the most valuable guests.",
      tab: "conversions",
    });
  }
  return list.slice(0, MAX);
};

