import { Search, X } from "lucide-react";
import { useMemo } from "react";
import Button from "../../../components/ui/Button";
import { Input } from "../../../components/ui/Field";
import Icon from "../../../components/ui/Icon";
import SelectMenu from "../../../components/ui/SelectMenu";
import { EMPTY_FILTERS, RATING_OPTIONS, SORT_OPTIONS, activeFilterCount, filterOptions } from "./metaAdFilters";

// The filter row above an ad list. A filter with a single choice in the data is left out.
//   rows       every ad of the list (the options come from them)
//   show       which filters this list has: ["campaign", "result", "format", "status", "rating", "sort"]
//   shown      how many ads the filters leave, for "5 of 12 ads"
const AdFilters = ({ rows, value, onChange, show, shown, noun = "ads" }) => {
  const options = useMemo(() => filterOptions(rows), [rows]);
  const set = (key) => (v) => onChange({ ...value, [key]: v });
  const offered = (key) => show.includes(key) && (options[key]?.length ?? 0) > 2;
  const active = activeFilterCount(value);

  return (
    <div className="mb-3 space-y-2">
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative w-full sm:w-56">
          <Icon icon={Search} size="sm" tone="muted" className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2" />
          <Input
            type="search"
            value={value.search}
            onChange={(e) => onChange({ ...value, search: e.target.value })}
            placeholder={`Search ${noun}…`}
            aria-label={`Search ${noun}`}
            className="pl-9!"
          />
        </div>
        {offered("campaign") && (
          <div className="w-full sm:w-56">
            <SelectMenu label="Campaign" options={options.campaign} value={value.campaign} onChange={set("campaign")} />
          </div>
        )}
        {offered("result") && (
          <div className="w-full sm:w-44">
            <SelectMenu label="Result" options={options.result} value={value.result} onChange={set("result")} />
          </div>
        )}
        {offered("format") && (
          <div className="w-full sm:w-40">
            <SelectMenu label="Format" options={options.format} value={value.format} onChange={set("format")} />
          </div>
        )}
        {offered("status") && (
          <div className="w-full sm:w-36">
            <SelectMenu label="Status" options={options.status} value={value.status} onChange={set("status")} />
          </div>
        )}
        {show.includes("rating") && (
          <div className="w-full sm:w-60">
            <SelectMenu label="Meta rating" options={RATING_OPTIONS} value={value.rating} onChange={set("rating")} />
          </div>
        )}
        {show.includes("sort") && (
          <div className="w-full sm:w-48">
            <SelectMenu label="Sort" options={SORT_OPTIONS} value={value.sort} onChange={set("sort")} />
          </div>
        )}
        {active > 0 && (
          <Button variant="ghost" size="sm" icon={X} onClick={() => onChange({ ...EMPTY_FILTERS, sort: value.sort })}>
            Clear filters
          </Button>
        )}
      </div>
      {active > 0 && (
        <p className="text-xs text-app-text-muted" aria-live="polite">
          {shown} of {rows.length} {noun}
        </p>
      )}
    </div>
  );
};

export default AdFilters;
