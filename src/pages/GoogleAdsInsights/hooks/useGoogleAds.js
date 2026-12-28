import { useEffect, useMemo, useRef, useState } from "react";
import {
  useGetAdsAccountsQuery,
  useGetAdsAdGroupsQuery,
  useGetAdsAdsQuery,
  useGetAdsBreakdownQuery,
  useGetAdsCampaignsQuery,
  useGetAdsDevicesQuery,
  useGetAdsSummaryQuery,
  useGetGoogleAdsStatusQuery,
} from "../../../redux/api/googleAdsApi";
import { useGoogleAdsSync } from "./useGoogleAdsSync";
import { presetRange } from "../../../utils/datePresets";
import {
  ALL,
  previousRange,
  resolveBreakdown,
  resolveTarget,
  setAccountCurrency,
} from "../googleAdsUtils";

const NO_METRICS = {
  impressions: 0,
  clicks: 0,
  cost: 0,
  conversions: 0,
  conversionsValue: 0,
  ctr: 0,
  averageCpc: 0,
  costPerConversion: 0,
  roas: 0,
  conversionRate: 0,
};

// the name and id of each kind of item, as gian returns them
const ENTITY = {
  campaign: (c) => ({ id: c.campaignId, name: c.name || c.campaignId }),
  adgroup: (g) => ({ id: g.adGroupId, name: g.name || g.adGroupId }),
  ad: (a) => ({
    id: a.adId,
    name:
      (a.headlines || []).map((h) => h?.text || h).filter(Boolean)[0] ||
      a.finalUrls?.[0] ||
      a.adId,
    url: a.finalUrls?.[0],
  }),
};

// Every item of the level (also the ones with no activity), with its numbers
// for the date range; most spend first.
const tableRows = (level, items, metrics) => {
  const byId = new Map((metrics || []).map((m) => [String(m.id), m]));
  const rows = (items || []).map((item) => {
    const { id, name, url } = ENTITY[level](item);
    return {
      id: String(id),
      name,
      url,
      paused: Boolean(item.paused),
      // a campaign's daily budget (in the account's currency)
      budget: level === "campaign" ? Number(item.budget) || null : null,
      channelType: item.channelType || null,
      biddingStrategy: item.biddingStrategy || null,
      primaryStatus: item.primaryStatus || null,
      optimizationScore: item.optimizationScore ?? null,
      cpcBid: level === "adgroup" ? Number(item.cpcBid) || null : null,
      adType: item.adType || null,
      ...NO_METRICS,
      ...byId.get(String(id)),
    };
  }).map((row) => ({
    ...row,
    conversionRate: row.clicks > 0 ? row.conversions / row.clicks : 0,
  }));
  return rows.sort(
    (a, b) => b.cost - a.cost || b.clicks - a.clicks || b.impressions - a.impressions,
  );
};

// the newest successful sync of the hotel's accounts
const newestSync = (accounts) =>
  (accounts || [])
    .map((a) => a.lastSyncedAt)
    .filter(Boolean)
    .sort()
    .pop() || null;

