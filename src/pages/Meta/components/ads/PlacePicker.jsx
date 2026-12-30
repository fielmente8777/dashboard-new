import { MapPin, X } from "lucide-react";
import { useEffect, useState } from "react";
import { Field, Input } from "../../../../components/ui/Field";
import Icon from "../../../../components/ui/Icon";
import { getApiErrorMessage } from "../../../../redux/api/baseApi";
import { useLazySearchMetaAdPlacesQuery } from "../../../../redux/api/metaAdsApi";
import { LIMITS } from "./whatsAppAdForm";

const KIND = { city: "city", region: "state", country: "country" };
const idOf = (p) => `${p.type}:${p.key}`;

// Cities, states and countries, found by name at Meta.
const PlacePicker = ({ hid, value, onChange }) => {
  const [query, setQuery] = useState("");
  const [find, places] = useLazySearchMetaAdPlacesQuery();
  const q = query.trim();

  // as you type, after a short pause
  useEffect(() => {
    if (q.length < 2) return undefined;
    const t = setTimeout(() => find({ hid, q }, true), 350);
    return () => clearTimeout(t);
  }, [q, hid, find]);

  // the answer on screen belongs to an older search until the new one is asked
  const waiting = places.isFetching || places.originalArgs?.q !== q;
  const add = (p) => {
    onChange([...value, p]);
    setQuery("");
  };

  return (
    <Field label="Show the ad to people in" as="div">
      <Input
        value={query}
        disabled={value.length >= LIMITS.places}
        aria-label="Search a city, state or country"
        placeholder="Type a city, state or country"
        onChange={(e) => setQuery(e.target.value)}
      />
      {q.length >= 2 && (
        <ul className="mt-2 max-h-48 overflow-y-auto rounded-lg border border-app-border!">
          {waiting ? (
            <li className="px-3 py-2 text-sm text-app-text-muted">Searching…</li>
          ) : places.isError ? (
            <li className="px-3 py-2 text-sm text-red-500">{getApiErrorMessage(places.error, "Could not search places.")}</li>
          ) : !places.data?.length ? (
            <li className="px-3 py-2 text-sm text-app-text-muted">No places found</li>
          ) : (
            places.data.map((p) => (
              <li key={idOf(p)}>
                <button
                  type="button"
                  disabled={value.some((x) => idOf(x) === idOf(p))}
                  onClick={() => add(p)}
                  className="flex w-full items-center gap-2 px-3 py-2 text-left text-sm hover:bg-app-surface-secondary disabled:opacity-50"
                >
                  <Icon icon={MapPin} size="sm" tone="muted" />
                  <span className="min-w-0 flex-1 truncate">{p.name}</span>
                  <span className="text-xs text-app-text-faint">{KIND[p.type]}</span>
                </button>
              </li>
            ))
          )}
        </ul>
      )}
      {value.length > 0 && (
        <div className="mt-2 flex flex-wrap gap-2">
          {value.map((p) => (
            <span
              key={idOf(p)}
              className="inline-flex items-center gap-1 rounded-full bg-blue-500/10 px-2.5 py-1 text-xs font-medium text-blue-700 dark:text-blue-300"
            >
              {p.name}
              <button type="button" aria-label={`Remove ${p.name}`} onClick={() => onChange(value.filter((x) => idOf(x) !== idOf(p)))}>
                <Icon icon={X} size="xs" />
              </button>
            </span>
          ))}
        </div>
      )}
    </Field>
  );
};

export default PlacePicker;
