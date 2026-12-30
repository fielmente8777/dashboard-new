import { formatMoney as convertedMoney } from "../../../../../utils/currency/CurrencyConverter.js";
// in the currency picked in the top bar (the wallet itself is in rupees)
export const formatMoney = (amount = 0, currency = "INR", maxFraction = 2) =>
  convertedMoney(Number(amount) || 0, { from: currency, digits: maxFraction, minDigits: Math.min(2, maxFraction) });

export const formatCount = (n = 0) =>
  new Intl.NumberFormat("en-IN").format(Number(n) || 0);

export const percent = (part = 0, total = 0) =>
  total > 0 ? Math.min(100, Math.round((part / total) * 100)) : 0;

export const formatDate = (iso) =>
  iso
    ? new Date(iso).toLocaleDateString("en-IN", {
        day: "numeric",
        month: "short",
        year: "numeric",
      })
    : "—";

// Automatic recharge: null = fine, else what is wrong with this amount (whole rupees).
// `limits` comes from the server: { amount: [min, max], below: [...], monthlyCap: [...] }
export const autoRechargeProblem = (key, values, limits = {}) => {
  const value = Number(values[key]);
  const [min, max] = limits[key] || [1, 100000];
  if (!Number.isInteger(value) || value < min || value > max) {
    return `A whole amount from ₹${formatCount(min)} to ₹${formatCount(max)}`;
  }
  if (key === "monthlyCap" && value < Number(values.amount)) return "Must be at least one recharge";
  return null;
};
