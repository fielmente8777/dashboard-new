import { Check } from "lucide-react";
import { comparisonRows } from "../planComparison";

// "Compare plans": what each plan gives, one column per plan, the chosen one highlighted.
// Scrolls sideways on narrow pages instead of squeezing the columns.
export default function PlanComparison({ plans, apps, settings, selectedId }) {
  if (plans.length < 2) return null;
  const rows = comparisonRows(plans, apps, settings);

  return (
    <section aria-labelledby="compare-heading">
      <h2 id="compare-heading" className="text-base font-semibold text-app-text">
        Compare plans
      </h2>
      <p className="mt-0.5 mb-3 text-xs text-app-text-muted">Monthly prices per property, before GST and billing-cycle discounts.</p>
      <div className="overflow-x-auto rounded-xl border border-app-border! bg-app-surface">
        <table className="w-full min-w-[560px] border-collapse text-sm">
          <thead>
            <tr className="border-b border-app-border!">
              <th scope="col" className="w-[34%] px-3 py-2.5 text-left text-xs font-medium text-app-text-muted">
                <span className="sr-only">Feature</span>
              </th>
              {plans.map((p) => (
                <th
                  key={p.id}
                  scope="col"
                  className={`px-3 py-2.5 text-left font-semibold ${p.id === selectedId ? "bg-orange-500/10 text-orange-700 dark:text-orange-400" : "text-app-text"}`}
                >
                  {p.name}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.label} className="border-b border-app-border! last:border-b-0">
                <th scope="row" className="px-3 py-2 text-left align-top font-normal text-app-text-muted">
                  {row.label}
                </th>
                {row.cells.map((cell, i) => (
                  <td
                    key={plans[i].id}
                    className={`px-3 py-2 align-top ${row.bold ? "font-semibold" : ""} ${plans[i].id === selectedId ? "bg-orange-500/5" : ""} ${
                      row.tone[i] === "included" ? "text-emerald-700 dark:text-emerald-400" : "text-app-text"
                    }`}
                  >
                    {row.tone[i] === "included" ? (
                      <span className="inline-flex items-center gap-1">
                        <Check className="size-3.5" aria-hidden /> {cell}
                      </span>
                    ) : (
                      cell
                    )}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
