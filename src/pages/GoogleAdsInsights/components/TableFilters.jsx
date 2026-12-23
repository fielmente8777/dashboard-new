import { Search, X } from "lucide-react";
import Icon from "../../../components/ui/Icon";
import SelectMenu from "../../../components/ui/SelectMenu";

// One group of filter chips with counts: [{ value, label, count }]
export const ChipGroup = ({ label, options, value, onChange }) => (
  <div role="radiogroup" aria-label={label} className="flex flex-wrap items-center gap-1.5">
    <span className="mr-0.5 text-[11px] font-medium uppercase tracking-wide text-app-text-muted">{label}</span>
    {options.map((o) => {
      const active = o.value === value;
      return (
        <button
          key={o.value}
          type="button"
          role="radio"
          aria-checked={active}
          disabled={!active && o.count === 0}
          onClick={() => onChange(o.value)}
          className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium transition-colors disabled:opacity-40 ${
            active
              ? "border-primary! bg-primary text-white dark:border-blue-600! dark:bg-blue-600"
              : "border-app-border! text-app-text-muted hover:border-app-text-faint! hover:text-app-text"
          }`}
        >
          {o.dot && <span className={`size-1.5 rounded-full ${o.dot}`} />}
          {o.label}
          {o.count != null && (
            <span className={`tabular-nums ${active ? "text-white/80" : "text-app-text-faint"}`}>{o.count}</span>
          )}
        </button>
      );
    })}
  </div>
);

// The bar above a table: chip groups, an optional type menu, a search box,
// and "Clear" when anything is filtered.
const TableFilters = ({ groups, typeMenu, search, onSearch, searchLabel, onClear, filtered }) => (
  <div className="mb-4 space-y-3 rounded-lg bg-app-surface-secondary/60 p-3">
    <div className="flex flex-wrap items-center gap-2">
      <label className="relative min-w-48 flex-1 sm:max-w-xs">
        <span className="sr-only">{searchLabel}</span>
        <Icon icon={Search} size="sm" tone="faint" className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2" />
        <input
          type="search"
          value={search}
          onChange={(e) => onSearch(e.target.value)}
          placeholder={searchLabel}
          className="h-9 w-full rounded-lg border border-app-border! bg-app-surface pl-9 pr-3 text-sm text-app-text outline-none focus:border-blue-500!"
        />
      </label>
      {typeMenu && <SelectMenu {...typeMenu} className="w-48" />}
      {filtered && (
        <button
          type="button"
          onClick={onClear}
          className="ml-auto inline-flex items-center gap-1 text-xs font-medium text-blue-600 hover:underline dark:text-blue-400"
        >
          <Icon icon={X} size="xs" /> Clear filters
        </button>
      )}
    </div>
    <div className="flex flex-wrap gap-x-6 gap-y-2">
      {groups.map((g) => (
        <ChipGroup key={g.label} {...g} />
      ))}
    </div>
  </div>
);

export default TableFilters;
