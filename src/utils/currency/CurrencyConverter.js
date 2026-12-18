// Shows every price in the dashboard in the currency the hotel picks (like Google Ads'
// "view in your currency"). Amounts are saved in rupees (or, for ad accounts, in their own
// currency); nothing saved is changed, only how it is shown.
//
//   currency.format(1999)                     "₹1,999" or, with EUR picked, "21,50 €"
//   currency.format(12.5, { from: "USD" })    an amount that came in dollars (Meta / Google Ads)
//   currency.convert(1999)                    the number only, in the picked currency
//   currency.setCode("EUR")                   remembered on this browser
//
// Rates: one free call (no key, no user data sent) to open.er-api.com, base INR, kept for
// 12 hours in localStorage. When that call fails the last saved rates are used, then the
// rough built-in ones below, so a price is never missing.
//
// The class has no React in it (node --test runs it); useCurrency() subscribes components.

export const CURRENCIES = [
  { code: "INR", name: "Indian rupee", symbol: "₹", locale: "en-IN" },
  { code: "EUR", name: "Euro", symbol: "€", locale: "es-ES" },
  { code: "USD", name: "US dollar", symbol: "$", locale: "en-US" },
  { code: "GBP", name: "British pound", symbol: "£", locale: "en-GB" },
  { code: "AED", name: "UAE dirham", symbol: "AED", locale: "en-AE" },
  { code: "AUD", name: "Australian dollar", symbol: "A$", locale: "en-AU" },
  { code: "CAD", name: "Canadian dollar", symbol: "C$", locale: "en-CA" },
  { code: "SGD", name: "Singapore dollar", symbol: "S$", locale: "en-SG" },
  { code: "CHF", name: "Swiss franc", symbol: "CHF", locale: "de-CH" },
  { code: "JPY", name: "Japanese yen", symbol: "¥", locale: "ja-JP" },
];

const BY_CODE = new Map(CURRENCIES.map((c) => [c.code, c]));

// 1 INR in each currency, rough, only used until the first real rates arrive
export const FALLBACK_RATES = {
  INR: 1,
  EUR: 0.0102,
  USD: 0.0117,
  GBP: 0.0089,
  AED: 0.043,
  AUD: 0.018,
  CAD: 0.016,
  SGD: 0.0153,
  CHF: 0.0094,
  JPY: 1.78,
};

const RATES_URL = "https://open.er-api.com/v6/latest/INR";
const CODE_KEY = "eaz.currency.code";
const RATES_KEY = "eaz.currency.rates";
const RATES_TTL_MS = 12 * 60 * 60 * 1000;
const FETCH_TIMEOUT_MS = 8000;

export class CurrencyConverter {
  /**
   * @param {object} deps
   * @param {Storage|null} deps.storage  localStorage, or null (tests, private mode)
   * @param {Function|null} deps.fetcher fetch, or null to never ask for rates
   * @param {() => number} deps.now
   */
  constructor({ storage = null, fetcher = null, now = () => Date.now() } = {}) {
    this.storage = storage;
    this.fetcher = fetcher;
    this.now = now;
    this.listeners = new Set();
    this.loading = null;

    const saved = this.read(RATES_KEY);
    this.rates = { ...FALLBACK_RATES, ...(saved?.rates || {}) };
    this.ratesAt = saved?.at || 0; // when they were fetched (0 = built-in)
    this.ratesDate = saved?.date || ""; // the provider's own "last updated"

    const code = this.storage?.getItem?.(CODE_KEY);
    this.code = BY_CODE.has(code) ? code : "INR";
    this.chosen = Boolean(code && BY_CODE.has(code)); // picked on this browser
    this.version = 0;
  }

  /* ---------- state for useSyncExternalStore ---------- */

