import { useGetAdsInsightsQuery } from "../../../redux/api/googleAdsApi";
import { ALL, resolveInsightTarget } from "../googleAdsUtils";

// One of Google Ads' other reports (keywords, search terms, places …) for
// what is selected on the page. Reports Google gives per campaign only are
// read for the campaign when an ad group is selected (`wholeCampaign`).
export const useAdsInsights = (view, selection, range, { skip = false } = {}) => {
  const target = resolveInsightTarget(view, selection);
  const query = useGetAdsInsightsQuery(
    { view, ...target, range },
    { skip: skip || !selection.account || !target.entityId },
  );
  return {
    ...query,
    target,
    wholeCampaign: selection.adGroup !== ALL && target.level === "campaign",
    // false: this report was never fetched for the account (the next sync does it)
    synced: query.data?.synced !== false,
  };
};
