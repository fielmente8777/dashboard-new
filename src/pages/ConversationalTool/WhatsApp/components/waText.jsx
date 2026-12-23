import { Fragment } from "react";

// WhatsApp's own text styles: *bold*, _italic_, ~strike~, ```mono```.
// A marker only counts when it hugs a word on both sides, as in WhatsApp
// ("2 * 3 * 4" stays as typed). Returns React nodes; never HTML.
const RULES = [
  { re: /```([\s\S]+?)```/, wrap: (t, k) => <code key={k} className="rounded bg-black/5 px-1 font-mono text-[0.92em] dark:bg-white/10">{t}</code> },
  { re: /\*(\S(?:[^*\n]*\S)?)\*/, wrap: (t, k, f) => <strong key={k} className="font-semibold">{f(t)}</strong> },
  { re: /_(\S(?:[^_\n]*\S)?)_/, wrap: (t, k, f) => <em key={k}>{f(t)}</em> },
  { re: /~(\S(?:[^~\n]*\S)?)~/, wrap: (t, k, f) => <s key={k}>{f(t)}</s> },
];

// the earliest styled piece in `text`, with the rule that matched
const firstMatch = (text) => {
  let best = null;
  for (const rule of RULES) {
    const m = rule.re.exec(text);
    if (!m) continue;
    // a marker inside a word (snake_case_name) is not a style
    const before = text[m.index - 1];
    const after = text[m.index + m[0].length];
    if ((before && /\w/.test(before)) || (after && /\w/.test(after))) continue;
    if (!best || m.index < best.m.index) best = { rule, m };
  }
  return best;
};

export const formatWhatsAppText = (text = "", keyPrefix = "w") => {
  const out = [];
  let rest = String(text);
  let n = 0;
  const inner = (t) => formatWhatsAppText(t, `${keyPrefix}-${n}`);
  while (rest) {
    const found = firstMatch(rest);
    if (!found) {
      out.push(rest);
      break;
    }
    const { rule, m } = found;
    if (m.index) out.push(rest.slice(0, m.index));
    out.push(rule.wrap(m[1], `${keyPrefix}-${n++}`, inner));
    rest = rest.slice(m.index + m[0].length);
  }
  return out.map((part, i) => (typeof part === "string" ? <Fragment key={`${keyPrefix}-t${i}`}>{part}</Fragment> : part));
};
