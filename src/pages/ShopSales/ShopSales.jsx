import { Plug, ShoppingBag } from "lucide-react";
import { useMemo, useState } from "react";
import { useSelector } from "react-redux";
import { useNavigate } from "react-router-dom";
import Button from "../../components/ui/Button";
import Card from "../../components/ui/Card";
import DateRangePicker from "../../components/ui/DateRangePicker";
import Notice from "../../components/ui/Notice";
import PageShell from "../../components/ui/PageShell";
import StatCard from "../../components/ui/StatCard";
import { EmptyState, ErrorState, Skeleton } from "../../components/ui/States";
import { getApiErrorMessage } from "../../redux/api/baseApi";
import { selectHid } from "../../redux/slice/UserSlice";
import { integrationPath } from "../../routes/paths";
import { presetRange } from "../../utils/datePresets";
import { isViewerSession } from "../../utils/session";
import AdsCards from "./components/AdsCards";
import CampaignsCard from "./components/CampaignsCard";
import OrdersCard from "./components/OrdersCard";
import ProductsCard from "./components/ProductsCard";
import SalesChart from "./components/SalesChart";
import ShopStatus from "./components/ShopStatus";
import SourcesCard from "./components/SourcesCard";
import { count, money } from "./shopFormat";
import { adsTogether, allCampaigns, chartRows, growth, times, trendOf } from "./shopMath";
import { useShopSales } from "./useShopSales";

const TITLE = "Shop sales";
const DESCRIPTION = "What your online shop sells, next to what you spend on Google and Meta ads.";

const NotConnected = ({ canManage }) => {
  const navigate = useNavigate();
  return (
    <Card>
      <EmptyState
        icon={ShoppingBag}
        title="Connect your WooCommerce shop"
        description="See its sales, best sellers and where orders come from here, next to your Google and Meta ad spend."
        action={
          canManage && !isViewerSession() ? (
            <Button icon={Plug} onClick={() => navigate(integrationPath("woocommerce"))}>
              Go to Integrations
            </Button>
          ) : (
            <p className="text-xs text-app-text-muted">Ask the account owner to connect it under Integrations.</p>
          )
        }
      />
    </Card>
  );
};

const Loading = () => (
  <>
    <div className="grid grid-cols-2 gap-3 xl:grid-cols-5">
      {Array.from({ length: 5 }, (_, i) => (
        <Skeleton key={i} className="h-28" />
      ))}
    </div>
    <Skeleton className="h-80" />
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
      <Skeleton className="h-56" />
      <Skeleton className="h-56" />
    </div>
  </>
);

// `importing`: older orders are still arriving, so comparing or dividing would mislead
const Headline = ({ data, ads, metaLoading, metaFailed, importing }) => {
  const { totals, previous, currency } = data;
  const vs = previous ? { caption: "vs period before" } : {};
  const compared = (value) => (value === undefined || importing ? {} : { ...trendOf(value), ...vs });
  const waiting = metaLoading ? "Google only, Meta is loading" : metaFailed ? "Google only, Meta did not answer" : null;
  const previousRoas = ads.previousSpend && previous ? previous.adSales / ads.previousSpend : null;
  return (
    <div className="anim-stagger grid grid-cols-2 gap-3 xl:grid-cols-5">
      <StatCard label="Shop sales" value={money(totals.sales, currency)} {...compared(growth(totals.sales, previous?.sales))} />
      <StatCard label="Orders" value={count(totals.orders)} {...compared(growth(totals.orders, previous?.orders))} />
      <StatCard label="Average order" value={money(totals.average, currency)} {...compared(growth(totals.average, previous?.average))} />
      <StatCard
        label="Ad spend"
        value={ads.connected ? money(ads.spend, currency) : "—"}
        {...(waiting
          ? { caption: waiting }
          : ads.mixed
            ? { caption: "Accounts use different currencies" }
            : !ads.connected
              ? { caption: "No ad account connected" }
              : // more or less spend is neither good nor bad
                { caption: growth(ads.spend, ads.previousSpend) === undefined ? "Google and Meta" : `${growth(ads.spend, ads.previousSpend) > 0 ? "+" : ""}${growth(ads.spend, ads.previousSpend)}% vs period before` })}
      />
      <div className="col-span-2 xl:col-span-1" title="Shop sales recorded from ads ÷ ad spend">
        <StatCard
          label="Return on ad spend"
          value={importing ? "—" : times(ads.roas)}
          {...(importing
            ? { caption: "When all orders are in" }
            : !waiting && previousRoas && ads.roas != null
            ? compared(growth(ads.roas, previousRoas))
            : { caption: waiting || (ads.connected ? `${money(ads.sales, currency)} sales from ads` : "Connect Google Ads or Meta") })}
        />
      </div>
    </div>
  );
};

