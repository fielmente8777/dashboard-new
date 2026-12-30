import { currency as converter } from "../../../../utils/currency/CurrencyConverter.js";

// Budgets are typed and charged in the ad account's currency, so they are never converted to the
// currency picked in the top bar.
export const budgetIn = (amount, code = "INR") => converter.format(Number(amount) || 0, { from: code, to: code, digits: Number.isInteger(Number(amount)) ? 0 : 2 });
