import * as XLSX from "xlsx";
import { COUNTRIES, PhoneCountry } from "./phoneCountry";

/** Country codes a hotel can force for numbers written without one. */
export const COUNTRY_CODES = COUNTRIES.map((c) => ({ value: c.code, label: `${c.name} (+${c.code})` }));

// words in a header that mean "this column holds phone numbers", best first
const PHONE_WORDS = ["whatsapp", "mobile", "phone", "cell", "contact", "number", "tel"];
const NAME_WORDS = ["fullname", "guestname", "customername", "contactname", "name"];
const HEADER_SCAN_ROWS = 15;
const SKIPPED_SHOWN = 20;

/**
 * Reads the numbers of a WhatsApp group from an Excel or CSV file, forgiving about the layout:
 * - the phone column is found by its header ("Mobile No.", "Phone Number", "WhatsApp", "Contact")
 *   in any of the first rows (title rows above it are fine), or else by its values when the file
 *   has no headers at all;
 * - a number written without a country code gets one: detected for each number (PhoneCountry:
 *   the row's Country column, the hotel's country, the shape of the number, the codes other
 *   numbers of the file carry), or one code the hotel chose for all of them; so "98765 43210",
 *   "098765-43210" and "+91 98765 43210" are the same person;
 * - a cell with two numbers ("98765 43210 / 91234 56789") gives both;
 * - the same number twice is kept once.
 * The file is read once (`load`); `numbers(choice, home)` can then run again for another choice.
 */
export class GroupFileReader {
  /** @param {File} file */
  static async load(file) {
    if (!/\.(csv|xlsx|xls)$/i.test(file.name)) throw new Error("Pick a CSV, XLS or XLSX file.");
    // raw values: Excel shows 919876543210 as "9.19877E+11" in General format, which loses digits
    const workbook = XLSX.read(await file.arrayBuffer(), { type: "array", raw: true });
    const sheets = workbook.SheetNames.map((name) => ({
      name,
      rows: XLSX.utils.sheet_to_json(workbook.Sheets[name], { header: 1, defval: "", raw: true }),
    }));
    return new GroupFileReader(file.name, sheets);
  }

  constructor(fileName, sheets) {
    this.fileName = fileName;
    this.layouts = sheets.map((sheet) => GroupFileReader.layoutOf(sheet)).filter(Boolean);
    if (!this.layouts.length) {
      throw new Error("No column of phone numbers was found. Put the numbers in a column called Phone, Mobile or WhatsApp.");
    }
  }

  /** Which column holds the phones (and names) in a sheet, and the row the data starts on. */
  static layoutOf({ name, rows }) {
    const scan = rows.slice(0, HEADER_SCAN_ROWS);
    for (let r = 0; r < scan.length; r += 1) {
      const headers = scan[r].map(GroupFileReader.headerKey);
      const phone = GroupFileReader.bestColumn(headers, PHONE_WORDS);
      if (phone === -1) continue;
      // a header row: the column below it must hold at least some numbers
      if (!rows.slice(r + 1, r + 51).some((row) => GroupFileReader.digitsIn(row[phone]).length >= 7)) continue;
      const country = headers.findIndex((h, i) => i !== phone && h.includes("country"));
      const first = headers.indexOf("firstname");
      const last = headers.indexOf("lastname");
      return {
        sheet: name,
        rows,
        start: r + 1,
        phone,
        phoneHeader: String(scan[r][phone]).trim(),
        name: first >= 0 ? -1 : GroupFileReader.bestColumn(headers, NAME_WORDS, phone),
        first,
        last,
        country,
      };
    }
    // no header: the column where most of the first rows look like phone numbers
    const sample = rows.slice(0, 50);
    const width = Math.max(0, ...sample.map((row) => row.length));
    let phone = -1;
    let best = 0;
    for (let c = 0; c < width; c += 1) {
      const hits = sample.filter((row) => /^\d{7,15}$/.test(GroupFileReader.digitsIn(row[c]))).length;
      if (hits > best) [phone, best] = [c, hits];
    }
    if (phone === -1 || best < Math.min(3, sample.length)) return null;
    const text = (c) => sample.filter((row) => /[a-z]/i.test(String(row[c] ?? ""))).length;
    let nameCol = -1;
    for (let c = 0; c < width; c += 1) if (c !== phone && text(c) > (nameCol === -1 ? 0 : text(nameCol))) nameCol = c;
    return { sheet: name, rows, start: 0, phone, phoneHeader: null, name: nameCol, first: -1, last: -1, country: -1 };
  }

  static headerKey(value) {
    return String(value ?? "").toLowerCase().replace(/[^a-z]/g, "");
  }

  /** The column whose header has the earliest word of the list ("whatsapp" beats "phone"). */
  static bestColumn(headers, words, not = -1) {
    for (const word of words) {
      const exact = headers.findIndex((h, i) => i !== not && h === word);
      if (exact !== -1) return exact;
      // "Contact Name" or "Email" is not the phone column, "Room Number" not the name
      const part = headers.findIndex(
        (h, i) => i !== not && h.includes(word) && !/email|mail/.test(h) && (words !== PHONE_WORDS || !h.includes("name")),
      );
      if (part !== -1) return part;
    }
    return -1;
  }

  static digitsIn(value) {
    return GroupFileReader.cellText(value).replace(/\D/g, "");
  }

