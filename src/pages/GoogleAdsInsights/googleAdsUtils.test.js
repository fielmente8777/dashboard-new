import assert from "node:assert/strict";
import { afterEach, describe, it } from "node:test";
import { currency } from "../../utils/currency/CurrencyConverter.js";
import { formatBudget, formatCpm, formatCurrency, setAccountCurrency } from "./googleAdsUtils.js";

const plain = (text) => text.replace(/\s/g, " ");

describe("money on the Google Ads page", () => {
  afterEach(() => {
    currency.code = "INR";
    currency.chosen = false;
    setAccountCurrency(undefined);
  });

  it("rupee accounts read as before", () => {
    setAccountCurrency("INR");
    assert.equal(formatCurrency(6245.4), "₹6,245.4");
    setAccountCurrency(null); // older accounts have no currency saved
    assert.equal(formatCurrency(1999), "₹1,999");
  });

  it("a euro account is shown in euros, not with a rupee sign", () => {
    setAccountCurrency("EUR");
    assert.match(plain(formatCurrency(0.38)), /^0,38 €$/);
    assert.match(plain(formatCpm(6245.4, 170702)), /^36,59 €$/);
  });

  it("picking the account's currency changes no amount", () => {
    setAccountCurrency("EUR");
    currency.code = "EUR";
    currency.chosen = true;
    assert.match(plain(formatCurrency(15.65)), /^15,65 €$/);
  });

  it("picking another currency converts from the account's", () => {
    setAccountCurrency("EUR");
    currency.chosen = true;
    currency.rates = { ...currency.rates, EUR: 0.01 };
    assert.equal(formatCurrency(10), "₹1,000.00");
  });

  it("budgets stay in the currency they are typed in", () => {
    setAccountCurrency("EUR");
    currency.chosen = true;
    assert.match(plain(formatBudget(60)), /^60 €$/);
  });
});
