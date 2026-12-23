import { BadgeCheck, Download } from "lucide-react";
import Badge from "../../../components/ui/Badge";
import Button from "../../../components/ui/Button";
import { EmptyState, ErrorState, Skeleton } from "../../../components/ui/States";
import { downloadCsv } from "../../../utils/csv";
import { useAdsInsights } from "../hooks/useAdsInsights";
import {
  MATCH_TYPES,
  NETWORKS,
  SEARCH_TERM_STATUS,
  humanize,
  labelOf,
} from "../googleAdsUtils";
import InsightTable, { NotSynced } from "./InsightTable";

const decimals = (n) => (n ? +Number(n).toFixed(2) : "—");

const name = (header, render) => ({
  key: "label",
  header,
  sortValue: (row) => (render ? String(render(row)) : row.label || row.key),
  render: (row) => (
    <span className="block max-w-80 truncate font-medium" title={row.label || row.key}>
      {render ? render(row) : row.label || row.key}
    </span>
  ),
});

// shown above a report Google gives per campaign only, when an ad group is selected
export const WholeCampaignNote = ({ show }) =>
  show ? (
    <p className="text-xs text-app-text-muted">
      Google gives this report for the whole campaign, so it shows every ad group of the campaign.
    </p>
  ) : null;

const QualityScore = ({ value }) => {
  if (value == null) return <span className="text-app-text-faint">—</span>;
  const tone = value >= 7 ? "green" : value >= 5 ? "amber" : "red";
  return <Badge tone={tone}>{value}/10</Badge>;
};

export const KeywordsReport = ({ selection, range, onSync, syncing }) => {
  const query = useAdsInsights("keyword", selection, range);
  return (
    <InsightTable
      query={query}
      what="Keywords"
      searchLabel="Search keywords"
      filename="google-ads-keywords"
      onSync={onSync}
      syncing={syncing}
      emptyMessage="No keyword had impressions in these dates."
      columns={[
        name("Keyword"),
        {
          key: "match",
          header: "Match type",
          sortValue: (r) => labelOf(MATCH_TYPES, r.info?.matchType),
          render: (r) => labelOf(MATCH_TYPES, r.info?.matchType),
        },
        {
          key: "qs",
          header: "Quality score",
          sortValue: (r) => r.info?.qualityScore ?? null,
          className: "text-center",
          render: (r) => <QualityScore value={r.info?.qualityScore} />,
        },
      ]}
      csv={(r) => ({
        Keyword: r.label,
        "Match type": labelOf(MATCH_TYPES, r.info?.matchType),
        "Quality score": r.info?.qualityScore ?? "",
      })}
    />
  );
};

export const SearchTermsReport = ({ selection, range, onSync, syncing }) => {
  const query = useAdsInsights("searchTerm", selection, range);
  return (
    <InsightTable
      query={query}
      what="Search terms"
      searchLabel="Search what people typed"
      filename="google-ads-search-terms"
      onSync={onSync}
      syncing={syncing}
      note={
        <p className="text-xs text-app-text-muted">
          What people typed on Google before your ad showed. Google hides terms searched by very few people.
        </p>
      }
      columns={[
        name("Search term"),
        {
          key: "status",
          header: "Added / excluded",
          sortValue: (r) => labelOf(SEARCH_TERM_STATUS, r.info?.status),
          render: (r) =>
            r.info?.status && r.info.status !== "NONE" ? (
              <Badge tone={r.info.status === "EXCLUDED" ? "red" : "blue"}>
                {labelOf(SEARCH_TERM_STATUS, r.info.status)}
              </Badge>
            ) : (
              <span className="text-app-text-faint">—</span>
            ),
        },
      ]}
      csv={(r) => ({ "Search term": r.label, Status: labelOf(SEARCH_TERM_STATUS, r.info?.status) })}
    />
  );
};

