/**
 * Countries a hotel's guests usually come from, with the shape of a mobile number there
 * (written without the country code and without the leading 0). The order is the tie-break
 * when a number fits several countries and nothing else decides.
 */
export const COUNTRIES = [
  { code: "91", name: "India", iso: "IN", mobile: /^[6-9]\d{9}$/ },
  { code: "971", name: "UAE", iso: "AE", aliases: ["united arab emirates", "dubai", "abu dhabi"], mobile: /^5[024568]\d{7}$/ },
  { code: "1", name: "USA / Canada", iso: "US", aliases: ["usa", "us", "united states", "america", "canada", "ca"], mobile: /^[2-9]\d{2}[2-9]\d{6}$/ },
  { code: "44", name: "United Kingdom", iso: "GB", aliases: ["uk", "england", "britain", "great britain", "scotland", "wales"], mobile: /^7\d{9}$/ },
  { code: "977", name: "Nepal", iso: "NP", mobile: /^9[78]\d{8}$/ },
  { code: "880", name: "Bangladesh", iso: "BD", mobile: /^1[3-9]\d{8}$/ },
  { code: "94", name: "Sri Lanka", iso: "LK", aliases: ["srilanka"], mobile: /^7\d{8}$/ },
  { code: "966", name: "Saudi Arabia", iso: "SA", aliases: ["saudi", "ksa"], mobile: /^5\d{8}$/ },
  { code: "974", name: "Qatar", iso: "QA", mobile: /^[3567]\d{7}$/ },
  { code: "968", name: "Oman", iso: "OM", mobile: /^[79]\d{7}$/ },
  { code: "965", name: "Kuwait", iso: "KW", mobile: /^[569]\d{7}$/ },
  { code: "973", name: "Bahrain", iso: "BH", mobile: /^[36]\d{7}$/ },
  { code: "65", name: "Singapore", iso: "SG", mobile: /^[89]\d{7}$/ },
  { code: "60", name: "Malaysia", iso: "MY", mobile: /^1\d{8,9}$/ },
  { code: "66", name: "Thailand", iso: "TH", mobile: /^[689]\d{8}$/ },
  { code: "61", name: "Australia", iso: "AU", mobile: /^4\d{8}$/ },
  { code: "49", name: "Germany", iso: "DE", aliases: ["deutschland"], mobile: /^1[5-7]\d{8,9}$/ },
  { code: "33", name: "France", iso: "FR", mobile: /^[67]\d{8}$/ },
];

/**
 * Picks the country code of a number written without one.
 *  1. the row's own Country column ("UAE", "+971", "AE") when the file has one;
 *  2. the hotel's own country (home) when the number fits a mobile there;
 *  3. the only country it fits (sure only when the file has other numbers from there);
 *  4. of several, the one most numbers in the same file already carry (+971 … elsewhere);
 *  5. else the first fitting one in COUNTRIES, or home when it fits none (a landline).
 * Every guess that is not sure is listed, so the hotel sees it before importing.
 */
export class PhoneCountry {
  /** "India", "+91", "91", "IN", "dubai" -> "91"; null when unknown */
  static codeOf(value) {
    const text = String(value ?? "").trim().toLowerCase();
    if (!text) return null;
    const digits = text.replace(/^\+|^00/, "");
    if (/^\d{1,3}$/.test(digits)) return COUNTRIES.some((c) => c.code === digits) ? digits : null;
    const plain = text.replace(/[^a-z ]/g, "").trim();
    const hit = COUNTRIES.find(
      (c) => c.name.toLowerCase() === plain || c.iso.toLowerCase() === plain || (c.aliases ?? []).includes(plain),
    );
    return hit?.code ?? null;
  }

  static nameOf(code) {
    return COUNTRIES.find((c) => c.code === code)?.name ?? `+${code}`;
  }

  /** The country code a full number ("919876543210", no +) starts with, or null. */
  static prefixOf(digits) {
    for (const length of [1, 2, 3]) {
      const code = digits.slice(0, length);
      if (COUNTRIES.some((c) => c.code === code)) return code;
    }
    return null;
  }

  /**
   * @param {string} home the hotel's country code
   * @param {Map<string, number>} seen how many numbers of the file already carry each code
   */
  constructor(home, seen = new Map()) {
    this.home = home;
    this.seen = seen;
  }

  /** @returns {{ code: string, sure: boolean }} for a local number (no code, no leading 0) */
  pick(national, rowCountry = null) {
    if (rowCountry) return { code: rowCountry, sure: true };
    const fits = COUNTRIES.filter((c) => c.mobile.test(national)).map((c) => c.code);
    if (fits.includes(this.home)) return { code: this.home, sure: true };
    // one other country fits: sure only when the file already has numbers from there
    // ("0135 2345678", an Indian landline, has the shape of a Bangladeshi mobile)
    if (fits.length === 1) return { code: fits[0], sure: (this.seen.get(fits[0]) ?? 0) > 0 };
    if (fits.length > 1) {
      const ranked = [...fits].sort((a, b) => (this.seen.get(b) ?? 0) - (this.seen.get(a) ?? 0));
      const top = this.seen.get(ranked[0]) ?? 0;
      return { code: ranked[0], sure: top > 0 && top > (this.seen.get(ranked[1]) ?? 0) };
    }
    return { code: this.home, sure: false };
  }
}
