import { Eye, Lock, MousePointerClick, Percent, Plug, Search, Settings } from "lucide-react";
import { useSelector } from "react-redux";
import { useGetSearchQueriesQuery } from "../redux/api/analyticsApi";
import { selectHid } from "../redux/slice/UserSlice";
import { useAnalyticsRange } from "./Analytics/analyticsRange";
import Card from "./ui/Card";
import DataTable from "./ui/DataTable";
import Icon from "./ui/Icon";
import { EmptyState, Skeleton } from "./ui/States";

// What to show for each errorCode of the search report (redux/api/analyticsApi).
const STATES = {
  NOT_CONNECTED: {
    icon: Plug,
    title: "Google isn't connected for this hotel",
    description: "Connect Google Analytics in Integrations to see your Google searches.",
  },
  SIGN_IN_EXPIRED: {
    icon: Plug,
    title: "The Google sign-in has expired",
    description: "Connect Google Analytics again in Integrations.",
  },
  NOT_CONFIGURED: {
    icon: Settings,
    title: "Search Console isn't set up for this hotel",
    description: "Add the hotel's Search Console domain in Settings to start tracking search performance.",
  },
  PERMISSION_DENIED: {
    icon: Lock,
    title: "No Search Console access for this hotel",
    description: "The hotel's Google account hasn't granted Search Console access, or the domain isn't set up correctly.",
  },
  API_ERROR: {
    icon: Search,
    title: "Couldn't load search data",
    description: "Something went wrong fetching Search Console data. Please try again shortly.",
  },
  EMPTY: {
    icon: Search,
    title: "No search queries yet",
    description: "There's no Search Console data for the selected dates.",
  },
};

const Total = ({ icon, label, value }) => (
  <div className="flex items-center gap-2 rounded-lg bg-app-surface-secondary px-3 py-1.5">
    <Icon icon={icon} size="sm" tone="muted" />
    <span className="text-xs text-app-text-muted">{label}</span>
    <span className="text-sm font-semibold tabular-nums text-app-text">{value}</span>
  </div>
);

// The searches people used to find the hotel's website on Google, for the
// date range picked on the page.
const SearchConsoleQueries = () => {
  const range = useAnalyticsRange();
  const hid = useSelector(selectHid);
  const report = useGetSearchQueriesQuery({ hid, range: { start: range.start, end: range.end } }, { skip: !hid });
  const queries = report.currentData?.queries || [];
  const loading = report.isUninitialized || (report.isFetching && !report.currentData);
  const statusCode = report.isError ? report.error?.errorCode || "API_ERROR" : null;

  const totals = queries.reduce(
    (acc, q) => ({ clicks: acc.clicks + (q.clicks || 0), impressions: acc.impressions + (q.impressions || 0) }),
    { clicks: 0, impressions: 0 },
  );
  const avgCtr = totals.impressions ? (totals.clicks / totals.impressions) * 100 : 0;
  const maxClicks = Math.max(...queries.map((q) => q.clicks || 0), 1);
  const state = statusCode ? STATES[statusCode] || STATES.API_ERROR : !queries.length && STATES.EMPTY;

  const columns = [
    {
      key: "keyword",
      header: "Search query",
      render: (row, index) => (
        <span className="flex max-w-80 items-center gap-3">
          <span
            className={`flex size-6 shrink-0 items-center justify-center rounded-md text-[11px] font-semibold tabular-nums ${
              index < 3 ? "bg-blue-500/10 text-blue-600 dark:text-blue-400" : "bg-app-surface-secondary text-app-text-muted"
            }`}
          >
            {index + 1}
          </span>
          <span className="truncate font-medium" title={row.keyword}>
            {row.keyword}
          </span>
        </span>
      ),
    },
    {
      key: "clicks",
      header: "Clicks",
      className: "text-right",
      render: (row) => (
        <span className="flex items-center justify-end gap-3">
          <span className="hidden h-1.5 w-20 overflow-hidden rounded-full bg-app-surface-secondary sm:block">
            <span
              className="anim-grow-x block h-full rounded-full"
              style={{ width: `${((row.clicks || 0) / maxClicks) * 100}%`, backgroundColor: "var(--chart-1)" }}
            />
          </span>
          <span className="w-10 font-semibold tabular-nums">{(row.clicks || 0).toLocaleString()}</span>
        </span>
      ),
    },
    {
      key: "impressions",
      header: "Impressions",
      className: "text-right tabular-nums",
      render: (row) => (row.impressions || 0).toLocaleString(),
    },
    {
      key: "ctr",
      header: "CTR",
      className: "text-right tabular-nums",
      render: (row) => `${((row.ctr || 0) * 100).toFixed(1)}%`,
    },
    {
      key: "position",
      header: "Avg. position",
      className: "text-right tabular-nums",
      render: (row) => (
        <span className="text-app-text-muted">#{(row.position || 0).toFixed(1)}</span>
      ),
    },
  ];

  return (
    <Card
      title={
        <span className="flex items-center gap-2">
          <Icon icon={Search} tone="primary" /> Top search queries
        </span>
      }
      description={`Google searches that brought visitors to your website · ${range.label}`}
      actions={
        !loading &&
        !state && (
          <div className="flex flex-wrap gap-2">
            <Total icon={MousePointerClick} label="Clicks" value={totals.clicks.toLocaleString()} />
            <Total icon={Eye} label="Impressions" value={totals.impressions.toLocaleString()} />
            <Total icon={Percent} label="Avg. CTR" value={`${avgCtr.toFixed(1)}%`} />
          </div>
        )
      }
    >
      {loading ? (
        <div className="space-y-2">
          {Array.from({ length: 5 }, (_, i) => (
            <Skeleton key={i} className="h-11" />
          ))}
        </div>
      ) : state ? (
        <EmptyState icon={state.icon} title={state.title} description={state.description} />
      ) : (
        <DataTable columns={columns} rows={queries} rowKey={(row, i) => `${row.keyword}-${i}`} />
      )}
    </Card>
  );
};

export default SearchConsoleQueries;
