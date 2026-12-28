import { BadgeCheck, Info, MapPin, Megaphone, Search } from "lucide-react";
import { useMemo } from "react";
import Card from "../../components/ui/Card";
import Icon from "../../components/ui/Icon";
import { Skeleton } from "../../components/ui/States";
import {
  useGetAdsBreakdownQuery,
  useGetAdsCampaignsQuery,
  useGetAdsInsightsQuery,
} from "../../redux/api/googleAdsApi";
import { formatCurrency, humanize } from "../GoogleAdsInsights/googleAdsUtils";

const TOP = 5;

// Google counts parts of conversions (31.63); whole numbers read better
const count = (n = 0) => (Math.abs(n - Math.round(n)) < 0.05 || n >= 100 ? Math.round(n).toLocaleString() : n.toFixed(1));

// "Bilbao,Bilbao,Basque Country,Spain" -> "Bilbao, Spain"
const placeName = (label, key) => {
  const parts = String(label || key || "").split(",").map((p) => p.trim()).filter(Boolean);
  if (parts.length < 2) return parts[0] || "Unknown place";
  return `${parts[0]}, ${parts.at(-1)}`;
};

// most conversions first; `secondary`: Google counts it under "All conversions" only (e.g.
// clicks to call set as secondary), so it is not part of the Conversions number above
const top = (rows, nameOf) =>
  rows
    .map((r) => {
      const primary = r.conversions || 0;
      const all = r.allConversions || 0;
      return {
        key: String(r.key ?? r.id),
        name: nameOf(r),
        info: r.info?.category ? humanize(r.info.category) : null,
        conversions: primary || all,
        secondary: !primary && all > 0,
        value: r.conversionsValue || 0,
      };
    })
    .filter((r) => r.conversions > 0)
    .sort((a, b) => Number(a.secondary) - Number(b.secondary) || b.conversions - a.conversions)
    .slice(0, TOP);

const List = ({ title, icon, rows, loading, empty = "No conversions in these dates" }) => (
  <div className="min-w-0 rounded-lg border border-app-border! p-3">
    <p className="mb-2 flex items-center gap-2 text-sm font-semibold text-app-text">
      <Icon icon={icon} size="sm" tone="muted" />
      {title}
    </p>
    {loading ? (
      <Skeleton className="h-32" />
    ) : rows.length ? (
      <ol className="space-y-2">
        {rows.map((r) => (
          <li key={r.key} className="flex items-start justify-between gap-3 text-sm">
            <span className="min-w-0">
              <span className="block truncate text-app-text" title={r.name}>
                {r.name}
              </span>
              {(r.info || r.secondary) && (
                <span className="block truncate text-xs text-app-text-muted">
                  {[r.info, r.secondary && "Secondary (in All conversions)"].filter(Boolean).join(" · ")}
                </span>
              )}
            </span>
            <span className="shrink-0 text-right tabular-nums">
              <span className="block font-semibold text-app-text">{count(r.conversions)}</span>
              {r.value > 0 && <span className="block text-xs text-app-text-muted">{formatCurrency(r.value)}</span>}
            </span>
          </li>
        ))}
      </ol>
    ) : (
      <p className="py-6 text-center text-xs text-app-text-muted">{empty}</p>
    )}
  </div>
);

// Where the Google Ads conversions of the home page's dates came from: what kind (booking,
// gift voucher, contact click … as set up in Google Ads), which campaign, which city and which
// Google search. Google gives counts only, never who the person was.
const AdsConversionSources = ({ entityId, range }) => {
  const args = (view) => ({ view, level: "account", entityId, range });
  const skip = { skip: !entityId };
  const actions = useGetAdsInsightsQuery(args("conversionAction"), skip);
  const places = useGetAdsInsightsQuery(args("location"), skip);
  const searches = useGetAdsInsightsQuery(args("searchTerm"), skip);
  const campaigns = useGetAdsCampaignsQuery(entityId, skip);
  const byCampaign = useGetAdsBreakdownQuery({ level: "campaign", parentId: entityId, range }, skip);

  const lists = useMemo(() => {
    const names = new Map((campaigns.data || []).map((c) => [String(c.campaignId), c.name || c.campaignId]));
    return {
      actions: top(actions.data?.rows || [], (r) => r.label || r.key),
      campaigns: top(byCampaign.data?.rows || [], (r) => names.get(String(r.id)) || `Campaign ${r.id}`),
      places: top(places.data?.rows || [], (r) => placeName(r.label, r.key)),
      searches: top(searches.data?.rows || [], (r) => r.label || r.key),
    };
  }, [actions.data, byCampaign.data, campaigns.data, places.data, searches.data]);

  const notSynced = actions.data?.synced === false;

  return (
    <Card
      title="Where the conversions came from"
      description="Top 5 of each, for these dates. Google Ads gives the numbers only, not who the guests were."
    >
      {notSynced ? (
        <p className="py-6 text-center text-sm text-app-text-muted">
          These reports come with the next Google Ads sync.
        </p>
      ) : (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-4">
          <List title="Conversion type" icon={BadgeCheck} rows={lists.actions} loading={actions.isLoading} />
          <List
            title="Campaign"
            icon={Megaphone}
            rows={lists.campaigns}
            loading={byCampaign.isLoading || campaigns.isLoading}
          />
          <List title="City" icon={MapPin} rows={lists.places} loading={places.isLoading} />
          <List title="Google search" icon={Search} rows={lists.searches} loading={searches.isLoading} />
        </div>
      )}
      {lists.actions.some((r) => r.secondary) && (
        <p className="mt-3 flex items-center gap-1.5 text-xs text-app-text-muted">
          <Icon icon={Info} size="xs" tone="faint" />
          Secondary conversions are counted by Google Ads but not in the Conversions number.
        </p>
      )}
    </Card>
  );
};

export default AdsConversionSources;
