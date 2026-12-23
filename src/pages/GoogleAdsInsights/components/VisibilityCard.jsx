import { Eye } from "lucide-react";
import Card from "../../../components/ui/Card";
import { EmptyState, Skeleton } from "../../../components/ui/States";
import { formatCurrency, formatNumber, formatShare } from "../googleAdsUtils";

// one share as a bar: what the ads got, and what was lost to budget and to rank
const ShareBar = ({ share }) => {
  const got = Math.round(share.search * 100);
  const budget = Math.round(share.lostToBudget * 100);
  const rank = Math.max(0, 100 - got - budget);
  return (
    <div>
      <div className="flex h-3 overflow-hidden rounded-full bg-app-surface-secondary" role="img"
        aria-label={`Shown ${got}%, lost to budget ${budget}%, lost to rank ${rank}%`}>
        <div className="anim-grow-x bg-blue-500" style={{ width: `${got}%` }} />
        <div className="bg-amber-400" style={{ width: `${budget}%` }} />
        <div className="bg-red-400/70" style={{ width: `${rank}%` }} />
      </div>
      <ul className="mt-3 grid grid-cols-3 gap-2 text-xs">
        {[
          ["bg-blue-500", "Shown", share.search],
          ["bg-amber-400", "Lost: budget", share.lostToBudget],
          ["bg-red-400/70", "Lost: rank", share.lostToRank],
        ].map(([color, label, value]) => (
          <li key={label}>
            <span className="flex items-center gap-1.5 text-app-text-muted">
              <span className={`size-2 rounded-full ${color}`} /> {label}
            </span>
            <span className="mt-0.5 block text-base font-semibold tabular-nums text-app-text">{formatShare(value)}</span>
          </li>
        ))}
      </ul>
    </div>
  );
};

const Fact = ({ label, value, hint }) => (
  <div title={hint}>
    <dt className="text-xs text-app-text-muted">{label}</dt>
    <dd className="mt-0.5 text-base font-semibold tabular-nums text-app-text">{value}</dd>
  </div>
);

// How often the ads could show and where: Search impression share (and why
// some was lost), top of page rates, and the conversions Google counts
// outside the main column.
const VisibilityCard = ({ query, wholeCampaign }) => {
  if (query.isLoading) return <Skeleton className="h-64" />;
  const o = query.data || {};
  const share = o.impressionShare;
  const noData = query.isError || !query.synced;

  return (
    <Card
      title="Visibility on Google"
      description={wholeCampaign ? "For the whole campaign" : "Search impression share and top of page"}
    >
      {noData ? (
        <EmptyState
          icon={Eye}
          title={query.isError ? "Couldn't load these numbers" : "Not fetched yet"}
          description="Impression share, top of page and all conversions come with the next sync."
        />
      ) : (
        <div className="space-y-5">
          {share ? (
            <div>
              <p className="mb-2 text-xs font-medium text-app-text-muted">Search impression share</p>
              <ShareBar share={share} />
            </div>
          ) : (
            <p className="rounded-lg bg-app-surface-secondary px-3 py-2 text-xs text-app-text-muted">
              No Search impression share in these dates (it is given for Search campaigns with enough impressions).
            </p>
          )}
          <dl className="grid grid-cols-2 gap-4 border-t border-app-border! pt-4 sm:grid-cols-3">
            <Fact label="Top IS" value={formatShare(share?.top)} hint="Share of the eligible impressions shown above the organic results" />
            <Fact label="Abs. top IS" value={formatShare(share?.absoluteTop)} hint="Share of the eligible impressions shown first, above the organic results" />
            <Fact label="Impr. (top) %" value={formatShare(o.topImpressionRate)} hint="Of your impressions, shown above the organic results" />
            <Fact label="Impr. (abs. top) %" value={formatShare(o.absoluteTopImpressionRate)} hint="Of your impressions, shown first" />
            <Fact label="All conv." value={formatNumber(o.allConversions)} hint="Every conversion action, also the ones not in your goals" />
            <Fact label="All conv. value" value={o.allConversionsValue ? formatCurrency(o.allConversionsValue) : "—"} />
            <Fact label="View-through conv." value={formatNumber(o.viewThroughConversions)} hint="People who saw (not clicked) a Display or Video ad, then converted" />
            <Fact label="Interactions" value={formatNumber(o.interactions)} hint="Clicks, calls, video views and other interactions" />
          </dl>
        </div>
      )}
    </Card>
  );
};

export default VisibilityCard;
