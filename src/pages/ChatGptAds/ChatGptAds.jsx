import { ChevronRight, Info, KeyRound, Loader2, Plug, RefreshCw } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import CurrencySwitcher from "../../components/Currency/CurrencySwitcher";
import Badge from "../../components/ui/Badge";
import Button from "../../components/ui/Button";
import Card from "../../components/ui/Card";
import DataTable from "../../components/ui/DataTable";
import DateRangePicker from "../../components/ui/DateRangePicker";
import Icon from "../../components/ui/Icon";
import Notice from "../../components/ui/Notice";
import PageShell from "../../components/ui/PageShell";
import SelectMenu from "../../components/ui/SelectMenu";
import { EmptyState, ErrorState, Skeleton } from "../../components/ui/States";
import { useApiAction } from "../../hooks/useApiAction";
import { useTenant } from "../../hooks/useTenant";
import { getApiErrorMessage } from "../../redux/api/baseApi";
import {
  useGetChatGptAdsReportQuery,
  useSyncChatGptAdsMutation,
  useSyncChatGptAdsOnOpenMutation,
} from "../../redux/api/chatgptAdsApi";
import { integrationPath } from "../../routes/paths";
import { presetRange } from "../../utils/datePresets";
import { isViewerSession } from "../../utils/session";
import { AdsHeadlineCards } from "../GoogleAdsInsights/components/KpiGrid";
import PerformanceChart from "../GoogleAdsInsights/components/PerformanceChart";
import {
  formatCompact,
  formatCpm,
  formatCurrency,
  formatDate,
  formatNumber,
  formatPercent,
  formatRoas,
  hasMetrics,
  setAccountCurrency,
  timeAgo,
} from "../GoogleAdsInsights/googleAdsUtils";
import { useSortableColumns } from "../GoogleAdsInsights/hooks/useSortableColumns";
import { isSyncing, reportTarget } from "./chatGptAdsUtils";
import { useChatGptAdsStatus } from "./useChatGptAdsStatus";

const TITLE = "ChatGPT Ads";
const DESCRIPTION = "How your ads inside ChatGPT are doing: spend, clicks and conversions per campaign, ad group and ad.";

const LEVELS = {
  campaign: { title: "Campaigns", noun: "Campaign", empty: "No campaigns in this ad account yet." },
  adgroup: { title: "Ad groups", noun: "Ad group", empty: "This campaign has no ad groups." },
  ad: { title: "Ads", noun: "Ad", empty: "No ad in this ad group has been shown yet." },
};
const STATUS_TONES = { active: "green", paused: "amber", archived: "gray", removed: "gray" };

const Loading = () => (
  <>
    <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
      {[0, 1, 2, 3].map((i) => (
        <Skeleton key={i} className="h-28" />
      ))}
    </div>
    <Skeleton className="h-80" />
  </>
);

const NotConnected = ({ onOpen }) => (
  <Card>
    <EmptyState
      icon={Plug}
      title="Connect ChatGPT Ads"
      description="Create an API key in your ChatGPT Ads Manager and paste it under Integrations. Your numbers then appear here."
      action={
        <Button icon={Plug} onClick={onOpen}>
          Go to Integrations
        </Button>
      }
    />
  </Card>
);

// how well the money worked, under the four headline numbers
const Efficiency = ({ totals, derived }) => {
  const items = [
    ["Impressions", formatNumber(totals.impressions)],
    ["CTR", formatPercent(derived.ctr)],
    ["Avg. CPC", totals.clicks ? formatCurrency(derived.averageCpc) : "—"],
    ["Avg. CPM", formatCpm(totals.cost, totals.impressions)],
    ["Conv. rate", formatPercent(derived.conversionRate)],
    ["ROAS", totals.cost && totals.conversionsValue ? formatRoas(derived.roas) : "—"],
  ];
  return (
    <dl className="grid grid-cols-2 overflow-hidden rounded-xl border border-app-border! bg-app-surface sm:grid-cols-3 xl:grid-cols-6">
      {items.map(([label, value]) => (
        <div key={label} className="min-w-0 px-4 py-3">
          <dt className="text-xs font-medium text-app-text-muted">{label}</dt>
          <dd className="mt-1 truncate text-lg font-semibold tabular-nums text-app-text">{value}</dd>
        </div>
      ))}
    </dl>
  );
};

const number = (header, key, format) => ({
  key,
  header,
  className: "text-right tabular-nums",
  render: (row) => (row[key] ? format(row[key]) : <span className="text-app-text-faint">—</span>),
});

