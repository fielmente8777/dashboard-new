import { createContext, useContext, useMemo } from "react";

// The hotel's approved templates, for sent template messages: a sent message only
// keeps its filled-in text, so its footer, buttons and cards are found here.

export const TemplateLookupContext = createContext(null);

/** hotel templates (Meta's shape) → lookup by "name|language", then by name alone */
export const useTemplateLookup = (templates) =>
  useMemo(() => {
    const map = new Map();
    for (const t of templates || []) {
      if (!t?.name) continue;
      map.set(`${t.name}|${t.language}`, t);
      if (!map.has(t.name)) map.set(t.name, t);
    }
    return map;
  }, [templates]);

export const part = (components, type) => (components || []).find((c) => String(c?.type).toUpperCase() === type);

/** the approved template a sent message used, or null */
export const useSentTemplate = (message) => {
  const lookup = useContext(TemplateLookupContext);
  const sent = message?.template?.template;
  if (!lookup || !sent?.name) return null;
  const language = sent.language?.code || sent.language;
  return lookup.get(`${sent.name}|${language}`) || lookup.get(sent.name) || null;
};

