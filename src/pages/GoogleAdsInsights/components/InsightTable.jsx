import { CloudDownload, Download, Search } from "lucide-react";
import { useMemo, useState } from "react";
import Button from "../../../components/ui/Button";
import DataTable from "../../../components/ui/DataTable";
import Icon from "../../../components/ui/Icon";
import { ErrorState } from "../../../components/ui/States";
import { downloadCsv } from "../../../utils/csv";
import { useSortableColumns } from "../hooks/useSortableColumns";
import { METRIC_COLUMNS } from "./insightColumns";


// the CSV columns of a row: its own fields, then the numbers
const csvRow = (row, csv) => ({
  ...csv(row),
  Impressions: row.impressions || 0,
  Clicks: row.clicks || 0,
  CTR: +(row.ctr || 0).toFixed(4),
  "Avg. CPC": +(row.averageCpc || 0).toFixed(2),
  Cost: +(row.cost || 0).toFixed(2),
  Conversions: +(row.conversions || 0).toFixed(2),
  "Conv. rate": +(row.conversionRate || 0).toFixed(4),
  "Cost / conv.": +(row.costPerConversion || 0).toFixed(2),
  "Conv. value": +(row.conversionsValue || 0).toFixed(2),
});

// A note in place of the table when the report was never fetched.
export const NotSynced = ({ what, onSync, syncing }) => (
  <div className="flex flex-col gap-3 rounded-lg border border-blue-500/30! bg-blue-500/5 p-4 sm:flex-row sm:items-center sm:justify-between">
    <p className="flex items-start gap-2 text-sm text-app-text">
      <CloudDownload className="mt-0.5 size-4 shrink-0 text-blue-500" />
      <span>
        {what} haven&apos;t been fetched from Google Ads yet. Sync once to get the last 90 days.
      </span>
    </p>
    <Button size="sm" icon={CloudDownload} loading={syncing} onClick={onSync} className="shrink-0">
      Sync now
    </Button>
  </div>
);

// One report as a table: search, sort, download. `columns` are the report's
// own first columns; the numbers follow. `csv(row)` gives its own CSV fields.
const InsightTable = ({
  query,
  columns,
  csv,
  filename,
  what,
  searchLabel = "Search",
  emptyMessage,
  onSync,
  syncing,
  note,
}) => {
  const [search, setSearch] = useState("");
  const rows = query.data?.rows;

  const found = useMemo(() => {
    const words = search.trim().toLowerCase();
    return (rows || []).filter((r) => !words || String(r.label || r.key).toLowerCase().includes(words));
  }, [rows, search]);
  const table = useSortableColumns([...columns, ...METRIC_COLUMNS], found);
  const shown = table.rows;

  if (query.isError) {
    return <ErrorState message={`Couldn't load the ${what.toLowerCase()}.`} onRetry={query.refetch} />;
  }
  if (!query.isLoading && !query.synced) return <NotSynced what={what} onSync={onSync} syncing={syncing} />;

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <label className="relative min-w-48 flex-1 sm:max-w-xs">
          <span className="sr-only">{searchLabel}</span>
          <Icon icon={Search} size="sm" tone="faint" className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={searchLabel}
            className="h-9 w-full rounded-lg border border-app-border! bg-app-surface pl-9 pr-3 text-sm text-app-text outline-none focus:border-blue-500!"
          />
        </label>
        <span className="text-xs text-app-text-muted">
          {shown.length} of {rows?.length || 0}
          {query.data?.truncated ? " (top 300 by spend)" : ""} · click a column to sort
        </span>
        <Button
          variant="secondary"
          size="sm"
          icon={Download}
          disabled={!shown.length}
          onClick={() => downloadCsv(shown.map((r) => csvRow(r, csv)), filename)}
          className="ml-auto"
        >
          Download CSV
        </Button>
      </div>
      {note}
      <div className={`transition-opacity ${query.isFetching && !query.isLoading ? "opacity-60" : ""}`}>
        <DataTable
          columns={table.columns}
          rows={shown}
          rowKey={(r) => r.key}
          loading={query.isLoading}
          emptyMessage={emptyMessage || `No ${what.toLowerCase()} in these dates.`}
        />
      </div>
    </div>
  );
};

export default InsightTable;
