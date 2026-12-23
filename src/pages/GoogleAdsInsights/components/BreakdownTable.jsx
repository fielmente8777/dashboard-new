import { ChevronRight, CloudDownload, Download, Loader2, PencilLine } from "lucide-react";
import Button from "../../../components/ui/Button";
import Badge from "../../../components/ui/Badge";
import Card from "../../../components/ui/Card";
import DataTable from "../../../components/ui/DataTable";
import Icon from "../../../components/ui/Icon";
import { ErrorState } from "../../../components/ui/States";
import Switch from "../../../components/ui/Switch";
import { useMemo, useState } from "react";
import { downloadCsv } from "../../../utils/csv";
import TableFilters from "./TableFilters";
import {
  BIDDING,
  CAMPAIGN_TYPES,
  PRIMARY_STATUS,
  formatCompact,
  formatCurrency,
  formatDate,
  formatNumber,
  formatPercent,
  formatRoas,
  formatRoi,
  humanize,
  labelOf,
  roiOf,
} from "../googleAdsUtils";
import { useSortableColumns } from "../hooks/useSortableColumns";

const TITLES = {
  campaign: { title: "Campaigns", noun: "campaign", empty: "No campaigns in this account yet. Sync to pull them from Google Ads." },
  adgroup: { title: "Ad groups", noun: "ad group", empty: "This campaign has no ad groups." },
  ad: { title: "Ads", noun: "ad", empty: "This ad group has no ads." },
};

const num = (header, key, format) => ({
  key,
  header,
  className: "text-right tabular-nums",
  render: (row) =>
    row[key] ? format(row[key]) : <span className="text-app-text-faint">—</span>,
});

const stop = (e) => e.stopPropagation();

// manage: { canManage, busyId, onToggle(row), onBudget(row) } — owners and admins
const columns = (level, selectedId, manage) => [
  ...(manage?.canManage
    ? [
        {
          key: "on",
          header: "On",
          className: "w-12",
          sortable: false,
          render: (row) => (
            <span onClick={stop} className="inline-flex items-center" title={row.paused ? "Paused: switch on" : "Running: pause"}>
              {manage.busyId === row.id ? (
                <Icon icon={Loader2} size="sm" className="animate-spin text-app-text-muted" />
              ) : (
                <Switch checked={!row.paused} onChange={() => manage.onToggle(row)} label={row.paused ? `Switch on ${row.name}` : `Pause ${row.name}`} />
              )}
            </span>
          ),
        },
      ]
    : []),
  {
    key: "name",
    header: TITLES[level].noun,
    sortValue: (row) => row.name || "",
    render: (row) => (
      <span className="flex min-w-0 items-center gap-2">
        <span
          className={`size-2 shrink-0 rounded-full ${row.paused ? "bg-amber-500" : "bg-emerald-500"}`}
          title={row.paused ? "Paused" : "Active"}
        />
        <span className="block max-w-80 truncate font-medium" title={row.name}>
          {row.name}
        </span>
        {row.paused ? (
          <Badge tone="amber">Paused</Badge>
        ) : (
          PRIMARY_STATUS[row.primaryStatus] &&
          row.primaryStatus !== "ELIGIBLE" && (
            <Badge tone={PRIMARY_STATUS[row.primaryStatus].tone}>{PRIMARY_STATUS[row.primaryStatus].label}</Badge>
          )
        )}
        {row.id === selectedId && <Badge tone="blue">Selected</Badge>}
      </span>
    ),
  },
  ...(level === "campaign"
    ? [
        {
          key: "type",
          header: "Type",
          sortValue: (row) => labelOf(CAMPAIGN_TYPES, row.channelType),
          className: "whitespace-nowrap text-xs",
          render: (row) => (
            <span>
              {labelOf(CAMPAIGN_TYPES, row.channelType)}
              <span className="block text-app-text-muted">{row.biddingStrategy ? labelOf(BIDDING, row.biddingStrategy) : ""}</span>
            </span>
          ),
        },
        {
          key: "budget",
          header: "Budget / day",
          className: "whitespace-nowrap text-right tabular-nums",
          render: (row) => (
            <span className="inline-flex items-center justify-end gap-1" onClick={manage?.canManage ? stop : undefined}>
              {row.budget ? formatCurrency(row.budget) : <span className="text-app-text-faint">—</span>}
              {manage?.canManage && (
                <button
                  type="button"
                  onClick={() => manage.onBudget(row)}
                  aria-label={`Change the budget of ${row.name}`}
                  title="Change daily budget"
                  className="rounded-md p-1 text-app-text-muted hover:bg-app-surface-secondary hover:text-app-text"
                >
                  <Icon icon={PencilLine} size="xs" />
                </button>
              )}
            </span>
          ),
        },
      ]
    : []),
  ...(level === "adgroup"
    ? [
        {
          key: "cpcBid",
          header: "Max. CPC",
          className: "whitespace-nowrap text-right tabular-nums",
          render: (row) => (row.cpcBid ? formatCurrency(row.cpcBid) : <span className="text-app-text-faint">—</span>),
        },
      ]
    : []),
  ...(level === "ad"
    ? [{ key: "adType", header: "Ad type", className: "whitespace-nowrap text-xs", render: (row) => humanize(row.adType) }]
    : []),
  num("Impr.", "impressions", formatCompact),
  num("Clicks", "clicks", formatNumber),
  num("CTR", "ctr", formatPercent),
  num("Avg. CPC", "averageCpc", formatCurrency),
  num("Spend", "cost", formatCurrency),
  num("Conv.", "conversions", formatNumber),
  num("Conv. rate", "conversionRate", formatPercent),
  num("Cost / conv.", "costPerConversion", formatCurrency),
  num("Conv. value", "conversionsValue", formatCurrency),
  num("ROAS", "roas", formatRoas),
  {
    key: "roi",
    header: "ROI",
    className: "text-right tabular-nums",
    sortValue: (row) => roiOf(row.conversionsValue, row.cost),
    render: (row) => {
      const roi = roiOf(row.conversionsValue, row.cost);
      if (roi == null) return <span className="text-app-text-faint">—</span>;
      return <span className={roi >= 0 ? "text-emerald-600 dark:text-emerald-400" : "text-red-600 dark:text-red-400"}>{formatRoi(roi)}</span>;
    },
  },
  {
    key: "lastActivity",
    header: "Last active",
    sortValue: (row) => row.lastActivity || "",
    className: "whitespace-nowrap text-right text-xs text-app-text-muted",
    // only what has been synced is known: an older campaign may have run before that
    render: (row) =>
      row.lastActivity ? (
        formatDate(row.lastActivity)
      ) : (
        <span title="No spend in the data synced so far (a sync pulls the last 90 days)">Not in synced data</span>
      ),
  },
  ...(level === "ad"
    ? []
    : [
        {
          key: "open",
          header: "",
          className: "w-8",
          sortable: false,
          render: () => <Icon icon={ChevronRight} tone="faint" size="sm" />,
        },
      ]),
];

