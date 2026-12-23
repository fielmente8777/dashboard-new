import {
  formatCompact,
  formatCurrency,
  formatNumber,
  formatPercent,
} from "../googleAdsUtils";

const dash = <span className="text-app-text-faint">—</span>;

export const num = (header, key, format) => ({
  key,
  header,
  className: "text-right tabular-nums",
  render: (row) => (row[key] ? format(row[key]) : dash),
});

// the numbers every report has, in Google Ads' order
export const METRIC_COLUMNS = [
  num("Impr.", "impressions", formatCompact),
  num("Clicks", "clicks", formatNumber),
  num("CTR", "ctr", formatPercent),
  num("Avg. CPC", "averageCpc", formatCurrency),
  num("Cost", "cost", formatCurrency),
  num("Conv.", "conversions", (n) => (Number.isInteger(n) ? formatNumber(n) : n.toFixed(2))),
  num("Conv. rate", "conversionRate", formatPercent),
  num("Cost / conv.", "costPerConversion", formatCurrency),
  num("Conv. value", "conversionsValue", formatCurrency),
];

