import { ChevronRight, CloudDownload, Info, Loader2, Plug, Plus, RefreshCw, ShieldAlert } from "lucide-react";
import { useMemo, useState } from "react";
import { useSelector } from "react-redux";
import { useNavigate } from "react-router-dom";
import Badge from "../../components/ui/Badge";
import Button from "../../components/ui/Button";
import Card from "../../components/ui/Card";
import DateRangePicker from "../../components/ui/DateRangePicker";
import Icon from "../../components/ui/Icon";
import PageShell from "../../components/ui/PageShell";
import ServiceReportButton from "../../components/reports/ServiceReportButton";
import { EmptyState, ErrorState, Skeleton } from "../../components/ui/States";
import { integrationPath } from "../../routes/paths";
import AdPreviews from "./components/AdPreviews";
import CampaignFacts from "./components/CampaignFacts";
import DemographicsReport from "./components/DemographicsReport";
import {
  ConversionsReport,
  KeywordsReport,
  LocationsReport,
  NetworksReport,
  SearchTermsReport,
} from "./components/InsightReports";
import TimeReport from "./components/TimeReport";
import VisibilityCard from "./components/VisibilityCard";
import ConversionsCard from "./components/ConversionsCard";
import ScopeSwitcher from "./components/ScopeSwitcher";
import SuggestionsCard from "./components/SuggestionsCard";
import { buildSuggestions } from "./suggestions";
import AdsFilters from "./components/AdsFilters";
import BreakdownCards from "./components/BreakdownCards";
import BreakdownTable from "./components/BreakdownTable";
import BudgetDialog from "./components/BudgetDialog";
import ChangesCard from "./components/ChangesCard";
import CreateCampaignDialog from "./components/CreateCampaignDialog";
import KpiGrid from "./components/KpiGrid";
import PerformanceChart from "./components/PerformanceChart";
import { ALL, formatCurrency, formatDate, hasMetrics, timeAgo } from "./googleAdsUtils";
import { useAdsInsights } from "./hooks/useAdsInsights";
import { useAdsManage } from "./hooks/useAdsManage";
import { useGoogleAds } from "./hooks/useGoogleAds";
import CurrencySwitcher from "../../components/Currency/CurrencySwitcher";

const TITLE = "Google Ads";
const DESCRIPTION =
  "Everything from your Google Ads: campaigns, keywords, search terms, places, people, hours and conversions.";

// the reports under the charts, as in Google Ads' left menu
const REPORT_TABS = [
  { value: "items", label: "Campaigns" },
  { value: "keywords", label: "Keywords" },
  { value: "searchTerms", label: "Search terms" },
  { value: "locations", label: "Locations" },
  { value: "demographics", label: "Age & gender" },
  { value: "time", label: "Day & time" },
  { value: "networks", label: "Networks" },
  { value: "conversions", label: "Conversions" },
];
const ITEMS_LABEL = { campaign: "Campaigns", adgroup: "Ad groups", ad: "Ads" };

const MetricsSkeleton = () => (
  <>
    <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
      {Array.from({ length: 4 }, (_, i) => (
        <Skeleton key={i} className="h-28" />
      ))}
    </div>
    <Skeleton className="h-16" />
    <Skeleton className="h-80" />
  </>
);

const NotConnected = () => {
  const navigate = useNavigate();
  return (
    <Card>
      <EmptyState
        icon={Plug}
        title="Connect Google Ads"
        description="Sign in with the Google account that has your Google Ads, then pick your ad account. If Eazotel runs your ads, your account manager links it for you."
        action={
          <Button icon={Plug} onClick={() => navigate(integrationPath("google-ads"))}>
            Go to Integrations
          </Button>
        }
      />
    </Card>
  );
};

// Where the page is: account › campaign › ad group › ad. Each step goes back up.
const ScopeBar = ({ steps }) => (
  <nav aria-label="Selection" className="flex min-w-0 flex-wrap items-center gap-1 text-sm">
    <span className="mr-1 text-app-text-muted">Showing</span>
    {steps.map((step, i) => {
      const last = i === steps.length - 1;
      return (
        <span key={step.key} className="flex min-w-0 items-center gap-1">
          {i > 0 && <Icon icon={ChevronRight} size="sm" tone="faint" />}
          {last ? (
            <span className="max-w-64 truncate font-semibold text-app-text" title={step.label}>
              {step.label}
            </span>
          ) : (
            <button
              type="button"
              onClick={step.onClick}
              title={step.label}
              className="max-w-48 truncate text-blue-600 hover:underline dark:text-blue-400"
            >
              {step.label}
            </button>
          )}
          {step.paused && <Badge tone="amber">Paused</Badge>}
        </span>
      );
    })}
  </nav>
);

