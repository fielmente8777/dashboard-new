import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { currency } from "../../utils/currency/CurrencyConverter.js";
import { formatCredits, formatPerUse } from "./aiCredits.js";

// The AI wallet follows "Show prices in" like WhatsApp and Calls do; in rupees nothing changes.
describe("AI wallet amounts", () => {
  it("in rupees: whole stays whole, paise shown when there are any", () => {
    currency.setCode("INR");
    assert.equal(formatCredits(100), "₹100");
    assert.equal(formatCredits(99.5), "₹99.50");
    assert.equal(formatPerUse(0.5), "₹0.50");
  });

  it("in another picked currency: converted like every other price", () => {
    currency.setCode("EUR");
    assert.match(formatCredits(100), /€/);
    assert.doesNotMatch(formatCredits(100), /₹/);
    assert.match(formatPerUse(0.5), /€/);
    currency.setCode("INR");
  });
});
