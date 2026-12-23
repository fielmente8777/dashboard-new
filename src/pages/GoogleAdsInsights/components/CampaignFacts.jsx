import Badge from "../../../components/ui/Badge";
import {
  BIDDING,
  CAMPAIGN_TYPES,
  PRIMARY_STATUS,
  formatCurrency,
  formatDate,
  humanize,
  labelOf,
} from "../googleAdsUtils";

const Fact = ({ label, children }) => (
  <div className="min-w-0">
    <dt className="text-xs text-app-text-muted">{label}</dt>
    <dd className="mt-0.5 truncate text-sm font-semibold text-app-text">{children}</dd>
  </div>
);

// optimization score as Google shows it: a percent with a coloured ring
const Score = ({ value }) => {
  if (value == null) return "—";
  const pct = Math.round(value * 100);
  const color = pct >= 80 ? "text-emerald-600 dark:text-emerald-400" : pct >= 60 ? "text-amber-600 dark:text-amber-400" : "text-red-600 dark:text-red-400";
  return <span className={color}>{pct}%</span>;
};

// The settings of the selected campaign (or ad group) as Google Ads lists them.
const CampaignFacts = ({ campaign, adGroup }) => {
  if (!campaign) return null;
  const status = PRIMARY_STATUS[campaign.primaryStatus];
  const reasons = (campaign.primaryStatusReasons || []).slice(0, 3).map(humanize);
  return (
    <dl className="grid grid-cols-2 gap-x-6 gap-y-3 rounded-xl border border-app-border! bg-app-surface px-4 py-3 sm:grid-cols-3 lg:grid-cols-6">
      <Fact label="Status">
        {status ? <Badge tone={status.tone}>{status.label}</Badge> : campaign.paused ? <Badge tone="amber">Paused</Badge> : <Badge tone="green">Enabled</Badge>}
      </Fact>
      <Fact label="Campaign type">{labelOf(CAMPAIGN_TYPES, campaign.channelType)}</Fact>
      <Fact label="Bid strategy">{labelOf(BIDDING, campaign.biddingStrategy)}</Fact>
      <Fact label="Budget / day">{campaign.budget ? formatCurrency(campaign.budget) : "—"}</Fact>
      <Fact label="Optimization score"><Score value={campaign.optimizationScore} /></Fact>
      <Fact label="Dates">
        {campaign.startDate ? `${formatDate(campaign.startDate)} – ${campaign.endDate ? formatDate(campaign.endDate) : "no end"}` : "—"}
      </Fact>
      {adGroup && (
        <>
          <Fact label="Ad group type">{humanize(adGroup.type)}</Fact>
          <Fact label="Default max. CPC">{adGroup.cpcBid ? formatCurrency(adGroup.cpcBid) : "—"}</Fact>
        </>
      )}
      {reasons.length > 0 && (
        <div className="col-span-full text-xs text-app-text-muted">Why: {reasons.join(" · ")}</div>
      )}
    </dl>
  );
};

export default CampaignFacts;
