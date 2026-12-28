import { currency } from "../../utils/currency/CurrencyConverter.js";

const nf = new Intl.NumberFormat("en-IN");
export const count = (n) => nf.format(Math.round(Number(n) || 0));

// Money in the shop's own currency, unless someone picked another one in the top bar.
const target = (from) => (currency.chosen ? currency.code : from);
export const money = (value, from) => {
  if (value == null) return "—";
  const code = from || "EUR";
  const cents = Math.abs(value) < 1000 && !Number.isInteger(value) ? 2 : 0; // 99,60 € and 78 €, but 2149 €
  return currency.format(value, { from: code, to: target(code), digits: cents, minDigits: cents });
};
export const moneyShort = (value, from) => currency.format(value || 0, { from: from || "EUR", to: target(from || "EUR"), compact: true });

// "12 min ago", "3 h ago", "24 Dec"
export const ago = (date) => {
  const minutes = Math.max(0, Math.round((Date.now() - new Date(date).getTime()) / 60000));
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.round(minutes / 60);
  return hours < 24 ? `${hours} h ago` : new Date(date).toLocaleDateString("en-IN", { day: "numeric", month: "short" });
};

export const day = (iso) =>
  new Date(`${iso}T00:00:00`).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
