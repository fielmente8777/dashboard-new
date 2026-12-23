import { BadgeCheck } from "lucide-react";
import Card from "../../../components/ui/Card";
import ProgressList from "../../../components/ui/ProgressList";
import { CHART_COLORS } from "../../../components/Charts/chartTheme";
import { EmptyState, Skeleton } from "../../../components/ui/States";
import { formatCurrency, formatNumber, formatPercent, humanize } from "../googleAdsUtils";

// Google counts parts of conversions (372.98); whole numbers read better
const round = (n = 0) => (Math.abs(n - Math.round(n)) < 0.05 || n >= 100 ? formatNumber(n) : n.toFixed(1));

// What the ads brought in: conversions, what kind (calls, forms, bookings …
// as set up in Google Ads), and which campaign / ad group / ad brought most.
const ConversionsCard = ({ totals, derived, actions, items, itemNoun, onOpenReport }) => {
  const rows = actions.data?.rows || [];
  const best = [...(items || [])].filter((r) => r.conversions > 0).sort((a, b) => b.conversions - a.conversions).slice(0, 3);
  const total = rows.reduce((sum, r) => sum + (r.conversions || r.allConversions || 0), 0);

  return (
    <Card
      title="Conversions"
      description="Enquiries, calls and bookings Google Ads counted from your ads"
      actions={
        onOpenReport && (
          <button type="button" onClick={onOpenReport} className="text-xs font-medium text-blue-600 hover:underline dark:text-blue-400">
            All conversion actions
          </button>
        )
      }
    >
      <dl className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        {[
          ["Conversions", round(totals.conversions)],
          ["Cost / conv.", totals.conversions ? formatCurrency(derived.costPerConversion) : "—"],
          ["Conv. rate", formatPercent(derived.conversionRate)],
          ["Conv. value", totals.conversionsValue ? formatCurrency(totals.conversionsValue) : "—"],
        ].map(([label, value]) => (
          <div key={label}>
            <dt className="text-xs text-app-text-muted">{label}</dt>
            <dd className="mt-0.5 text-lg font-semibold tabular-nums text-app-text">{value}</dd>
          </div>
        ))}
      </dl>

      <div className="mt-5 grid grid-cols-1 gap-5 border-t border-app-border! pt-4 lg:grid-cols-2">
        <div>
          <p className="mb-2 text-xs font-medium text-app-text-muted">By conversion action</p>
          {actions.isLoading ? (
            <Skeleton className="h-24" />
          ) : rows.length ? (
            <ProgressList
              showShare
              total={total}
              items={rows.slice(0, 5).map((r, i) => ({
                label: `${r.label} · ${humanize(r.info?.category)}`,
                value: +(r.conversions || r.allConversions || 0).toFixed(1),
                color: CHART_COLORS[i % CHART_COLORS.length],
              }))}
            />
          ) : (
            <p className="text-xs text-app-text-muted">
              {actions.synced === false
                ? "Comes with the next sync."
                : totals.conversions
                  ? "No breakdown by action for these dates."
                  : "No conversions in these dates. Check that conversion tracking is set up in Google Ads (Goals → Conversions)."}
            </p>
          )}
        </div>
        <div>
          <p className="mb-2 text-xs font-medium text-app-text-muted">Most conversions by {itemNoun}</p>
          {best.length ? (
            <ul className="space-y-2">
              {best.map((r) => (
                <li key={r.id} className="flex items-center justify-between gap-3 text-sm">
                  <span className="min-w-0 truncate text-app-text" title={r.name}>{r.name}</span>
                  <span className="shrink-0 tabular-nums text-app-text-muted">
                    <b className="text-app-text">{round(r.conversions)}</b> · {formatCurrency(r.costPerConversion)} each
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState icon={BadgeCheck} title="No conversions yet" />
          )}
        </div>
      </div>
    </Card>
  );
};

export default ConversionsCard;