  subscribe = (listener) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };

  // changes whenever the picked currency or the rates change
  getVersion = () => this.version;

  notify() {
    this.version += 1;
    this.listeners.forEach((listener) => listener());
  }

  /* ---------- the picked currency ---------- */

  info(code = this.code) {
    return BY_CODE.get(code) || BY_CODE.get("INR");
  }

  isSupported(code) {
    return BY_CODE.has(String(code || "").toUpperCase());
  }

  setCode(code) {
    const next = String(code || "").toUpperCase();
    if (!BY_CODE.has(next)) return;
    this.chosen = true;
    this.storage?.setItem?.(CODE_KEY, next);
    if (next === this.code) return;
    this.code = next;
    this.notify();
    this.loadRates();
  }

  // the hotel's own currency from its profile, used only until someone picks one here
  useDefault(code) {
    const next = String(code || "").toUpperCase();
    if (this.chosen || !BY_CODE.has(next) || next === this.code) return;
    this.code = next;
    this.notify();
    this.loadRates();
  }

  /* ---------- converting and formatting ---------- */

  // how many of `code` one rupee buys (the table is INR-based)
  rate(code) {
    const value = this.rates[String(code || "").toUpperCase()];
    return Number.isFinite(value) && value > 0 ? value : null;
  }

  /** the amount in `to` (default: the picked currency); null when a rate is missing */
  convert(amount, { from = "INR", to = this.code } = {}) {
    const n = Number(amount);
    if (!Number.isFinite(n)) return null;
    const src = String(from || "INR").toUpperCase();
    const dst = String(to || "INR").toUpperCase();
    if (src === dst) return n;
    const a = this.rate(src);
    const b = this.rate(dst);
    if (!a || !b) return null;
    return (n / a) * b;
  }

  /** true when amounts in `from` are shown in another currency right now */
  isConverted(from = "INR") {
    return String(from || "INR").toUpperCase() !== this.code;
  }

  /**
   * "₹1,999", "21,50 €", "€2.1K" (compact). Options:
   *   from      the currency the amount is in (default INR)
   *   to        show it in this one instead of the picked currency
   *   digits    max decimals (default: 0 for whole amounts over 100, else 2)
   *   minDigits min decimals
   *   compact   "1.2L" style short numbers
   *   approx    put "≈ " in front when it was converted (default false)
   */
  format(amount, { from = "INR", to = this.code, digits, minDigits, compact = false, approx = false } = {}) {
    const n = Number(amount);
    if (amount === null || amount === undefined || amount === "" || !Number.isFinite(n)) return "—";
    let target = String(to || "INR").toUpperCase();
    let value = this.convert(n, { from, to: target });
    if (value === null) {
      // no rate for it: show it as it came
      target = String(from || "INR").toUpperCase();
      value = n;
    }
    const info = this.info(target);
    const converted = target !== String(from || "INR").toUpperCase();
    // whole rupees stay whole; a converted amount keeps cents unless it is large
    const max = digits ?? (target === "JPY" ? 0 : converted ? (Math.abs(value) >= 1000 ? 0 : 2) : Number.isInteger(n) ? 0 : 2);
    // a converted price reads like one: "21,50 €", not "21,5 €"
    const min = Math.min(minDigits ?? (converted ? max : 0), max);
    let text;
    try {
      text = new Intl.NumberFormat(info.locale, {
        style: "currency",
        currency: target,
        ...(compact ? { notation: "compact", maximumFractionDigits: 1 } : { maximumFractionDigits: max, minimumFractionDigits: min }),
      }).format(value);
    } catch {
      text = `${info.symbol}${value.toFixed(max)}`;
    }
    return approx && converted ? `≈ ${text}` : text;
  }

  /** "₹1,999 = 21,50 € at 16 Dec rates": a tooltip for a converted price */
  explain(amount, { from = "INR" } = {}) {
    if (!this.isConverted(from)) return "";
    const original = this.format(amount, { from, to: from });
    const shown = this.format(amount, { from });
    const when = this.ratesAt ? ` (rate of ${new Date(this.ratesAt).toLocaleDateString("en-GB", { day: "numeric", month: "short" })})` : " (approximate rate)";
    return `${original} = ${shown}${when}`;
  }

  /** "1 € = ₹98.04": shown in the switcher */
  rateLine(code = this.code) {
    if (code === "INR") return "";
    const inr = this.convert(1, { from: code, to: "INR" });
    if (!inr) return "";
    return `1 ${this.info(code).symbol} = ₹${inr.toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;
  }

  /* ---------- rates ---------- */

  fresh() {
    return this.ratesAt && this.now() - this.ratesAt < RATES_TTL_MS;
  }

  /** fetches the rates once per 12 hours; never throws */
  async loadRates({ force = false } = {}) {
    if (!this.fetcher || (!force && this.fresh())) return;
    if (this.loading) return this.loading;
    this.loading = (async () => {
      const controller = typeof AbortController === "function" ? new AbortController() : null;
      const timer = controller ? setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS) : null;
      try {
        const res = await this.fetcher(RATES_URL, controller ? { signal: controller.signal } : undefined);
        if (!res?.ok) return;
        const body = await res.json();
        const next = this.pickRates(body?.rates);
        if (!next) return;
        this.rates = { ...FALLBACK_RATES, ...next };
        this.ratesAt = this.now();
        this.ratesDate = body?.time_last_update_utc || "";
        this.write(RATES_KEY, { rates: next, at: this.ratesAt, date: this.ratesDate });
        this.notify();
      } catch {
        // offline or blocked: the saved / built-in rates stay
      } finally {
        if (timer) clearTimeout(timer);
        this.loading = null;
      }
    })();
    return this.loading;
  }

  // only the currencies we show, and only sane numbers
  pickRates(rates) {
    if (!rates || typeof rates !== "object") return null;
    const out = { INR: 1 };
    let found = 0;
    for (const { code } of CURRENCIES) {
      const value = Number(rates[code]);
      if (code !== "INR" && Number.isFinite(value) && value > 0) {
        out[code] = value;
        found += 1;
      }
    }
    return found ? out : null;
  }

  read(key) {
    try {
      const raw = this.storage?.getItem?.(key);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  }

  write(key, value) {
    try {
      this.storage?.setItem?.(key, JSON.stringify(value));
    } catch {
      // storage full or blocked: rates are fetched again next time
    }
  }
}

const browserStorage = () => {
  try {
    return typeof window !== "undefined" ? window.localStorage : null;
  } catch {
    return null;
  }
};

// the one the whole dashboard uses
export const currency = new CurrencyConverter({
  storage: browserStorage(),
  fetcher: typeof fetch === "function" && typeof window !== "undefined" ? (...args) => fetch(...args) : null,
});

/** shortcut for plain functions (formatters in utils files): the picked currency, right now */
export const formatMoney = (amount, options) => currency.format(amount, options);