// In place of the charts when the selection has no clicks, impressions or
// spend in the range: says why, and what to do. The table stays below.
const NoActivity = ({ range, paused, noun, lastActivity, lastSync, onSync, syncing }) => (
  <Card>
    <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex min-w-0 items-start gap-3">
        <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-app-surface-secondary">
          <Icon icon={Info} tone="muted" />
        </span>
        <div className="min-w-0">
          <p className="font-semibold text-app-text">
            No activity from {formatDate(range.start)} to {formatDate(range.end)}
          </p>
          <p className="mt-0.5 text-sm text-app-text-muted">
            {paused
              ? `This ${noun} is paused in Google Ads, so it had no impressions or spend.`
              : `This ${noun} had no impressions, clicks or spend in these dates.`}{" "}
            {lastActivity
              ? `Its last activity was on ${formatDate(lastActivity)}: pick a range that includes it.`
              : `No activity has been synced for this ${noun} yet${noun === "account" || noun === "campaign" ? "" : " (ad group and ad numbers come from a fresh sync)"}.`}
            {lastSync && ` Last synced ${timeAgo(lastSync)}.`}
          </p>
        </div>
      </div>
      <Button variant="secondary" icon={RefreshCw} loading={syncing} onClick={onSync} className="shrink-0">
        Check Google Ads
      </Button>
    </div>
  </Card>
);

