import { Languages, Sparkles } from "lucide-react";
import { LANGUAGE_OPTIONS } from "./reportPrefs";
import SelectMenu from "../ui/SelectMenu";
import { SwitchTrack } from "../ui/Switch";

// The language picker on its own (downloads and emails of a saved report)
export const LanguageSelect = ({ value, onChange, className = "w-full sm:w-64", disabled }) => (
  <SelectMenu
    options={LANGUAGE_OPTIONS}
    value={value || "en"}
    onChange={onChange}
    icon={Languages}
    label="Report language"
    searchable={false}
    disabled={disabled}
    className={className}
  />
);

// A whole row that is the AI switch
export const AiSwitchRow = ({ checked, onChange, compact = false, disabled }) => (
  <button
    type="button"
    role="switch"
    aria-checked={checked}
    disabled={disabled}
    onClick={() => onChange(!checked)}
    className={`flex w-full items-center gap-3 rounded-xl border border-app-border! text-left transition hover:bg-app-surface-secondary disabled:opacity-60 ${
      compact ? "px-3 py-2" : "px-3.5 py-3"
    } ${checked ? "bg-violet-500/5" : "bg-app-surface"}`}
  >
    <span className={`flex shrink-0 items-center justify-center rounded-lg bg-violet-500/10 text-violet-600 dark:text-violet-400 ${compact ? "size-7" : "size-9"}`}>
      <Sparkles className={compact ? "size-3.5" : "size-4"} aria-hidden />
    </span>
    <span className="min-w-0 flex-1">
      <span className="block text-sm font-medium text-app-text">Write the summary with AI</span>
      {!compact && (
        <span className="mt-0.5 block text-xs text-app-text-muted">
          The headline, what went well, what to watch and next month's plan, written from the numbers. Uses AI credits.
        </span>
      )}
    </span>
    <SwitchTrack checked={checked} />
  </button>
);

// Language + AI, side by side on a wide screen, one under the other on a phone.
//   value { language, ai } · onChange(patch)
const ReportOptions = ({ value, onChange, compact = false, disabled }) => (
  <div className={`grid gap-2 ${compact ? "" : "sm:grid-cols-[minmax(0,16rem)_minmax(0,1fr)] sm:items-center"}`}>
    <LanguageSelect value={value.language} onChange={(language) => onChange({ language })} className="w-full" disabled={disabled} />
    <AiSwitchRow checked={value.ai} onChange={(ai) => onChange({ ai })} compact={compact} disabled={disabled} />
  </div>
);

export default ReportOptions;
