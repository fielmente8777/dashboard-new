import {
  BadgeCheck,
  Info,
  MousePointerClick,
  Target,
  TrendingDown,
  TrendingUp,
  Wallet,
} from "lucide-react";
import Icon from "../../../components/ui/Icon";
import StatCard from "../../../components/ui/StatCard";
import {
  formatCurrency,
  formatNumber,
  formatPercent,
  formatRoas,
  formatRoi,
  percentChange,
  roiOf,
} from "../googleAdsUtils";

// whole conversions as whole numbers (Google's 372.98 shows as 373)
const formatConversions = (n = 0) =>
  Math.abs(n - Math.round(n)) < 0.05 || n >= 100 ? formatNumber(n) : n.toFixed(1);

// the four numbers people look at first; `key` is a field of the merged numbers
const HEADLINE = [
  { key: "cost", label: "Spend", icon: Wallet, format: formatCurrency, lowerIsBetter: true },
  { key: "clicks", label: "Clicks", icon: MousePointerClick, format: formatNumber },
  { key: "conversions", label: "Conversions", icon: BadgeCheck, format: formatConversions },
  { key: "costPerConversion", label: "Cost / conversion", icon: Target, format: formatCurrency, lowerIsBetter: true },
];

// how well the money worked; `hint` shows on hover
const EFFICIENCY = [
  { key: "impressions", label: "Impressions", hint: "Times your ads were shown", format: formatNumber },
  { key: "ctr", label: "CTR", hint: "Click-through rate: clicks ÷ impressions", format: formatPercent, points: true },
  { key: "averageCpc", label: "Avg. CPC", hint: "Average cost per click", format: formatCurrency, lowerIsBetter: true },
  { key: "averageCpm", label: "Avg. CPM", hint: "Cost per 1,000 impressions", format: formatCurrency, lowerIsBetter: true },
  { key: "conversionRate", label: "Conv. rate", hint: "Conversions ÷ clicks", format: formatPercent, points: true },
  { key: "conversionsValue", label: "Conv. value", hint: "The value of the conversions (booking amounts) set in Google Ads", format: formatCurrency },
  { key: "roas", label: "ROAS", hint: "Return on ad spend: conversion value ÷ spend. 5.00× = 5 back for every 1 spent", format: formatRoas, needsValue: true },
  { key: "roi", label: "ROI", hint: "Return on investment: (conversion value − spend) ÷ spend. 400% = earned 4 times the spend on top of it", format: formatRoi, needsValue: true, points: true },
];

// every number of the cards, the server's and the ones worked out here
const merged = (totals = {}, derived = {}) => ({
  ...totals,
  ...derived,
  conversionsValue: totals.conversionsValue || 0,
  averageCpm: totals.impressions > 0 ? (totals.cost / totals.impressions) * 1000 : 0,
  roi: roiOf(totals.conversionsValue, totals.cost),
});

// change against the previous period, coloured by whether it is good
// a change that stays short: 12.5%, 340%, 41× (for 4,000%+), or "1.6 pts" for rates
const changeText = (value, points) => {
  const v = Math.abs(value);
  if (points) return `${v.toFixed(1)} pts`;
  if (value >= 900) return `${(1 + value / 100).toFixed(0)}×`;
  return v >= 100 ? `${Math.round(v)}%` : `${v}%`;
};

// a rate's change in percentage points (9.4% -> 7.8% is 1.6 pts), others in %
const changeOf = (item, now, before) => {
  if (now == null || before == null) return null;
  if (item.points) return +((now - before) * 100).toFixed(1) || null;
  return percentChange(now, before);
};

// change against the previous period, coloured by whether it is good
const Change = ({ value, lowerIsBetter, points }) => {
  if (value == null || value === 0) return null;
  const good = lowerIsBetter ? value < 0 : value > 0;
  return (
    <span
      title={points ? "Change in percentage points vs the previous period" : "Change vs the previous period"}
      className={`inline-flex items-center gap-0.5 whitespace-nowrap text-xs font-medium ${
        good ? "text-emerald-600 dark:text-emerald-400" : "text-red-600 dark:text-red-400"
      }`}
    >
      <Icon icon={value > 0 ? TrendingUp : TrendingDown} size="sm" />
      {changeText(value, points)}
    </span>
  );
};

// The four numbers people look at first (also the home page's top row when Google Ads leads it).
export const AdsHeadlineCards = ({ totals = {}, derived = {}, previous, className = "" }) => {
  const all = merged(totals, derived);
  const before = previous ? merged(previous.totals, previous.derived) : undefined;
  return (
    <div className={`anim-stagger grid grid-cols-2 gap-3 xl:grid-cols-4 ${className}`}>
      {HEADLINE.map((card) => {
        const raw = percentChange(all[card.key], before?.[card.key]);
        const change = raw != null && Math.abs(raw) >= 100 ? Math.round(raw) : raw;
        return (
          <StatCard
            key={card.key}
            label={card.label}
            icon={card.icon}
            value={card.key === "costPerConversion" && !totals.conversions ? "—" : card.format(all[card.key])}
            {...(change != null && {
              growth: change,
              trend: change > 0 ? "up" : change < 0 ? "down" : "flat",
              caption: "vs previous period",
              lowerIsBetter: card.lowerIsBetter,
            })}
          />
        );
      })}
    </div>
  );
};

// showHeadline={false}: only the efficiency row (the four numbers are already shown above it)
const KpiGrid = ({ totals, derived = {}, previous, showHeadline = true }) => {
  const all = merged(totals, derived);
  const before = previous ? merged(previous.totals, previous.derived) : undefined;
  const hasValue = totals.cost > 0 && totals.conversionsValue > 0;

  return (
    <div className="space-y-3">
      {showHeadline && <AdsHeadlineCards totals={totals} derived={derived} previous={previous} />}

      <dl className="grid grid-cols-2 divide-app-border! overflow-hidden rounded-xl border border-app-border! bg-app-surface sm:grid-cols-4 2xl:grid-cols-8 2xl:divide-x">
        {EFFICIENCY.map((item) => {
          const missing = item.needsValue && !hasValue;
          return (
            <div key={item.key} className="min-w-0 px-4 py-3" title={missing ? `${item.hint}. Needs conversion values in Google Ads.` : item.hint}>
              <dt className="flex items-center gap-1 text-xs font-medium text-app-text-muted">
                {item.label}
                <Icon icon={Info} size="xs" tone="faint" />
              </dt>
              <dd className="mt-1 flex min-w-0 flex-col items-start gap-0.5">
                <span className="max-w-full truncate text-lg font-semibold tabular-nums text-app-text">
                  {missing ? "—" : item.format(all[item.key])}
                </span>
                {!missing && (
                  <Change
                    value={changeOf(item, all[item.key], before?.[item.key])}
                    lowerIsBetter={item.lowerIsBetter}
                    points={item.points}
                  />
                )}
              </dd>
            </div>
          );
        })}
      </dl>
      {!hasValue && totals.conversions > 0 && (
        <p className="text-xs text-app-text-muted">
          ROAS and ROI need a value on each conversion (for example the booking amount). Set it in Google Ads under
          Goals → Conversions → the action → Value.
        </p>
      )}
    </div>
  );
};

export default KpiGrid;
