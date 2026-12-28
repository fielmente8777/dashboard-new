import { useSelector } from "react-redux";
import { Link } from "react-router-dom";
import { ArrowRight, Megaphone, PieChart as PieChartIcon, PlugZap } from "lucide-react";
import DonutChart from "../../components/Charts/DonutChart";
import UiCard from "../../components/ui/Card";
import Icon from "../../components/ui/Icon";
import ProgressList from "../../components/ui/ProgressList";
import { EmptyState, ErrorState, Skeleton } from "../../components/ui/States";
import GoogleAnalyticsChart from "../../components/Analytics/GoogleAnalyticsChart";
import TrafficSources from "../../components/Analytics/TrafficSources";
import SearchConsoleQueries from "../../components/SearchConsoleQueries";
import PerformancePanel from "../../components/Email/PerformancePanel";
import StatCard from "../../components/ui/StatCard";
import { getApiErrorMessage } from "../../redux/api/baseApi";
import { selectHid } from "../../redux/slice/UserSlice";
import { PAGES, dashboardPath } from "../../routes/paths";
import LiveStatus from "../Meta/components/live/LiveStatus";
import { OrganicStrip, SpendChart } from "../Meta/components/live/MetaOverviewTab";
import { metaCards } from "../Meta/components/live/metaCards";
import useMetaLive from "../Meta/components/live/useMetaLive";
import CallsAnalytics from "../Calls/CallsAnalytics";
import KpiGrid from "../GoogleAdsInsights/components/KpiGrid";
import PerformanceChart from "../GoogleAdsInsights/components/PerformanceChart";
import AdsConversionSources from "./AdsConversionSources";
import { useHomeGoogleAds } from "./useHomeGoogleAds";

// The home page's sections, one under the other, each a short summary for the page's dates.
// The full detail is on each app's own page (the "Open …" link in the section's heading).

export const PageLink = ({ page, children }) => (
  <Link
    to={dashboardPath(page)}
    className="flex shrink-0 items-center gap-1 text-sm font-medium text-blue-600 hover:underline dark:text-blue-400"
  >
    {children} <Icon icon={ArrowRight} size="sm" />
  </Link>
);

// One section: its heading, the link to the full page, then its summary.
export const HomeSection = ({ title, description, page, linkLabel, children }) => (
  <section aria-label={title} className="space-y-3">
    <div className="flex flex-wrap items-end justify-between gap-2 border-b border-app-border! pb-2">
      <div className="min-w-0">
        <h2 className="text-base font-semibold text-app-text">{title}</h2>
        {description && <p className="truncate text-xs text-app-text-muted">{description}</p>}
      </div>
      {page && <PageLink page={page}>{linkLabel}</PageLink>}
    </div>
    {children}
  </section>
);

// an app the section needs is not connected
export const NotConnected = ({ app }) => (
  <EmptyState
    icon={PlugZap}
    title={`${app} is not connected`}
    description="Connect it to see its numbers here."
    action={<PageLink page={PAGES.INTEGRATION}>Open Integrations</PageLink>}
  />
);

export const LeadsBlock = ({ sourceItems, stageItems, rangeLabel }) => (
  <div className="anim-stagger grid grid-cols-1 gap-4 lg:grid-cols-2">
    <UiCard title="Where leads come from" description={`${rangeLabel}, by source`}>
      {sourceItems.length ? (
        <div className="max-h-80 overflow-y-auto pr-1">
          <ProgressList showShare items={sourceItems} />
        </div>
      ) : (
        <EmptyState icon={PieChartIcon} title="No leads in these dates" />
      )}
    </UiCard>

    <UiCard title="Pipeline stages" description={`${rangeLabel}, by stage`}>
      {stageItems.length ? (
        <div className="grid grid-cols-1 items-center gap-5 sm:grid-cols-2">
          <DonutChart
            data={stageItems.map(({ label, value, color }) => ({ name: label, value, color }))}
            centerLabel="Leads"
            unit="leads"
          />
          <div className="max-h-72 overflow-y-auto pr-1">
            <ProgressList
              showShare
              total={stageItems.reduce((sum, item) => sum + item.value, 0)}
              items={stageItems}
            />
          </div>
        </div>
      ) : (
        <EmptyState icon={PieChartIcon} title="No leads in these dates" />
      )}
    </UiCard>
  </div>
);

// `isHeadline`: its four numbers are already the page's top row, so they are not repeated here
export const GoogleAdsBlock = ({ range, isHeadline }) => {
  const ads = useHomeGoogleAds(range);

  if (ads.loading) return <Skeleton className="h-96" />;
  if (!ads.connected) return <NotConnected app="Google Ads" />;
  if (!ads.account) {
    return <EmptyState icon={Megaphone} title="No Google Ads account is linked yet" />;
  }
  if (ads.summary.isError) {
    return <ErrorState message="Could not load the Google Ads numbers." onRetry={ads.summary.refetch} />;
  }

  const { totals = {}, derived = {}, series = [] } = ads.summary.data || {};
  const name = ads.account.accountName || ads.account.clientCustomerId;
  return (
    <div className="space-y-4">
      <p className="truncate text-sm text-app-text-muted">
        {name}
        {ads.accountCount > 1 && ` · first of ${ads.accountCount} accounts`}
      </p>
      <KpiGrid totals={totals} derived={derived} previous={ads.previous.data} showHeadline={!isHeadline} />
      <PerformanceChart series={series} previousSeries={ads.previous.data?.series || []} range={range} />
      <AdsConversionSources entityId={ads.entityId} range={range} />
    </div>
  );
};

// the chart and where visitors came from; pages, devices and countries are on the full page
export const WebsiteBlock = () => (
  <div className="space-y-4">
    <GoogleAnalyticsChart showDatePicker={false} />
    <TrafficSources />
  </div>
);

export const SearchConsoleBlock = () => <SearchConsoleQueries />;

export const EmailBlock = ({ range }) => <PerformancePanel dates={range} />;

export const CallsBlock = ({ range }) => <CallsAnalytics dateRange={range} compact />;

// Meta: the live snapshot gian keeps (the same as the Meta page's Overview), for the page's dates.
export const MetaBlock = ({ range, isHeadline }) => {
  const hid = useSelector(selectHid);
  const live = useMetaLive({ hid, since: range.start, until: range.end });

  if (live.error?.status === 404) return <NotConnected app="Your Facebook page" />;
  if (live.isError && !live.data) {
    return (
      <ErrorState
        message={getApiErrorMessage(live.error, "Could not read Meta. Try again in a minute.")}
        onRetry={live.refetch}
      />
    );
  }
  if (!live.data) {
    return (
      <div className="space-y-3">
        <p className="text-sm text-app-text-muted">
          Reading your ads, page and Instagram from Meta. The first time for these dates can take up to a minute.
        </p>
        <Skeleton className="h-72" />
      </div>
    );
  }

  const { snapshot } = live.data;
  const cards = metaCards(snapshot).slice(0, 4);
  return (
    <div className="space-y-4">
      <LiveStatus live={live} />
      {!isHeadline && cards.length > 0 && (
        <div className="anim-stagger grid grid-cols-2 gap-3 xl:grid-cols-4">
          {cards.map(({ label, ...card }) => (
            <StatCard key={label} label={label} {...card} />
          ))}
        </div>
      )}
      {snapshot.ads ? (
        <SpendChart ads={snapshot.ads} />
      ) : (
        <EmptyState icon={Megaphone} title="No ads in these dates" description="The page and Instagram numbers are below." />
      )}
      <OrganicStrip facebook={snapshot.facebook} instagram={snapshot.instagram} />
    </div>
  );
};
