import { CheckCircle2, Loader2, MapPin, Star, X } from "lucide-react";
import { useState } from "react";
import useDebounce from "../../hooks/useDebounce";
import { useLookupPropertyQuery } from "../../redux/api/locationsApi";
import Icon from "../ui/Icon";
import IconButton from "../ui/IconButton";

const SHOWN = 4;

// Finds the property on Google Maps while its name is typed, and offers to fill in its details:
// the same finder as the website's sign-up. If it finds nothing (or is unavailable) it shows
// nothing, and the form is filled in by hand.
//   name      what is typed as the property name
//   onPick(match)  { title, fullAddress, details: { hotelName, hotelPhone, city, ... } }
const PropertyFinder = ({ name, onPick }) => {
  const [picked, setPicked] = useState(null); // the name filled in from Google
  const [dismissed, setDismissed] = useState(false);
  const typed = name.trim();
  const query = useDebounce(typed, 700);

  const stillPicked = picked !== null && picked === name;
  const skip = stillPicked || dismissed || query.length < 3;
  const { currentData, isFetching } = useLookupPropertyQuery(query, { skip });

  if (stillPicked) {
    return (
      <p className="flex items-start gap-2 rounded-lg border border-emerald-500/30! bg-emerald-500/10 px-3 py-2 text-sm text-app-text">
        <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-emerald-600 dark:text-emerald-400" aria-hidden />
        Details filled in from Google. Check them below before you save.
      </p>
    );
  }
  if (skip) return null;

  const matches = (currentData ?? []).slice(0, SHOWN);
  if (!matches.length) {
    return isFetching ? (
      <p role="status" className="flex items-center gap-2 text-xs text-app-text-muted">
        <Icon icon={Loader2} size="sm" className="animate-spin" /> Looking for this property on Google…
      </p>
    ) : null;
  }

  const pick = (match) => {
    setPicked(match.details?.hotelName || match.title);
    onPick(match);
  };

  return (
    <div className="rounded-lg border border-blue-500/30! bg-blue-500/5 p-3">
      <div className="mb-2 flex items-center justify-between gap-2">
        <span className="flex items-center gap-2 text-sm font-medium text-app-text">
          Is it one of these?
          {isFetching && <Icon icon={Loader2} size="sm" className="animate-spin" />}
        </span>
        <IconButton icon={X} size="sm" label="Hide suggestions" onClick={() => setDismissed(true)} />
      </div>
      <ul className="space-y-1.5">
        {matches.map((match) => (
          <li key={match.placeId}>
            <button
              type="button"
              onClick={() => pick(match)}
              className="flex w-full items-center gap-3 rounded-lg border border-app-border! bg-app-surface p-2 text-left transition hover:border-blue-500! focus-visible:border-blue-500! focus-visible:outline-none"
            >
              {match.thumbnail ? (
                <img src={match.thumbnail} alt="" loading="lazy" referrerPolicy="no-referrer" className="size-10 shrink-0 rounded-md object-cover" />
              ) : (
                <span className="flex size-10 shrink-0 items-center justify-center rounded-md bg-app-surface-secondary text-app-text-muted">
                  <Icon icon={MapPin} size="sm" />
                </span>
              )}
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-medium text-app-text">{match.title}</span>
                <span className="block truncate text-xs text-app-text-muted">{match.fullAddress}</span>
              </span>
              {match.rating != null && (
                <span className="flex shrink-0 items-center gap-1 text-xs text-app-text-muted">
                  <Star className="size-3.5 text-amber-500" aria-hidden /> {match.rating}
                </span>
              )}
            </button>
          </li>
        ))}
      </ul>
      <p className="mt-2 text-xs text-app-text-muted">Pick it to fill in the phone, type and address.</p>
    </div>
  );
};

export default PropertyFinder;
