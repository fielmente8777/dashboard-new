import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { setAnalyticsRange } from "../../../components/Analytics/analyticsRange";
import DateRangePicker from "../../../components/ui/DateRangePicker";
import Notice from "../../../components/ui/Notice";
import StatCard from "../../../components/ui/StatCard";
import { ErrorState, Skeleton } from "../../../components/ui/States";
import { getApiErrorMessage } from "../../../redux/api/baseApi";
import { PAGES, dashboardPath } from "../../../routes/paths";
import { formatRange, presetRange } from "../../../utils/datePresets";
import CampaignsCard from "../../ShopSales/components/CampaignsCard";
import ProductsCard from "../../ShopSales/components/ProductsCard";
import SalesChart from "../../ShopSales/components/SalesChart";
import SourcesCard from "../../ShopSales/components/SourcesCard";
import { count, money } from "../../ShopSales/shopFormat";
import { allCampaigns, chartRows, growth, times, trendOf } from "../../ShopSales/shopMath";
import AdsTable from "./AdsTable";
import SearchCard from "./SearchCard";
import { useOverview } from "./useOverview";
import WebsiteCard from "./WebsiteCard";

// the dates stay picked while the hotel looks at other pages
let picked = null;

const compared = (now, before) => {
  const change = growth(now, before);
  return change === undefined ? {} : { ...trendOf(change), caption: "vs period before" };
};

const Tile = ({ to, loading, ...stat }) =>
  loading ? (
    <Skeleton className="h-28" />
  ) : (
    <Link to={dashboardPath(to)} className="block h-full rounded-xl transition [&>div]:h-full hover:ring-1 hover:ring-blue-500 focus-visible:outline-2 focus-visible:outline-app-focus">
      <StatCard {...stat} />
    </Link>
  );

const Tiles = ({ o }) => {
  const { sales, ads, importing } = o;
  const waiting = o.metaLoading ? "Google only, Meta is loading" : o.metaFailed ? "Google only, Meta did not answer" : null;
  const spendChange = growth(ads.spend, ads.previousSpend);
  const shopLoading = o.connection.isLoading || (o.shop && !sales && !o.summary.isError);
  const before = importing ? null : sales?.previous;
  return (
    <div className="anim-stagger grid grid-cols-2 gap-3 lg:grid-cols-3 xl:grid-cols-6">
      {(shopLoading || sales) && (
        <>
          <Tile to={PAGES.SHOP_SALES} loading={shopLoading} label="Shop sales" value={money(sales?.totals.sales, sales?.currency)} {...compared(sales?.totals.sales, before?.sales)} />
          <Tile to={PAGES.SHOP_SALES} loading={shopLoading} label="Shop orders" value={count(sales?.totals.orders)} {...compared(sales?.totals.orders, before?.orders)} />
        </>
      )}
      <Tile
        to={o.shop ? PAGES.SHOP_SALES : PAGES.GOOGLE_ADS_INSIGHTS}
        loading={o.adsLoading}
        label="Ad spend"
        value={ads.connected && ads.spend != null ? money(ads.spend, sales?.currency || o.google?.currency || o.meta?.currency) : "—"}
        // more or less spend is neither good nor bad
        caption={
          waiting ||
          (ads.mixed ? "Accounts use different currencies" : spendChange === undefined ? "Google and Meta" : `${spendChange > 0 ? "+" : ""}${spendChange}% vs period before`)
        }
      />
      {(shopLoading || sales) && (
        <Tile
          to={PAGES.SHOP_SALES}
          loading={shopLoading || o.adsLoading}
          label="Return on ads"
          value={importing ? "—" : times(ads.roas)}
          caption={importing ? "When all orders are in" : waiting || `${money(ads.sales, sales?.currency)} shop sales from ads`}
        />
      )}
      <Tile
        to={PAGES.INSIGHTS_GOOGLE_ANALYTICS}
        loading={o.website.loading}
        label="Website visits"
        value={o.website.now ? count(o.website.now.visits) : "—"}
        {...(o.website.now ? compared(o.website.now.visits, o.website.before?.visits) : { caption: o.website.failed ? "Analytics not connected" : "No visits" })}
      />
      <Tile
        to={PAGES.INSIGHTS_GOOGLE_CONSOLE}
        loading={o.search.loading}
        label="Search clicks"
        value={o.search.now ? count(o.search.now.clicks) : "—"}
        {...(o.search.now ? compared(o.search.now.clicks, o.search.before?.clicks) : { caption: o.search.failed ? "Search Console not connected" : "No clicks" })}
      />
    </div>
  );
};

// The hotel's whole picture for the dates picked: the shop's sales and where they came from,
// Google and Meta ads, website visitors and Google searches. The tabs below the overview follow
// the same dates. Which hotels see it: config/homeOverview.js.
const PerformanceOverview = ({ hid }) => {
  const [range, setRange] = useState(() => picked || presetRange("last30"));
  const o = useOverview({ hid, range });
  const { sales, shopMeta, importing } = o;

  useEffect(() => {
    picked = range;
    setAnalyticsRange(range);
  }, [range]);

  const rows = useMemo(() => (sales ? chartRows(sales.timeline, sales.google, shopMeta) : []), [sales, shopMeta]);
  const campaigns = useMemo(() => allCampaigns(sales?.google, shopMeta), [sales, shopMeta]);

  return (
    <section aria-label="Performance" className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-base font-semibold text-app-text">Performance</h2>
          <p className="text-xs text-app-text-muted">
            Compared with {formatRange(o.before)}
            {o.googleSyncing && " · getting the latest Google Ads numbers…"}
          </p>
        </div>
        <DateRangePicker value={range} onChange={(next) => next && setRange(next)} className="w-full sm:w-64" />
      </div>

      {importing && (
        <Notice title="Older shop orders are still arriving">
          {count(o.shop.orders)} orders saved so far, oldest first. The shop numbers grow until this is done.
        </Notice>
      )}
      <Tiles o={o} />
      {o.shop && o.summary.isError && !o.summary.isFetching && (
        <ErrorState message={getApiErrorMessage(o.summary.error, "The shop's sales could not be loaded.")} onRetry={o.summary.refetch} />
      )}

      {sales && (
        <div className="grid grid-cols-1 items-start gap-4 xl:grid-cols-3">
          <div className="min-w-0 xl:col-span-2">
            <SalesChart rows={rows} unit={sales.unit} currency={sales.currency} waitingForMeta={o.metaLoading} />
          </div>
          <SourcesCard channels={sales.channels} totals={sales.totals} currency={sales.currency} />
        </div>
      )}

      <AdsTable
        rows={o.rows}
        shopCurrency={sales?.currency}
        importing={importing}
        loading={o.adsLoading || o.metaLoading}
        metaLoading={o.metaLoading}
        metaFailed={o.metaFailed}
        onRetryMeta={o.retryMeta}
      />
      {sales && (
        <CampaignsCard campaigns={campaigns} shopCurrency={sales.currency} waitingForMeta={o.metaLoading} importing={importing} show={6} />
      )}

      <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-2">
        <WebsiteCard hid={hid} range={range} />
        <SearchCard search={o.search} />
      </div>
      {sales && <ProductsCard products={sales.products} currency={sales.currency} />}
    </section>
  );
};

export default PerformanceOverview;