export const LocationsReport = ({ selection, range, onSync, syncing }) => {
  const query = useAdsInsights("location", selection, range);
  const place = (r) => r.label || (r.info?.city ? `Place ${r.info.city}` : `Country ${r.info?.country || ""}`);
  return (
    <InsightTable
      query={query}
      what="Locations"
      searchLabel="Search places"
      filename="google-ads-locations"
      onSync={onSync}
      syncing={syncing}
      note={
        <>
          <p className="text-xs text-app-text-muted">Where people were when they saw your ads (city, or country when Google gives no city).</p>
          <WholeCampaignNote show={query.wholeCampaign} />
        </>
      }
      columns={[name("Location", place)]}
      csv={(r) => ({ Location: place(r), Country: r.info?.countryName || "" })}
    />
  );
};

export const NetworksReport = ({ selection, range, onSync, syncing }) => {
  const query = useAdsInsights("network", selection, range);
  return (
    <InsightTable
      query={query}
      what="Networks"
      searchLabel="Search networks"
      filename="google-ads-networks"
      onSync={onSync}
      syncing={syncing}
      note={<WholeCampaignNote show={query.wholeCampaign} />}
      columns={[name("Network", (r) => labelOf(NETWORKS, r.key))]}
      csv={(r) => ({ Network: labelOf(NETWORKS, r.key) })}
    />
  );
};

// conversion actions have only conversion numbers (Google gives no clicks per action)
export const ConversionsReport = ({ selection, range, onSync, syncing, format }) => {
  const query = useAdsInsights("conversionAction", selection, range);
  const rows = query.data?.rows || [];
  if (query.isError) return <ErrorState message="Couldn't load the conversion actions." onRetry={query.refetch} />;
  if (query.isLoading) return <Skeleton className="h-40" />;
  if (!query.synced) return <NotSynced what="Conversion actions" onSync={onSync} syncing={syncing} />;
  if (!rows.length) return <EmptyState icon={BadgeCheck} title="No conversions in these dates" />;
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <WholeCampaignNote show={query.wholeCampaign} />
        <Button
          variant="secondary"
          size="sm"
          icon={Download}
          className="ml-auto"
          onClick={() =>
            downloadCsv(
              rows.map((r) => ({
                "Conversion action": r.label,
                Category: humanize(r.info?.category),
                Conversions: +(r.conversions || 0).toFixed(2),
                "Conv. value": +(r.conversionsValue || 0).toFixed(2),
                "All conv.": +(r.allConversions || 0).toFixed(2),
                "All conv. value": +(r.allConversionsValue || 0).toFixed(2),
              })),
              "google-ads-conversion-actions",
            )
          }
        >
          Download CSV
        </Button>
      </div>
      <div className="overflow-x-auto rounded-xl border border-app-border!">
        <table className="w-full min-w-max text-left text-sm">
          <thead className="bg-app-surface-secondary text-xs uppercase tracking-wide text-app-text-muted">
            <tr>
              <th className="px-4 py-3 font-medium">Conversion action</th>
              <th className="px-4 py-3 font-medium">Category</th>
              <th className="px-4 py-3 text-right font-medium">Conversions</th>
              <th className="px-4 py-3 text-right font-medium">Conv. value</th>
              <th className="px-4 py-3 text-right font-medium">All conv.</th>
              <th className="px-4 py-3 text-right font-medium">All conv. value</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.key} className="border-t border-app-border!">
                <td className="px-4 py-3 font-medium text-app-text">{r.label}</td>
                <td className="px-4 py-3 text-app-text-muted">{humanize(r.info?.category)}</td>
                <td className="px-4 py-3 text-right tabular-nums">{decimals(r.conversions)}</td>
                <td className="px-4 py-3 text-right tabular-nums">{r.conversionsValue ? format(r.conversionsValue) : "—"}</td>
                <td className="px-4 py-3 text-right tabular-nums">{decimals(r.allConversions)}</td>
                <td className="px-4 py-3 text-right tabular-nums">{r.allConversionsValue ? format(r.allConversionsValue) : "—"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="text-xs text-app-text-muted">
        &quot;Conversions&quot; counts the actions that are part of your goals; &quot;All conv.&quot; counts every action,
        also the ones only observed.
      </p>
    </div>
  );
};
