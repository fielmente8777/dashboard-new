import {
  useGetAnalyticsOverviewQuery,
  useGetSearchQueriesQuery,
} from "../../../redux/api/analyticsApi";
import {
  useGetAdsAccountsQuery,
  useGetAdsSummaryQuery,
  useGetGoogleAdsStatusQuery,
} from "../../../redux/api/googleAdsApi";
import { useGetMetaLiveQuery } from "../../../redux/api/metaReportApi";
import { previousRange } from "../../GoogleAnalytics/analyticsUtils";
import { totalsOf } from "../../SearchConsole/searchConsoleUtils";
import { adsTogether } from "../../ShopSales/shopMath";
import { useShopSales } from "../../ShopSales/useShopSales";
import { adRows, googlePart, metaPart, visitsOf } from "./overviewMath";

// Everything the overview shows for a property and dates. Every request takes the dates, and
// they are the same requests the detail pages make, so both show the same numbers. Meta's first
// read of some dates can take up to a minute: its parts say so while the rest is shown.
export const useOverview = ({ hid, range }) => {
  const dates = { start: range.start, end: range.end };
  const before = previousRange(range);

  const shopSales = useShopSales({ hid, range });
  const { connection, shop, summary, meta: shopMeta } = shopSales;
  const sales = shop ? summary.currentData : undefined;

  const status = useGetGoogleAdsStatusQuery();
  const accounts = useGetAdsAccountsQuery(undefined, { skip: !status.data?.connected });
  const account = accounts.data?.[0];
  const target = { entityId: account?.clientCustomerId || account?.googleAccountId, level: "account" };
  const googleStats = useGetAdsSummaryQuery({ ...target, range: dates }, { skip: !target.entityId });
  const googleBefore = useGetAdsSummaryQuery({ ...target, range: before }, { skip: !target.entityId });

  const live = useGetMetaLiveQuery({ hid, since: range.start, until: range.end }, { skip: !hid });
  const metaAds = live.currentData?.snapshot?.ads;

  const visitsNow = useGetAnalyticsOverviewQuery({ hid, range: dates }, { skip: !hid });
  const visitsBefore = useGetAnalyticsOverviewQuery({ hid, range: before }, { skip: !hid });
  const searchNow = useGetSearchQueriesQuery({ hid, range: dates }, { skip: !hid });
  const searchBefore = useGetSearchQueriesQuery({ hid, range: before }, { skip: !hid });

  const google = googlePart({
    shopPart: sales?.google,
    stats: googleStats.currentData,
    before: googleBefore.currentData,
    currency: account?.currency,
  });
  const meta = metaPart({ shopPart: shop ? shopMeta.currentData : undefined, ads: metaAds });
  // with a shop, Meta's row waits for the orders Meta brought
  const metaLoading = shop ? !shopMeta.currentData && !shopMeta.isError : live.isFetching && !live.currentData;
  const metaFailed = !metaLoading && !meta && (shop ? shopMeta.isError : live.isError && live.error?.status !== 409 && live.error?.status !== 404);

  const queries = searchNow.currentData?.queries;
  return {
    before,
    connection,
    shop,
    importing: Boolean(shop && !shop.history.done),
    sales,
    summary,
    googleSyncing: shopSales.googleSyncing,
    google,
    meta,
    shopMeta: shop ? shopMeta.currentData : undefined,
    metaLoading,
    metaFailed,
    retryMeta: shop ? shopMeta.refetch : live.refetch,
    ads: adsTogether([google, meta], sales?.currency || google?.currency || meta?.currency),
    rows: adRows({ google, meta }),
    adsLoading: status.isLoading || accounts.isLoading || googleStats.isLoading || (shop && summary.isLoading),
    website: { now: visitsOf(visitsNow.currentData?.chartData), before: visitsOf(visitsBefore.currentData?.chartData), loading: visitsNow.isFetching && !visitsNow.currentData, failed: visitsNow.isError },
    search: {
      queries,
      now: queries?.length ? totalsOf(queries) : null,
      before: searchBefore.currentData?.queries?.length ? totalsOf(searchBefore.currentData.queries) : null,
      loading: searchNow.isFetching && !searchNow.currentData,
      failed: searchNow.isError,
    },
  };
};