const columnsFor = (level) => [
  {
    key: "name",
    header: LEVELS[level].noun,
    sortValue: (row) => row.name,
    render: (row) => (
      <span className="flex min-w-0 items-center gap-2">
        <span className="min-w-0">
          <span className="block max-w-80 truncate font-medium" title={row.name}>
            {row.name}
          </span>
          {level === "ad" && row.title && row.title !== row.name && (
            <span className="block max-w-80 truncate text-xs text-app-text-muted">{row.title}</span>
          )}
        </span>
        {row.status && row.status !== "active" && (
          <Badge tone={STATUS_TONES[row.status]} className="capitalize">
            {row.status}
          </Badge>
        )}
      </span>
    ),
  },
  number("Impr.", "impressions", formatCompact),
  number("Clicks", "clicks", formatNumber),
  number("CTR", "ctr", formatPercent),
  number("Avg. CPC", "averageCpc", formatCurrency),
  number("Spend", "cost", formatCurrency),
  number("Conv.", "conversions", formatNumber),
  number("Cost / conv.", "costPerConversion", formatCurrency),
  number("Conv. value", "conversionsValue", formatCurrency),
];

const Children = ({ level, rows: all, onOpen }) => {
  const plain = useMemo(() => columnsFor(level), [level]);
  const { columns, rows } = useSortableColumns(plain, all);
  return (
    <Card title={LEVELS[level].title} description={level === "ad" ? undefined : `Click a ${LEVELS[level].noun.toLowerCase()} to open it`}>
      <DataTable
        columns={columns}
        rows={rows}
        rowKey={(row) => row.id}
        onRowClick={level === "ad" ? undefined : onOpen}
        emptyMessage={LEVELS[level].empty}
      />
    </Card>
  );
};

// account › campaign › ad group; each step goes back up
const Steps = ({ steps }) => (
  <nav aria-label="Selection" className="flex min-w-0 flex-wrap items-center gap-1 text-sm">
    {steps.map((step, i) => (
      <span key={step.label + i} className="flex min-w-0 items-center gap-1">
        {i > 0 && <Icon icon={ChevronRight} size="sm" tone="faint" />}
        {i === steps.length - 1 ? (
          <span className="max-w-64 truncate font-semibold text-app-text">{step.label}</span>
        ) : (
          <button type="button" onClick={step.onClick} className="max-w-48 truncate text-blue-600 hover:underline dark:text-blue-400">
            {step.label}
          </button>
        )}
      </span>
    ))}
  </nav>
);