  /** Excel keeps big numbers as numbers: 919876543210 must not become "9.19876543210e+11". */
  static cellText(value) {
    // whole numbers below 1e21 print in full
    if (typeof value === "number") return Number.isFinite(value) ? String(Math.round(value)) : "";
    return String(value ?? "").trim();
  }

  /**
   * One written number -> { phone: "+<code><number>", added, sure }, or null when it cannot be
   * a phone. `added` is the country code filled in (null when the number had one), `sure` false
   * when that code is a guess. `choose(national)` gives the code for a local number.
   */
  static normalize(raw, choose) {
    let text = raw.replace(/[^\d+]/g, "");
    if (text.startsWith("00")) text = `+${text.slice(2)}`;
    if (text.startsWith("+")) {
      const digits = GroupFileReader.withoutTrunkZero(text.slice(1).replace(/\D/g, ""));
      return /^[1-9]\d{7,14}$/.test(digits) ? { phone: `+${digits}`, added: null, sure: true } : null;
    }
    // the trunk 0 of a local number ("098765 43210") is not part of it
    const digits = text.replace(/\D/g, "").replace(/^0+/, "");
    if (digits.length < 7 || digits.length > 15) return null;
    // up to 10 digits: a local number, so it gets a country code; longer: it already has one
    if (digits.length <= 10) {
      const { code, sure } = choose(digits);
      const phone = `+${code}${digits}`;
      return /^\+[1-9]\d{7,14}$/.test(phone) ? { phone, added: code, sure } : null;
    }
    const full = GroupFileReader.withoutTrunkZero(digits);
    return /^[1-9]\d{7,14}$/.test(full) ? { phone: `+${full}`, added: null, sure: true } : null;
  }

  /** "+91 098765 43210": the local 0 written after the country code is not part of the number. */
  static withoutTrunkZero(digits) {
    const code = PhoneCountry.prefixOf(digits);
    if (!code || digits[code.length] !== "0") return digits;
    return code + digits.slice(code.length).replace(/^0+/, "");
  }

  /** Which codes the file's full numbers already carry: the hint for numbers without one. */
  codesSeen() {
    const seen = new Map();
    for (const layout of this.layouts) {
      for (const row of layout.rows.slice(layout.start)) {
        for (const part of GroupFileReader.cellText(row[layout.phone]).split(/[/,;|\n]+/)) {
          const text = part.replace(/[^\d+]/g, "");
          const digits = text.replace(/^\+|^00/, "").replace(/\D/g, "");
          const full = /^(\+|00)/.test(text) || digits.length > 10;
          const code = full ? PhoneCountry.prefixOf(digits) : null;
          if (code) seen.set(code, (seen.get(code) ?? 0) + 1);
        }
      }
    }
    return seen;
  }

  /**
   * Every number of the file, with names.
   * @param {string} choice "auto" (a code detected per number) or one country code for all
   * @param {string} home the hotel's country code, the first guess in "auto"
   */
  numbers(choice, home = "91") {
    const detector = new PhoneCountry(home, this.codesSeen());
    const found = new Map();
    const skipped = [];
    const unsure = [];
    const addedBy = new Map();
    let skippedCount = 0;
    let unsureCount = 0;
    let added = 0;
    let rows = 0;
    for (const layout of this.layouts) {
      layout.rows.slice(layout.start).forEach((row, index) => {
        const cell = GroupFileReader.cellText(row[layout.phone]);
        if (!cell) return;
        rows += 1;
        const name =
          layout.first >= 0
            ? [row[layout.first], row[layout.last]].map((v) => String(v ?? "").trim()).filter(Boolean).join(" ")
            : layout.name >= 0
              ? String(row[layout.name] ?? "").trim()
              : "";
        const rowCountry = layout.country >= 0 ? PhoneCountry.codeOf(row[layout.country]) : null;
        const choose =
          choice === "auto" ? (national) => detector.pick(national, rowCountry) : () => ({ code: choice, sure: true });
        // "98765 43210 / 91234 56789": each number on its own
        const parts = cell.split(/[/,;|\n]+/).map((p) => p.trim()).filter(Boolean);
        let any = false;
        for (const part of parts) {
          const result = GroupFileReader.normalize(part, choose);
          if (!result) continue;
          any = true;
          if (found.has(result.phone)) continue;
          if (result.added) {
            added += 1;
            addedBy.set(result.added, (addedBy.get(result.added) ?? 0) + 1);
          }
          if (!result.sure) {
            unsureCount += 1;
            if (unsure.length < SKIPPED_SHOWN) unsure.push({ sheet: layout.sheet, row: layout.start + index + 1, value: part, phone: result.phone });
          }
          found.set(result.phone, { phone: result.phone, name: name.slice(0, 80) });
        }
        if (!any) {
          skippedCount += 1;
          if (skipped.length < SKIPPED_SHOWN) skipped.push({ sheet: layout.sheet, row: layout.start + index + 1, value: cell });
        }
      });
    }
    return {
      contacts: [...found.values()],
      rows,
      codeAdded: added,
      // [code, how many] most first
      addedBy: [...addedBy.entries()].sort((a, b) => b[1] - a[1]),
      unsure,
      unsureCount,
      skipped,
      skippedCount,
      columns: this.layouts.map((l) => ({ sheet: l.sheet, header: l.phoneHeader })),
    };
  }
}