const ShopSales = () => {
  const hid = useSelector(selectHid);
  const [range, setRange] = useState(() => presetRange("last30"));
  const { connection, shop, summary, meta, googleSyncing } = useShopSales({ hid, range });
  const data = summary.data;
  const metaData = meta.currentData;
  const importing = Boolean(shop && !shop.history.done);
  const metaLoading = !metaData && !meta.isError;

  const ads = adsTogether([data?.google, metaData], data?.currency);
  const rows = useMemo(() => (data ? chartRows(data.timeline, data.google, metaData) : []), [data, metaData]);
  const campaigns = useMemo(() => allCampaigns(data?.google, metaData), [data, metaData]);
  // Google orders carry the campaign's id: show its name
  const campaignNames = useMemo(() => new Map(campaigns.filter((c) => c.id).map((c) => [c.id, c.name])), [campaigns]);

  const body = () => {
    if (connection.isError && !connection.currentData) {
      return (
        <ErrorState
          message={getApiErrorMessage(connection.error, "Shop sales could not be loaded.")}
          onRetry={connection.refetch}
        />
      );
    }
    if (!connection.currentData) return <Loading />;
    if (!shop) return <NotConnected canManage={connection.currentData.canManage} />;

    const numbers = () => {
      if (summary.isError && !summary.isFetching) {
        return <ErrorState message={getApiErrorMessage(summary.error, "The sales could not be loaded.")} onRetry={summary.refetch} />;
      }
      if (!data) return <Loading />;
      return (
        <div className={`space-y-4 transition-opacity ${summary.isFetching ? "opacity-60" : ""}`}>
          <Headline data={data} ads={ads} metaLoading={metaLoading} metaFailed={!metaData && meta.isError} importing={importing} />
          {data.otherCurrencies.length > 0 && (
            <Notice>
              {data.otherCurrencies.map((c) => `${count(c.orders)} order${c.orders === 1 ? "" : "s"} (${money(c.sales, c.currency)})`).join(", ")}{" "}
              in another currency {data.otherCurrencies.length === 1 && data.otherCurrencies[0].orders === 1 ? "is" : "are"} not in these totals.
            </Notice>
          )}
          <SalesChart rows={rows} unit={data.unit} currency={data.currency} waitingForMeta={metaLoading} />
          <AdsCards google={data.google} meta={meta} shopCurrency={data.currency} importing={importing} />
          <CampaignsCard campaigns={campaigns} shopCurrency={data.currency} waitingForMeta={metaLoading} importing={importing} />
          <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-2">
            <SourcesCard channels={data.channels} totals={data.totals} currency={data.currency} />
            <ProductsCard products={data.products} currency={data.currency} />
          </div>
          <OrdersCard hid={hid} range={range} channels={data.channels} campaignNames={campaignNames} />
          <p className="text-xs text-app-text-muted">
            Sales are paid orders with tax, less refunds, on the shop&apos;s own calendar days. Room bookings made in a separate
            booking engine are not shop orders and are not counted here.
          </p>
        </div>
      );
    };

    return (
      <>
        <ShopStatus shop={{ ...shop, hid }} canManage={connection.currentData.canManage} refetch={connection.refetch} googleSyncing={googleSyncing} />
        {numbers()}
      </>
    );
  };

  return (
    <PageShell
      title={TITLE}
      description={DESCRIPTION}
      actions={shop && <DateRangePicker value={range} onChange={(next) => next && setRange(next)} className="w-full sm:w-64" />}
    >
      {body()}
    </PageShell>
  );
};

export default ShopSales;