const Report = ({ hid }) => {
  const navigate = useNavigate();
  const run = useApiAction();
  const status = useChatGptAdsStatus(hid);
  const [startSync, starting] = useSyncChatGptAdsMutation();
  const [syncOnOpen] = useSyncChatGptAdsOnOpenMutation();
  const [range, setRange] = useState(() => presetRange("last30"));
  const [picked, setPicked] = useState(null);
  // the opened campaign and ad group, as their table rows
  const [open, setOpen] = useState({});

  const accounts = status.currentData?.accounts || [];
  const account = accounts.find((a) => a.accountId === picked) || accounts[0];
  const connected = Boolean(account);

  // opening the page brings the numbers up to date; quiet, the saved ones show meanwhile
  const asked = useRef(false);
  useEffect(() => {
    if (!connected || asked.current || isViewerSession()) return;
    asked.current = true;
    syncOnOpen(hid);
  }, [connected, hid, syncOnOpen]);

  const target = reportTarget(open);
  const report = useGetChatGptAdsReportQuery(
    { accountId: account?.accountId, ...target, range: { start: range.start, end: range.end }, syncedAt: account?.lastSyncedAt },
    { skip: !connected },
  );
  // other dates or a new sync keep the last numbers on screen while loading, but never those of
  // another account, campaign or ad group
  const last = report.data;
  const sameThing =
    last && last.accountId === account?.accountId && last.level === target.level && last.entityId === (target.entityId ?? null);
  const data = sameThing ? last : null;
  // before anything is drawn: the shared formatters read it
  setAccountCurrency(account?.currency);

  const integration = () => navigate(integrationPath("chatgpt-ads"));

  if (status.isLoading) {
    return (
      <PageShell title={TITLE} description={DESCRIPTION}>
        <Loading />
      </PageShell>
    );
  }
  if (status.isError && !status.currentData) {
    return (
      <PageShell title={TITLE} description={DESCRIPTION}>
        <ErrorState message={getApiErrorMessage(status.error, "Couldn't load ChatGPT Ads.")} onRetry={status.refetch} />
      </PageShell>
    );
  }
  if (!connected) {
    return (
      <PageShell title={TITLE} description={DESCRIPTION}>
        <NotConnected onOpen={integration} />
      </PageShell>
    );
  }

  const syncing = isSyncing(account) || starting.isLoading;
  const broken = account.status === "broken";
  const steps = [
    { label: account.name || "All campaigns", onClick: () => setOpen({}) },
    ...(open.campaign ? [{ label: open.campaign.name, onClick: () => setOpen({ campaign: open.campaign }) }] : []),
    ...(open.adGroup ? [{ label: open.adGroup.name }] : []),
  ];
  const drillInto = (row) =>
    setOpen((o) => (data.children.level === "campaign" ? { campaign: row } : { ...o, adGroup: row }));
  const sync = () => run(startSync(account.accountId), { error: "Couldn't start the sync. Try again in a minute." });

  const numbers = () => {
    if (report.isError) {
      return <ErrorState message={getApiErrorMessage(report.error, "Couldn't load the numbers.")} onRetry={report.refetch} />;
    }
    if (!data) return <Loading />;
    return (
      <div className={`space-y-4 transition-opacity ${report.isFetching ? "opacity-60" : ""}`}>
        {hasMetrics(data.totals) ? (
          <>
            <AdsHeadlineCards totals={data.totals} derived={data.derived} previous={data.previous} />
            <Efficiency totals={data.totals} derived={data.derived} />
            <PerformanceChart series={data.series} previousSeries={data.previous.series} range={range} />
          </>
        ) : (
          <Notice title={`No activity from ${formatDate(range.start)} to ${formatDate(range.end)}`}>
            {data.lastActivity
              ? `The last activity was on ${formatDate(data.lastActivity)}: pick dates that include it.`
              : syncing
                ? "The first numbers are on their way."
                : "No ad has been shown yet."}
          </Notice>
        )}
        <Children key={data.children.level} level={data.children.level} rows={data.children.rows} onOpen={drillInto} />
      </div>
    );
  };

  return (
    <PageShell
      title={TITLE}
      description={DESCRIPTION}
      actions={
        <>
          <DateRangePicker value={range} onChange={setRange} />
          <CurrencySwitcher />
          {!isViewerSession() && (
            <Button icon={RefreshCw} loading={syncing} disabled={broken} onClick={sync}>
              {syncing ? "Syncing…" : "Sync now"}
            </Button>
          )}
        </>
      }
    >
      {syncing ? (
        <p className="-mt-2 flex items-center gap-2 text-xs text-app-text-muted" role="status">
          <Icon icon={Loader2} size="sm" className="animate-spin" />
          Getting the latest numbers from ChatGPT Ads. You can keep using the page.
        </p>
      ) : (
        <p className="-mt-2 text-xs text-app-text-muted">
          {account.lastSyncedAt ? `Synced ${timeAgo(account.lastSyncedAt)}` : "Not synced yet"} · conversions can take a day or two to
          arrive · days in {account.timezone}
        </p>
      )}

      {broken && (
        <Notice
          tone="warning"
          icon={KeyRound}
          title="This account needs a new key"
          actions={
            <Button size="sm" onClick={integration}>
              Open Integrations
            </Button>
          }
        >
          {account.problem} The numbers below stay as they were.
        </Notice>
      )}
      {!broken && !syncing && account.lastSync?.status === "failed" && (
        <Notice tone="warning" title="The last sync didn't finish">
          {account.lastSync.error}
        </Notice>
      )}
      {!syncing && account.lastSync?.warnings?.length > 0 && (
        <Notice icon={Info} title="Some numbers are missing">
          {account.lastSync.warnings.join(" ")}
        </Notice>
      )}

      <Card>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Steps steps={steps} />
          {accounts.length > 1 && (
            <SelectMenu
              label="Ad account"
              options={accounts.map((a) => ({ value: a.accountId, label: a.name || a.accountId }))}
              value={account.accountId}
              onChange={(id) => {
                setPicked(id);
                setOpen({});
              }}
              className="w-60"
            />
          )}
        </div>
      </Card>

      {numbers()}
    </PageShell>
  );
};

const ChatGptAds = () => {
  const { hid } = useTenant();
  // another property starts afresh: its own account, nothing opened
  return <Report key={hid} hid={hid} />;
};

export default ChatGptAds;
