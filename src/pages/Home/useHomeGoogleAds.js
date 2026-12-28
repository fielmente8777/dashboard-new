import {
  useGetAdsAccountsQuery,
  useGetAdsSummaryQuery,
  useGetGoogleAdsStatusQuery,
} from "../../redux/api/googleAdsApi";
import { previousRange } from "../GoogleAdsInsights/googleAdsUtils";

// The home page's Google Ads numbers: the first linked account (as the Google Ads page opens
// on), for the home page's dates and the same number of days before. The top row and the
// Google Ads tab both call it; the same requests are sent once.
export const useHomeGoogleAds = ({ start, end }) => {
  const status = useGetGoogleAdsStatusQuery();
  const connected = Boolean(status.data?.connected);
  const accounts = useGetAdsAccountsQuery(undefined, { skip: !connected });
  const account = accounts.data?.[0] || null;
  const entityId = account ? account.clientCustomerId || account.googleAccountId : "";

  const range = { start, end };
  const options = { skip: !entityId };
  const summary = useGetAdsSummaryQuery({ entityId, level: "account", range }, options);
  const previous = useGetAdsSummaryQuery(
    { entityId, level: "account", range: previousRange(range) },
    options,
  );

  return {
    connected,
    account,
    entityId,
    accountCount: accounts.data?.length || 0,
    loading:
      status.isLoading ||
      (connected && (accounts.isLoading || accounts.isUninitialized)) ||
      (Boolean(entityId) && summary.isLoading),
    summary,
    previous,
  };
};
