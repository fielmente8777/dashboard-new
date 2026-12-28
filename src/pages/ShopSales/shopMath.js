// Pure helpers of the Shop sales page (no imports, so `node --test` runs them).
// npm run test:shop-sales

// Where an order came from, as gian names it, in the page's words. `ads` marks the paid ones.
export const CHANNELS = {
  google_ads: { label: "Google Ads", ads: true },
  meta_ads: { label: "Meta ads", ads: true },
  google: { label: "Google search (free)" },
  social: { label: "Facebook & Instagram (free)" },
  direct: { label: "Typed the address" },
  email: { label: "Email" },
  referral: { label: "Other websites" },
  search: { label: "Other search engines" },
  campaign: { label: "Other campaigns" },
  staff: { label: "Added by staff" },
  unknown: { label: "Not recorded" },
};

export const channelLabel = (channel) => CHANNELS[channel]?.label || "Other";

/** percent change against the period before; undefined when there is nothing to compare with */
export const growth = (now, before) => {
  const a = Number(now);
  const b = Number(before);
  if (now == null || before == null || !Number.isFinite(a) || !Number.isFinite(b) || b === 0) return undefined;
  return Math.round(((a - b) / b) * 100);
};

export const trendOf = (value) => (value === undefined ? {} : { growth: value, trend: value > 0 ? "up" : value < 0 ? "down" : "flat" });

/**
 * Google and Meta together. Money in two currencies is never added: `spend` is then null.
 * `roas`: sales the shop recorded from the ads ÷ what the ads cost.
 */
export const adsTogether = (parts, currency) => {
  const on = parts.filter((p) => p?.connected);
  const spending = on.filter((p) => p.spend > 0);
  const mixed = spending.some((p) => !p.comparable || (currency && p.currency !== currency));
  const sum = (key) => on.reduce((n, p) => n + (p[key] || 0), 0);
  const spend = mixed ? null : sum("spend");
  const sales = sum("sales");
  const previous = on.every((p) => p.previousSpend != null) && !mixed ? sum("previousSpend") : null;
  return {
    connected: on.length > 0,
    mixed,
    spend,
    previousSpend: on.length ? previous : null,
    sales,
    orders: sum("orders"),
    roas: spend ? Math.round((sales / spend) * 100) / 100 : null,
  };
};

/** sales per day or month with each platform's spend on the same day; null = not known (yet) */
export const chartRows = (timeline = [], google, meta) => {
  const spendOf = (part) => (part?.connected && part.comparable ? new Map(part.timeline.map((p) => [p.key, p.spend])) : null);
  const g = spendOf(google);
  const m = spendOf(meta);
  return timeline.map((point) => {
    const googleSpend = g && !(google.knownFrom && point.key < google.knownFrom.slice(0, point.key.length)) ? g.get(point.key) || 0 : null;
    const metaSpend = m ? m.get(point.key) || 0 : null;
    return {
      ...point,
      google: googleSpend,
      meta: metaSpend,
      spend: googleSpend == null && metaSpend == null ? null : (googleSpend || 0) + (metaSpend || 0),
    };
  });
};

/** both platforms' campaigns in one list, best sales first */
export const allCampaigns = (google, meta) =>
  [
    ...(google?.campaigns || []).map((c) => ({ ...c, platform: "google", currency: google.currency })),
    ...(meta?.campaigns || []).map((c) => ({ ...c, platform: "meta", currency: meta.currency })),
  ].sort((a, b) => b.sales - a.sales || (b.spend || 0) - (a.spend || 0));

/** 7 -> "7.0×"; null -> "—" */
export const times = (value) => (value == null ? "—" : `${value >= 100 ? Math.round(value) : value.toFixed(1)}×`);
export const percent = (share) => (share == null ? "—" : `${Math.round(share * 100)}%`);
