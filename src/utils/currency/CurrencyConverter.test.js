import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { CurrencyConverter, FALLBACK_RATES } from "./CurrencyConverter.js";

// a tiny localStorage
const memoryStorage = (initial = {}) => {
  const data = new Map(Object.entries(initial));
  return {
    getItem: (k) => (data.has(k) ? data.get(k) : null),
    setItem: (k, v) => data.set(k, String(v)),
    dump: () => Object.fromEntries(data),
  };
};

const ratesResponse = (rates) => async () => ({ ok: true, json: async () => ({ result: "success", rates, time_last_update_utc: "Wed, 16 Dec 2026" }) });

describe("CurrencyConverter", () => {
  it("shows rupees by default, unchanged", () => {
    const c = new CurrencyConverter();
    assert.equal(c.code, "INR");
    assert.equal(c.format(1999), "₹1,999");
    assert.equal(c.format(125000), "₹1,25,000");
    assert.equal(c.format(3.4), "₹3.4");
    assert.equal(c.format(null), "—");
    assert.equal(c.format("abc"), "—");
  });

  it("converts rupees to euros with the rate table", () => {
    const c = new CurrencyConverter({ storage: memoryStorage() });
    c.rates = { ...FALLBACK_RATES, EUR: 0.01 };
    c.setCode("EUR");
    assert.equal(c.convert(1000), 10);
    // es-ES euro format: comma decimals, € after
    assert.match(c.format(1000), /^10,00\s€$/);
    assert.match(c.format(250000), /^2500\s€$|^2\.500\s€$/);
  });

  it("converts an amount that came in another currency (ad accounts)", () => {
    const c = new CurrencyConverter();
    c.rates = { ...FALLBACK_RATES, USD: 0.0125, EUR: 0.01 };
    assert.equal(c.convert(10, { from: "USD", to: "INR" }), 800);
    c.setCode("EUR");
    assert.equal(Math.round(c.convert(10, { from: "USD" }) * 100) / 100, 8);
    // same currency: never touched
    assert.equal(c.convert(42, { from: "EUR" }), 42);
  });

  it("shows an amount as it came when its currency has no rate", () => {
    const c = new CurrencyConverter();
    c.setCode("EUR");
    assert.match(c.format(5, { from: "XYZ" }), /5/);
  });

  it("remembers the picked currency and ignores unknown codes", () => {
    const storage = memoryStorage();
    const c = new CurrencyConverter({ storage });
    c.setCode("eur");
    assert.equal(c.code, "EUR");
    c.setCode("NOPE");
    assert.equal(c.code, "EUR");
    assert.equal(new CurrencyConverter({ storage }).code, "EUR");
  });

  it("uses the hotel's own currency only until one is picked", () => {
    const c = new CurrencyConverter({ storage: memoryStorage() });
    c.useDefault("EUR");
    assert.equal(c.code, "EUR");
    c.setCode("USD");
    c.useDefault("GBP");
    assert.equal(c.code, "USD");
  });

  it("tells subscribers when the currency changes", () => {
    const c = new CurrencyConverter();
    let calls = 0;
    const off = c.subscribe(() => (calls += 1));
    const before = c.getVersion();
    c.setCode("EUR");
    assert.equal(calls, 1);
    assert.notEqual(c.getVersion(), before);
    off();
    c.setCode("USD");
    assert.equal(calls, 1);
  });

  it("puts ≈ in front of a converted amount when asked", () => {
    const c = new CurrencyConverter();
    assert.equal(c.format(499, { approx: true }), "₹499");
    c.setCode("EUR");
    assert.match(c.format(499, { approx: true }), /^≈ /);
  });

  it("loads rates once, keeps them 12 hours, and keeps old ones when the call fails", async () => {
    let now = 1_000_000;
    let calls = 0;
    const storage = memoryStorage();
    const fetcher = async (...args) => {
      calls += 1;
      return ratesResponse({ EUR: 0.0111, USD: 0.012, BAD: -1 })(...args);
    };
    const c = new CurrencyConverter({ storage, fetcher, now: () => now });
    await c.loadRates();
    assert.equal(c.rates.EUR, 0.0111);
    assert.equal(calls, 1);
    await c.loadRates();
    assert.equal(calls, 1, "fresh rates are not fetched again");

    // a new page load reads them from storage
    const again = new CurrencyConverter({ storage, fetcher, now: () => now });
    assert.equal(again.rates.EUR, 0.0111);

    now += 13 * 60 * 60 * 1000;
    const failing = new CurrencyConverter({ storage, fetcher: async () => { throw new Error("offline"); }, now: () => now });
    await failing.loadRates();
    assert.equal(failing.rates.EUR, 0.0111);
  });

  it("explains a converted price for the tooltip", () => {
    const c = new CurrencyConverter();
    assert.equal(c.explain(100), "");
    c.rates = { ...FALLBACK_RATES, EUR: 0.01 };
    c.setCode("EUR");
    assert.match(c.explain(100), /^₹100 = 1,00\s€ \(approximate rate\)$/);
    assert.match(c.rateLine("EUR"), /^1 € = ₹100$/);
  });
});
