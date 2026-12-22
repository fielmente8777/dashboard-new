import * as XLSX from "xlsx";

/** Country codes offered for numbers written without one (India first, the default). */
export const COUNTRY_CODES = [
  { value: "91", label: "India (+91)" },
  { value: "971", label: "UAE (+971)" },
  { value: "1", label: "USA / Canada (+1)" },
  { value: "44", label: "United Kingdom (+44)" },
  { value: "977", label: "Nepal (+977)" },
  { value: "880", label: "Bangladesh (+880)" },
  { value: "94", label: "Sri Lanka (+94)" },
  { value: "966", label: "Saudi Arabia (+966)" },
  { value: "974", label: "Qatar (+974)" },
  { value: "968", label: "Oman (+968)" },
  { value: "965", label: "Kuwait (+965)" },
  { value: "973", label: "Bahrain (+973)" },
  { value: "65", label: "Singapore (+65)" },
  { value: "60", label: "Malaysia (+60)" },
  { value: "66", label: "Thailand (+66)" },
  { value: "61", label: "Australia (+61)" },
  { value: "49", label: "Germany (+49)" },
  { value: "33", label: "France (+33)" },
];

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
 * - a number written without a country code gets the chosen one (India +91 by default), so
 *   "98765 43210", "098765-43210" and "+91 98765 43210" are the same person;
 * - a cell with two numbers ("98765 43210 / 91234 56789") gives both;
 * - the same number twice is kept once.
 * The file is read once (`load`); `numbers(countryCode)` can then run again for another code.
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
    return { sheet: name, rows, start: 0, phone, phoneHeader: null, name: nameCol, first: -1, last: -1 };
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
   * One written number -> "+<code><number>", or null when it cannot be a phone.
   * `added` says the country code was filled in.
   */
  static normalize(raw, countryCode) {
    let text = raw.replace(/[^\d+]/g, "");
    if (text.startsWith("00")) text = `+${text.slice(2)}`;
    if (text.startsWith("+")) {
      const digits = text.slice(1).replace(/\D/g, "");
      return /^[1-9]\d{7,14}$/.test(digits) ? { phone: `+${digits}`, added: false } : null;
    }
    // the trunk 0 of a local number ("098765 43210") is not part of it
    const digits = text.replace(/\D/g, "").replace(/^0+/, "");
    if (digits.length < 7 || digits.length > 15) return null;
    // up to 10 digits: a local number, so it gets the country code; longer: it already has one
    if (digits.length <= 10) {
      const phone = `+${countryCode}${digits}`;
      return /^\+[1-9]\d{7,14}$/.test(phone) ? { phone, added: true } : null;
    }
    return { phone: `+${digits}`, added: false };
  }

  /** Every number of the file, with names, for the chosen country code. */
  numbers(countryCode) {
    const found = new Map();
    const skipped = [];
    let skippedCount = 0;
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
        // "98765 43210 / 91234 56789": each number on its own
        const parts = cell.split(/[/,;|\n]+/).map((p) => p.trim()).filter(Boolean);
        let any = false;
        for (const part of parts) {
          const result = GroupFileReader.normalize(part, countryCode);
          if (!result) continue;
          any = true;
          if (found.has(result.phone)) continue;
          if (result.added) added += 1;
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
      skipped,
      skippedCount,
      columns: this.layouts.map((l) => ({ sheet: l.sheet, header: l.phoneHeader })),
    };
  }
}