// Data and actions of the Google Ads page. Everything is read from our
// database (gian-new keeps it up to date every day); "Sync" asks for a fresh
// copy and follows it until it is done.
export const useGoogleAds = () => {
  const status = useGetGoogleAdsStatusQuery();
  const connected = Boolean(status.data?.connected);
  const lastSync = newestSync(status.data?.accounts);

  const [range, setRange] = useState(() => presetRange("last30"));
  const [selection, setSelection] = useState({
    account: "",
    campaign: ALL,
    adGroup: ALL,
    ad: ALL,
  });
  const { account, campaign, adGroup } = selection;

  const accounts = useGetAdsAccountsQuery(undefined, { skip: !connected });
  const campaigns = useGetAdsCampaignsQuery(account, { skip: !account });
  const adGroups = useGetAdsAdGroupsQuery(campaign, { skip: campaign === ALL });
  const ads = useGetAdsAdsQuery(adGroup, { skip: adGroup === ALL });

  // pick the first account once they are loaded
  useEffect(() => {
    const first = accounts.data?.[0];
    if (!account && first) {
      setSelection((s) => ({
        ...s,
        account: first.clientCustomerId || first.googleAccountId,
      }));
    }
  }, [accounts.data, account]);

  // before anything on the page is drawn: the formatters read it
  setAccountCurrency(
    accounts.data?.find((a) => (a.clientCustomerId || a.googleAccountId) === account)?.currency,
  );

  const target = useMemo(() => resolveTarget(selection), [selection]);
  const skipMetrics = { skip: !account || !target.entityId };
  const summary = useGetAdsSummaryQuery({ ...target, range }, skipMetrics);
  const previous = useGetAdsSummaryQuery(
    { ...target, range: previousRange(range) },
    skipMetrics,
  );
  const devices = useGetAdsDevicesQuery({ ...target, range }, skipMetrics);

  // the table: the children of what is selected
  const breakdownTarget = useMemo(() => resolveBreakdown(selection), [selection]);
  const breakdown = useGetAdsBreakdownQuery(
    { ...breakdownTarget, range },
    { skip: !account || !breakdownTarget.parentId },
  );
  const items = {
    campaign: campaigns,
    adgroup: adGroups,
    ad: ads,
  }[breakdownTarget.level];
  const rows = useMemo(
    () => tableRows(breakdownTarget.level, items.data, breakdown.data?.rows),
    [breakdownTarget.level, items.data, breakdown.data],
  );

  const { sync: runSync, syncOnOpen, syncing } = useGoogleAdsSync();

  const sync = async ({ quiet = false } = {}) => {
    await runSync({
      accountId: account || undefined,
      campaignId: campaign !== ALL ? campaign : undefined,
      quiet,
    });
  };

  // Opening the page brings the numbers up to date: gian-new syncs every linked
  // account whose data is older than 6 hours (at most once per 6 hours, so
  // the numbers match Google Ads without using up the manual syncs).
  const openSynced = useRef(false);
  useEffect(() => {
    if (!connected || openSynced.current) return;
    openSynced.current = true;
    syncOnOpen();
  }, [connected, syncOnOpen]);

  // picking a level clears the levels under it
  const select = {
    account: (value) =>
      setSelection({ account: value, campaign: ALL, adGroup: ALL, ad: ALL }),
    campaign: (value) =>
      setSelection((s) => ({ ...s, campaign: value, adGroup: ALL, ad: ALL })),
    adGroup: (value) =>
      setSelection((s) => ({ ...s, adGroup: value, ad: ALL })),
    ad: (value) => setSelection((s) => ({ ...s, ad: value })),
    // one level up: ad -> its ad group, ad group -> its campaign, campaign -> the account
    back: () =>
      setSelection((s) => {
        if (s.ad !== ALL) return { ...s, ad: ALL };
        if (s.adGroup !== ALL) return { ...s, adGroup: ALL, ad: ALL };
        return { ...s, campaign: ALL, adGroup: ALL, ad: ALL };
      }),
  };

  // a row of the table opens that item
  const drillInto = (row) => {
    if (breakdownTarget.level === "campaign") select.campaign(row.id);
    else if (breakdownTarget.level === "adgroup") select.adGroup(row.id);
    else select.ad(row.id);
  };

  return {
    connected,
    // only the first check: a re-check after a sync must not blank the page
    checkingConnection: status.isLoading,
    status: status.data,
    lastSync,
    range,
    setRange,
    selection,
    select,
    target,
    accounts,
    campaigns,
    adGroups,
    ads,
    summary,
    previous,
    devices,
    breakdown: {
      level: breakdownTarget.level,
      rows,
      loading: breakdown.isLoading || items.isLoading,
      fetching: breakdown.isFetching,
      error: breakdown.isError,
      refetch: breakdown.refetch,
      // false: nothing of this level was ever synced for this parent (ad group and ad
      // numbers come only from syncs after the 2026-11 change)
      levelSynced: breakdown.data?.levelSynced !== false,
    },
    drillInto,
    sync,
    syncing,
  };
};