const NO_FILTERS = { search: "", status: "all", activity: "all", results: "all", type: "all" };

const hasActivity = (r) => r.clicks || r.impressions || r.cost;

const applyFilters = (rows, f) => {
  const words = f.search.trim().toLowerCase();
  return rows.filter(
    (r) =>
      (!words || String(r.name || "").toLowerCase().includes(words)) &&
      (f.status === "all" || (f.status === "paused" ? r.paused : !r.paused)) &&
      (f.activity === "all" || (f.activity === "active" ? hasActivity(r) : !hasActivity(r))) &&
      (f.results === "all" || (f.results === "converting" ? r.conversions > 0 : r.cost > 0 && !r.conversions)) &&
      (f.type === "all" || r.channelType === f.type),
  );
};

const countsOf = (rows) => ({
  all: rows.length,
  enabled: rows.filter((r) => !r.paused).length,
  paused: rows.filter((r) => r.paused).length,
  active: rows.filter(hasActivity).length,
  idle: rows.filter((r) => !hasActivity(r)).length,
  converting: rows.filter((r) => r.conversions > 0).length,
  wasting: rows.filter((r) => r.cost > 0 && !r.conversions).length,
});

// The children of what is selected, with their numbers for the date range.
// A row opens that campaign / ad group / ad.
const BreakdownTable = ({ breakdown, scopeName, selectedId, onOpen, onSync, syncing, manage, actions }) => {
  const { level, rows: allRows, loading, fetching, error, refetch, levelSynced } = breakdown;
  const [filters, setFilters] = useState(NO_FILTERS);
  const set = (patch) => setFilters((f) => ({ ...f, ...patch }));
  const rows = useMemo(() => applyFilters(allRows, filters), [allRows, filters]);
  const counts = useMemo(() => countsOf(allRows), [allRows]);
  const table = useSortableColumns(columns(level, selectedId, manage), rows);
  const filtered = JSON.stringify(filters) !== JSON.stringify(NO_FILTERS);
  const sums = rows.reduce(
    (t, r) => ({ cost: t.cost + r.cost, clicks: t.clicks + r.clicks, conversions: t.conversions + r.conversions }),
    { cost: 0, clicks: 0, conversions: 0 },
  );
  const types = [...new Set(allRows.map((r) => r.channelType).filter(Boolean))];
  const showSyncHint = !loading && !error && allRows.length > 0 && !levelSynced;
  const { title, empty } = TITLES[level];
  const download = () =>
    downloadCsv(
      rows.map((r) => ({
        [TITLES[level].noun]: r.name,
        Status: r.paused ? "Paused" : "Enabled",
        ...(level === "campaign"
          ? { Type: labelOf(CAMPAIGN_TYPES, r.channelType), "Bid strategy": labelOf(BIDDING, r.biddingStrategy), "Budget / day": r.budget ?? "" }
          : {}),
        ...(level === "adgroup" ? { "Max. CPC": r.cpcBid ?? "" } : {}),
        ...(level === "ad" ? { "Final URL": r.url || "" } : {}),
        Impressions: r.impressions,
        Clicks: r.clicks,
        CTR: +r.ctr.toFixed(4),
        "Avg. CPC": +r.averageCpc.toFixed(2),
        Cost: +r.cost.toFixed(2),
        Conversions: +r.conversions.toFixed(2),
        "Conv. rate": +(r.conversionRate || 0).toFixed(4),
        "Cost / conv.": +r.costPerConversion.toFixed(2),
        "Conv. value": +(r.conversionsValue || 0).toFixed(2),
        ROAS: +(r.roas || 0).toFixed(2),
        "ROI %": roiOf(r.conversionsValue, r.cost) == null ? "" : Math.round(roiOf(r.conversionsValue, r.cost) * 100),
        "Last active": r.lastActivity || "",
      })),
      `google-ads-${TITLES[level].title.toLowerCase().replace(/ /g, "-")}`,
    );

  return (
    <Card
      title={scopeName ? `${title} in ${scopeName}` : title}
      actions={
        <span className="flex items-center gap-2">
          {actions}
          <Button variant="secondary" size="sm" icon={Download} disabled={!rows.length} onClick={download}>
            Download CSV
          </Button>
        </span>
      }
      description={
        allRows.length
          ? `${filtered ? `${rows.length} of ${allRows.length}` : allRows.length} ${allRows.length === 1 ? TITLES[level].noun : `${TITLES[level].noun}s`} · ${formatCurrency(sums.cost)} spend · ${formatNumber(sums.clicks)} clicks · ${formatNumber(Math.round(sums.conversions))} conversions · click a column to sort`
          : undefined
      }
    >
      {allRows.length > 1 && (
        <TableFilters
          search={filters.search}
          onSearch={(search) => set({ search })}
          searchLabel={`Search ${TITLES[level].noun}s`}
          filtered={filtered}
          onClear={() => setFilters(NO_FILTERS)}
          typeMenu={
            level === "campaign" && types.length > 1
              ? {
                  label: "Campaign type",
                  value: filters.type,
                  onChange: (type) => set({ type }),
                  options: [
                    { value: "all", label: "All types" },
                    ...types.map((t) => ({
                      value: t,
                      label: `${labelOf(CAMPAIGN_TYPES, t)} (${allRows.filter((r) => r.channelType === t).length})`,
                    })),
                  ],
                }
              : null
          }
          groups={[
            {
              label: "Status",
              value: filters.status,
              onChange: (status) => set({ status }),
              options: [
                { value: "all", label: "All", count: counts.all },
                { value: "enabled", label: "Active", count: counts.enabled, dot: "bg-emerald-500" },
                { value: "paused", label: "Paused", count: counts.paused, dot: "bg-amber-500" },
              ],
            },
            {
              label: "In these dates",
              value: filters.activity,
              onChange: (activity) => set({ activity }),
              options: [
                { value: "all", label: "Any" },
                { value: "active", label: "Had activity", count: counts.active },
                { value: "idle", label: "No activity", count: counts.idle },
              ],
            },
            {
              label: "Results",
              value: filters.results,
              onChange: (results) => set({ results }),
              options: [
                { value: "all", label: "Any" },
                { value: "converting", label: "With conversions", count: counts.converting },
                { value: "wasting", label: "Spend, no conversions", count: counts.wasting, dot: "bg-red-500" },
              ],
            },
          ]}
        />
      )}
      {showSyncHint && (
        <div className="mb-4 flex flex-col gap-3 rounded-lg border border-blue-500/30! bg-blue-500/5 p-3 sm:flex-row sm:items-center sm:justify-between">
          <p className="flex items-start gap-2 text-sm text-app-text">
            <CloudDownload className="mt-0.5 size-4 shrink-0 text-blue-500" />
            <span>
              {TITLES[level].title} numbers haven&apos;t been synced from Google Ads yet. Sync once to
              fetch them for the last 90 days.
            </span>
          </p>
          <Button size="sm" icon={CloudDownload} loading={syncing} onClick={onSync} className="shrink-0">
            Sync now
          </Button>
        </div>
      )}
      {error ? (
        <ErrorState message={`Couldn't load the ${title.toLowerCase()}.`} onRetry={refetch} />
      ) : (
        <div className={`transition-opacity ${fetching && !loading ? "opacity-60" : ""}`}>
          <DataTable
            columns={table.columns}
            rows={table.rows}
            rowKey={(row) => row.id}
            onRowClick={onOpen}
            loading={loading}
            emptyMessage={filtered && allRows.length ? "Nothing matches these filters." : empty}
          />
        </div>
      )}
    </Card>
  );
};

export default BreakdownTable;
