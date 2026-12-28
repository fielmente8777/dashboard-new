import Card from "../../../components/ui/Card";
import { count, money } from "../shopFormat";
import { channelLabel, percent } from "../shopMath";

// Where the orders came from, most sales first; orders without a recorded source are grey.
const SourcesCard = ({ channels, totals, currency }) => {
  const top = Math.max(1, ...channels.map((c) => c.sales));
  const unknown = channels.find((c) => c.channel === "unknown");
  return (
    <Card title="Where orders came from" description="As the shop saved it with each order">
      {channels.length === 0 ? (
        <p className="py-6 text-center text-sm text-app-text-muted">No sales in these dates.</p>
      ) : (
        <ul className="space-y-3">
          {channels.map((c) => (
            <li key={c.channel}>
              <div className="flex items-baseline justify-between gap-3 text-sm">
                <span className="min-w-0 truncate text-app-text">{channelLabel(c.channel)}</span>
                <span className="shrink-0 tabular-nums text-app-text-muted">
                  <span className="font-medium text-app-text">{money(c.sales, currency)}</span> · {count(c.orders)} order
                  {c.orders === 1 ? "" : "s"}
                </span>
              </div>
              <div className="mt-1 h-2 overflow-hidden rounded-full bg-app-surface-secondary">
                <div
                  className="h-full rounded-full"
                  style={{
                    width: `${Math.max(1, (Math.max(0, c.sales) / top) * 100)}%`,
                    background: c.channel === "unknown" ? "var(--chart-other)" : "var(--chart-1)",
                  }}
                />
              </div>
            </li>
          ))}
        </ul>
      )}
      {unknown && (
        <p className="mt-4 text-xs text-app-text-muted">
          {percent(unknown.orders / totals.orders)} of orders have no source: the shop only saves it when the visitor accepts
          marketing cookies. Ads may have brought some of them, so the real return can be higher than shown.
        </p>
      )}
    </Card>
  );
};

export default SourcesCard;
