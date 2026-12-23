import { formatMoney } from "../../utils/currency/CurrencyConverter.js";
// The "Compare plans" table, made from the catalogue (gian-new /billing/account → catalogue), so
// it always says what the server charges. No React imports, so `npm run test:billing` runs it.
//   plans    - [{ code, name, price, isCustom, includedApps, limits, support, extraUserPrice, frontDeskUserPrice }]
//   apps     - the active apps [{ code, name, price, sortOrder }]
//   settings - { seatPrice, frontDeskSeatPrice }
// Each row: { label, cells: [text per plan], tone: [null | "included" per plan], bold? }

// rupees, or "≈ 5,10 €" when another currency is picked in the top bar (charged in rupees)
const inr = (n) => formatMoney(Number(n || 0), { approx: true });
const SUPPORT = { none: "Community", standard: "Email", premium: "Priority", enterprise: "Dedicated account manager" };
const custom = (plan) => plan.isCustom && !(plan.price > 0);

const listNames = (names) => names.join(", ");

export const comparisonRows = (plans, apps, settings) => {
  const row = (label, cell, extra = {}) => {
    const cells = plans.map(cell);
    return {
      label,
      cells: cells.map((c) => (typeof c === "string" ? c : c.text)),
      tone: cells.map((c) => (typeof c === "string" ? null : c.tone)),
      ...extra,
    };
  };
  const included = { text: "Included", tone: "included" };

  const rows = [
    row("Platform fee / property", (p) => (custom(p) ? "Custom quote" : inr(p.price)), { bold: true }),
    row("Properties", (p) => (p.limits.properties < 0 ? "Unlimited" : String(p.limits.properties))),
    row("Full users included", (p) => {
      const n = p.limits.teamMembers;
      if (n < 0) return custom(p) ? "As quoted" : "Unlimited";
      return n === 1 ? "1 (admin)" : `${n} (incl. admin)`;
    }),
    row("Extra full user", (p) => {
      if (p.limits.teamMembers < 0) return custom(p) ? "Volume pricing" : included;
      const price = p.extraUserPrice ?? settings?.seatPrice ?? 0;
      return custom(p) && p.extraUserPrice == null ? "Volume pricing" : `${inr(price)} / month`;
    }),
    row("Front-desk user", (p) => {
      const price = p.frontDeskUserPrice ?? settings?.frontDeskSeatPrice ?? 0;
      return price === 0 ? included : `${inr(price)} / month`;
    }),
    row("AI wallet money per user / month", (p) => {
      const n = p.limits.aiCreditsPerUser ?? 0;
      if (n < 0) return custom(p) ? "Custom" : "Unlimited";
      return `₹${n.toLocaleString("en-IN")}`;
    }),
    row("Website, CMS and SEO tools", () => included),
    row("Front desk and payment gateway", () => included),
  ];

  // apps that read the same across every plan share a row ("WhatsApp Chat, Exotel Call Tracking")
  const groups = [];
  for (const app of apps) {
    const states = plans.map((p) => (custom(p) || p.includedApps.includes(app.code) ? "in" : `add:${app.price}`));
    const key = states.join("|");
    const group = groups.find((g) => g.key === key);
    if (group) group.apps.push(app);
    else groups.push({ key, states, apps: [app] });
  }
  for (const group of groups) {
    const each = group.apps.length > 1 ? " each" : "";
    rows.push(
      row(listNames(group.apps.map((a) => a.name)), (_p, i) =>
        group.states[i] === "in" ? included : `Add-on · ${inr(group.states[i].slice(4))}${each}`,
      ),
    );
  }

  rows.push(row("Support", (p) => SUPPORT[p.support] || p.support));
  return rows;
};
