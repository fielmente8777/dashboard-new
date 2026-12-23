import { useCallback, useState } from "react";
import { REPORT_LANGUAGES } from "../../redux/api/reportsApi";

const KEY = "eazotel_report_prefs";
const DEFAULTS = { language: "en", ai: true };

export const LANGUAGE_OPTIONS = REPORT_LANGUAGES.map((l) => ({
  value: l.code,
  label: l.native === l.name ? l.name : `${l.name} · ${l.native}`,
}));

const read = () => {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) || "null");
    return {
      language: REPORT_LANGUAGES.some((l) => l.code === saved?.language) ? saved.language : DEFAULTS.language,
      ai: typeof saved?.ai === "boolean" ? saved.ai : DEFAULTS.ai,
    };
  } catch {
    return DEFAULTS;
  }
};

// The language and "AI summary" last picked for a report, kept in this browser so the
// Reports page and every service page's "Download report" start from the same choice.
export const useReportPrefs = () => {
  const [prefs, setPrefs] = useState(read);
  const update = useCallback((patch) => {
    setPrefs((now) => {
      const next = { ...now, ...patch };
      try {
        localStorage.setItem(KEY, JSON.stringify(next));
      } catch {
        // private mode: the choice lasts for this page only
      }
      return next;
    });
  }, []);
  return [prefs, update];
};
