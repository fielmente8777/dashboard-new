// Pure helpers of the home page overview (`npm run test:home-overview`).

const number = (value) => (Number.isFinite(Number(value)) ? Number(value) : 0);
const ratio = (top, bottom) => (bottom > 0 ? top / bottom : null);

/**
 * Google Ads for the dates, from the shop's report when a shop is connected (it knows the orders
 * each platform brought), otherwise from the Google Ads numbers alone. null: not connected.
 *   shopPart  summary.google of the Shop sales API
 *   stats     { totals } of the Google Ads API, before: the same for the period before
 */
export const googlePart = ({ shopPart, stats, before, currency }) => {
  const totals = stats?.totals;
  if (!shopPart?.connected && !totals) return null;
  return {
    ...(shopPart?.connected
      ? shopPart
      : {
          connected: true,
          comparable: true,
          currency: currency || "INR",
          spend: number(totals.cost),
          previousSpend: before?.totals ? number(before.totals.cost) : null,
          reported: number(totals.conversionsValue) || null,
          orders: 0,
          sales: 0,
          roas: null,
        }),
    impressions: totals ? number(totals.impressions) : null,
    clicks: totals ? number(totals.clicks) : null,
    results: totals ? number(totals.conversions) : null,
  };
};

/** The same for Meta: `shopPart` is the Shop sales API's Meta answer, `ads` the live Meta snapshot's. */
export const metaPart = ({ shopPart, ads }) => {
  const totals = ads?.totals;
  if (!shopPart?.connected && !totals) return null;
  return {
    ...(shopPart?.connected
      ? shopPart
      : {
          connected: true,
          comparable: true,
          currency: ads.currency || "INR",
          spend: number(totals.spend),
          previousSpend: ads.previousTotals ? number(ads.previousTotals.spend) : null,
          reported: number(totals.purchaseValue) || null,
          orders: 0,
          sales: 0,
          roas: null,
        }),
    impressions: totals ? number(totals.impressions) : null,
    clicks: totals ? number(totals.clicks) : null,
    results: totals ? number(totals.purchases) + number(totals.conversations) + number(totals.leads) : null,
  };
};

const addUp = (rows, key) => (rows.every((r) => r[key] != null) ? rows.reduce((n, r) => n + r[key], 0) : null);

/**
 * The "Google and Meta" table: a row for each platform and, when both use one currency, a total.
 * A number one platform didn't give is null, and then the total has none either.
 */
export const adRows = ({ google, meta }) => {
  const rows = [google && { key: "google", ...google }, meta && { key: "meta", ...meta }].filter(Boolean).map((r) => ({
    ...r,
    cpc: r.clicks == null ? null : ratio(r.spend, r.clicks),
  }));
  if (rows.length < 2 || rows[0].currency !== rows[1].currency) return rows;
  const total = Object.fromEntries(["spend", "impressions", "clicks", "orders", "sales", "reported"].map((key) => [key, addUp(rows, key)]));
  return [
    ...rows,
    {
      key: "total",
      currency: rows[0].currency,
      ...total,
      cpc: total.clicks == null ? null : ratio(total.spend, total.clicks),
      roas: rows.every((r) => r.comparable) ? ratio(total.sales, total.spend) : null,
    },
  ];
};

/** Google Analytics' daily rows -> visits and page views of the period */
export const visitsOf = (rows) =>
  rows?.length ? { visits: rows.reduce((n, r) => n + number(r.sessions), 0), pageViews: rows.reduce((n, r) => n + number(r.pageViews), 0) } : null;
