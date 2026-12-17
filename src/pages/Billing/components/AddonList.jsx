import { Check } from "lucide-react";
import { rupees } from "../../../redux/api/billingApi";
import { appIcon } from "../billingText";

// Step 4: every app. The ones the chosen plan includes are ticked and can't be changed; the rest
// are added at their own monthly price per property.
export default function AddonList({ plan, apps, selected, onToggle, onSelectAll }) {
  const included = new Set(plan?.includedApps || []);
  const extras = apps.filter((a) => !included.has(a.code));
  const allOn = extras.length > 0 && extras.every((a) => selected.includes(a.code));
  // included first, as on the plans page
  const ordered = [...apps.filter((a) => included.has(a.code)), ...extras];

  return (
    <section aria-labelledby="apps-heading">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 id="apps-heading" className="text-base font-semibold text-app-text">
            4. Add apps
          </h2>
          <p className="mt-0.5 text-xs text-app-text-muted">
            {extras.length
              ? "Per property, per month, before GST. Billing-cycle discount applies."
              : `${plan.name} includes every app.`}
          </p>
        </div>
        {extras.length > 1 && (
          <button
            type="button"
            onClick={() => onSelectAll(!allOn)}
            className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-app-border! px-3 text-xs font-semibold text-app-text hover:border-orange-500! hover:text-orange-600"
          >
            <span
              className={`grid size-4 place-content-center rounded border ${allOn ? "border-orange-500! bg-orange-500 text-white" : "border-app-border!"}`}
              aria-hidden
            >
              {allOn && <Check className="size-3" />}
            </span>
            {allOn ? "Clear all" : "Select all"}
          </button>
        )}
      </div>
      <ul className="grid grid-cols-1 gap-2.5 @xl:grid-cols-2">
        {ordered.map((app) => {
          const isIncluded = included.has(app.code);
          const on = isIncluded || selected.includes(app.code);
          const AppIcon = appIcon(app.code);
          return (
            <li key={app.code} className="min-w-0">
              <button
                type="button"
                onClick={() => onToggle(app.code)}
                disabled={isIncluded}
                aria-pressed={on}
                className={`flex w-full items-start gap-3 rounded-xl border p-3.5 text-left transition ${
                  isIncluded
                    ? "cursor-default border-app-border! bg-app-surface-secondary"
                    : on
                      ? "border-orange-500! bg-app-surface ring-1 ring-orange-500/40"
                      : "border-app-border! bg-app-surface hover:border-app-text/30!"
                }`}
              >
                <span
                  className={`grid size-9 shrink-0 place-content-center rounded-lg ${
                    isIncluded
                      ? "bg-emerald-500/15 text-emerald-600"
                      : on
                        ? "bg-orange-500/15 text-orange-600"
                        : "bg-app-surface-secondary text-app-text-muted"
                  }`}
                >
                  <AppIcon className="size-4.5" aria-hidden />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="flex items-start justify-between gap-2">
                    <span className="min-w-0 text-sm font-semibold leading-snug text-app-text">{app.name}</span>
                    {isIncluded ? (
                      <span className="shrink-0 text-xs font-semibold text-emerald-600 dark:text-emerald-400">Included</span>
                    ) : (
                      <span className="shrink-0 text-sm font-semibold text-app-text">{rupees(app.price)}</span>
                    )}
                  </span>
                  {app.description && <span className="mt-0.5 block text-xs leading-snug text-app-text-muted">{app.description}</span>}
                </span>
                <span
                  className={`mt-0.5 grid size-5 shrink-0 place-content-center rounded-md border ${
                    isIncluded
                      ? "border-emerald-500! bg-emerald-500 text-white"
                      : on
                        ? "border-orange-500! bg-orange-500 text-white"
                        : "border-app-border!"
                  }`}
                  aria-hidden
                >
                  {on && <Check className="size-3.5" />}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