const GoogleAdsInsights = () => {
  const ads = useGoogleAds();
  const { selection, select, summary, campaigns, adGroups, target } = ads;
  // changing Google Ads: owners and admins, when Google allows it for this account
  const accountId = selection.account && selection.account !== ALL ? selection.account : null;
  const manage = useAdsManage(accountId);
  const [creating, setCreating] = useState(false);
  const [tab, setTab] = useState("items");
  const skipInsights = { skip: !ads.connected };
  const overview = useAdsInsights("overview", selection, ads.range, skipInsights);
  // for the conversions card and the suggestions (the same requests the tabs make)
  const conversionActions = useAdsInsights("conversionAction", selection, ads.range, skipInsights);
  const keywordReport = useAdsInsights("keyword", selection, ads.range, skipInsights);
  const searchTermReport = useAdsInsights("searchTerm", selection, ads.range, skipInsights);
  const openTab = (value) => {
    setTab(value);
    document.getElementById("ads-reports")?.scrollIntoView({ behavior: "smooth", block: "start" });
  };
  const website = useSelector((state) => {
    const domain = state.userProfile.user?.Profile?.domain;
    return domain ? (String(domain).startsWith("http") ? domain : `https://${domain}`) : "";
  });

  // names and paused state of what is selected, for the breadcrumb
  const steps = useMemo(() => {
    const account = ads.accounts.data?.find(
      (a) => (a.clientCustomerId || a.googleAccountId) === selection.account,
    );
    const campaign = campaigns.data?.find((c) => c.campaignId === selection.campaign);
    const adGroup = adGroups.data?.find((g) => g.adGroupId === selection.adGroup);
    const ad = ads.ads.data?.find((a) => a.adId === selection.ad);
    const list = [
      {
        key: "account",
        label: account?.accountName || "All campaigns",
        onClick: () => select.account(selection.account),
      },
    ];
    if (selection.campaign !== ALL)
      list.push({
        key: "campaign",
        label: campaign?.name || "Campaign",
        paused: campaign?.paused,
        onClick: () => select.campaign(selection.campaign),
      });
    if (selection.adGroup !== ALL)
      list.push({
        key: "adGroup",
        label: adGroup?.name || "Ad group",
        paused: adGroup?.paused,
        onClick: () => select.adGroup(selection.adGroup),
      });
    if (selection.ad !== ALL)
      list.push({
        key: "ad",
        label: ad?.finalUrls?.[0] || "Ad",
        paused: ad?.paused,
      });
    return list;
  }, [selection, select, ads.accounts.data, campaigns.data, adGroups.data, ads.ads.data]);

  const adStats = useMemo(
    () =>
      new Map(
        ads.breakdown.level === "ad"
          ? ads.breakdown.rows.map((r) => [r.id, r])
          : [],
      ),
    [ads.breakdown.level, ads.breakdown.rows],
  );

  if (ads.checkingConnection) {
    return (
      <PageShell title={TITLE} description={DESCRIPTION}>
        <MetricsSkeleton />
      </PageShell>
    );
  }

  // no Google Ads account is linked to this hotel yet: show how to connect, not an error
  if (!ads.connected) {
    return (
      <PageShell title={TITLE} description={DESCRIPTION}>
        <NotConnected />
      </PageShell>
    );
  }

  const syncButton = (label = "Sync now") => (
    <Button icon={RefreshCw} loading={ads.syncing} onClick={ads.sync}>
      {ads.syncing ? "Syncing…" : label}
    </Button>
  );

  const noAccounts = ads.accounts.isSuccess && !ads.accounts.data?.length;
  const { totals, derived = {}, series = [] } = summary.data || {};
  const loadingMetrics = summary.isLoading || (summary.isFetching && !hasMetrics(totals));
  const selectedStep = steps.at(-1);
  const noun = { account: "account", campaign: "campaign", adgroup: "ad group", ad: "ad" }[
    target.level
  ];

  const metrics = () => {
    if (ads.accounts.isLoading || !selection.account || loadingMetrics) return <MetricsSkeleton />;
    if (summary.isError) {
      return (
        <ErrorState message="Couldn't load the performance data." onRetry={summary.refetch} />
      );
    }
    if (!hasMetrics(totals)) {
      return (
        <NoActivity
          range={ads.range}
          paused={selectedStep?.paused}
          noun={noun}
          lastActivity={summary.data?.lastActivity}
          lastSync={ads.lastSync}
          onSync={ads.sync}
          syncing={ads.syncing}
        />
      );
    }
    const suggestions = buildSuggestions({
      totals,
      derived,
      overview: overview.data,
      items: ads.breakdown.rows,
      itemNoun: { campaign: "campaign", adgroup: "ad group", ad: "ad" }[ads.breakdown.level],
      keywords: keywordReport.data?.rows || [],
      searchTerms: searchTermReport.data?.rows || [],
    });
    // top: the numbers and what to do; then results and reach; then the trend and the split
    return (
      <div className={`space-y-4 transition-opacity ${summary.isFetching ? "opacity-60" : ""}`}>
        <KpiGrid totals={totals} derived={derived} previous={ads.previous.data} />
        <SuggestionsCard suggestions={suggestions} onOpen={openTab} />
        <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
          <div className="xl:col-span-2">
            <ConversionsCard
              totals={totals}
              derived={derived}
              actions={conversionActions}
              items={ads.breakdown.rows}
              itemNoun={{ campaign: "campaign", adgroup: "ad group", ad: "ad" }[ads.breakdown.level]}
              onOpenReport={() => openTab("conversions")}
            />
          </div>
          <VisibilityCard query={overview} wholeCampaign={overview.wholeCampaign} />
        </div>
        <PerformanceChart
          series={series}
          previousSeries={ads.previous.data?.series || []}
          range={ads.range}
        />
        <BreakdownCards totals={totals} derived={derived} devices={ads.devices.data || []} />
      </div>
    );
  };

  const selectedCampaign =
    selection.campaign !== ALL ? campaigns.data?.find((c) => c.campaignId === selection.campaign) : null;
  const selectedAdGroup =
    selection.adGroup !== ALL ? adGroups.data?.find((g) => g.adGroupId === selection.adGroup) : null;
  const reportProps = { selection, range: ads.range, onSync: ads.sync, syncing: ads.syncing };
  const reports = {
    keywords: <KeywordsReport {...reportProps} />,
    searchTerms: <SearchTermsReport {...reportProps} />,
    locations: <LocationsReport {...reportProps} />,
    demographics: <DemographicsReport {...reportProps} />,
    time: <TimeReport {...reportProps} />,
    networks: <NetworksReport {...reportProps} />,
    conversions: <ConversionsReport {...reportProps} format={formatCurrency} />,
  };
  const tabs = REPORT_TABS.map((t) =>
    t.value === "items" ? { ...t, label: ITEMS_LABEL[ads.breakdown.level] || t.label } : t,
  );

  // for the new campaign dialog: what already converted, and today's spend per day
  const rangeDays = Math.max(1, Math.round((new Date(ads.range.end) - new Date(ads.range.start)) / 86_400_000) + 1);
  const campaignIdeas = {
    dailySpend: totals?.cost ? totals.cost / rangeDays : 0,
    keywords: [
      ...new Set(
        [...(searchTermReport.data?.rows || []), ...(keywordReport.data?.rows || [])]
          .filter((r) => r.conversions > 0 && r.label)
          .sort((a, b) => b.conversions - a.conversions)
          .map((r) => r.label.toLowerCase()),
      ),
    ],
  };

  const syncedLine = ads.lastSync
    ? `Synced ${timeAgo(ads.lastSync)} · updates by itself when you open this page (every 6 hours at most)`
    : "Not synced yet · a sync pulls the last 90 days";

  return (
    <PageShell
      title={TITLE}
      description={DESCRIPTION}
      actions={
        <>
          <DateRangePicker value={ads.range} onChange={ads.setRange} />
          <CurrencySwitcher />
          {!noAccounts && syncButton()}
          {!noAccounts && <ServiceReportButton part="googleAds" />}
          {manage.canManage && (
            <Button icon={Plus} onClick={() => setCreating(true)}>
              New campaign
            </Button>
          )}
        </>
      }
    >
      {ads.syncing ? (
        <div className="anim-enter flex items-center gap-2 rounded-xl border border-blue-500/30! bg-blue-500/5 px-4 py-3 text-sm text-blue-700 dark:text-blue-300">
          <Icon icon={Loader2} className="animate-spin" />
          Getting the latest numbers from Google Ads. This can take a minute; you can keep using the page.
        </div>
      ) : (
        <p className="-mt-2 text-xs text-app-text-muted">{syncedLine}</p>
      )}

      {ads.accounts.isError && ads.accounts.error?.status !== 404 ? (
        <ErrorState message="Couldn't load your Google Ads accounts." onRetry={ads.accounts.refetch} />
      ) : noAccounts ? (
        <Card>
          <EmptyState
            icon={CloudDownload}
            title="No Google Ads accounts yet"
            description="Sync once to pull your accounts and their last 90 days from Google Ads."
            action={syncButton("Sync accounts")}
          />
        </Card>
      ) : (
        <>
          <Card className="space-y-4">
            <AdsFilters
              selection={selection}
              select={select}
              accounts={ads.accounts}
              campaigns={campaigns}
              adGroups={adGroups}
              ads={ads.ads}
            />
            {selection.account && (
              <div className="border-t border-app-border! pt-3">
                <ScopeBar steps={steps} />
              </div>
            )}
          </Card>

          {/* an admin who cannot change this account: say why (Google's answer) */}
          {manage.isAdmin && !manage.canManage && manage.reason && (
            <div className="flex items-start gap-2 rounded-xl border border-amber-500/40! bg-amber-500/5 px-4 py-3 text-sm text-amber-800 dark:text-amber-200">
              <Icon icon={ShieldAlert} className="mt-0.5 shrink-0" />
              <span>
                Changes from the dashboard are off for this account: {manage.reason}
              </span>
            </div>
          )}

          {selectedCampaign && <CampaignFacts campaign={selectedCampaign} adGroup={selectedAdGroup} />}

          {metrics()}

          {selection.account && (
            <div id="ads-reports" className="scroll-mt-4 space-y-3">
              <ScopeSwitcher
                selection={selection}
                select={select}
                campaigns={campaigns}
                adGroups={adGroups}
                ads={ads.ads}
                tabs={tabs}
                tab={tab}
                onTab={setTab}
              />
            </div>
          )}

          {selection.account && tab !== "items" && (
            <Card
              title={tabs.find((t) => t.value === tab)?.label}
              description={`${formatDate(ads.range.start)} – ${formatDate(ads.range.end)} · ${selectedStep?.label || ""}`}
            >
              {reports[tab]}
            </Card>
          )}

          {selection.account && tab === "items" && (
            <BreakdownTable
              key={ads.breakdown.level}
              breakdown={ads.breakdown}
              scopeName={
                ads.breakdown.level === "campaign" ? null : steps.find((s) =>
                  ads.breakdown.level === "adgroup" ? s.key === "campaign" : s.key === "adGroup",
                )?.label
              }
              selectedId={selection.ad !== ALL ? selection.ad : undefined}
              onOpen={ads.drillInto}
              onSync={ads.sync}
              syncing={ads.syncing}
              manage={{
                canManage: manage.canManage,
                busyId: manage.busyId,
                onToggle: (row) => manage.toggle(ads.breakdown.level, row),
                onBudget: manage.setBudgetFor,
              }}
            />
          )}

          {tab === "items" && selection.adGroup !== ALL && (
            <AdPreviews
              ads={ads.ads.data || []}
              statsById={adStats}
              selectedAd={selection.ad !== ALL ? selection.ad : null}
              onSelect={select.ad}
            />
          )}

          {manage.isAdmin && accountId && <ChangesCard accountId={accountId} />}
        </>
      )}

      <BudgetDialog
        key={manage.budgetFor?.id || "none"}
        campaign={manage.budgetFor}
        saving={manage.savingBudget}
        onSave={manage.saveBudget}
        onClose={() => manage.setBudgetFor(null)}
      />
      <CreateCampaignDialog
        open={creating}
        accountId={accountId}
        website={website}
        ideas={campaignIdeas}
        onClose={() => setCreating(false)}
      />
    </PageShell>
  );
};

export default GoogleAdsInsights;
