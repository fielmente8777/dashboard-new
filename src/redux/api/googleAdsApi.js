import { baseApi } from "./baseApi";

// Google Ads lives on gian-new (src/modules/google-ads): the accounts linked to this
// hotel, their numbers (read from our database), the background sync, changes to
// Google Ads and connecting the hotel's own Google login.
const APP = { service: "app" };
const BASE = "/api/v1/google-ads";

const api = baseApi.enhanceEndpoints({ addTagTypes: ["GoogleAds", "GoogleAdsChanges", "GoogleAdsStatus"] });

// Google's status, saved as its name or its number (2 enabled, 3 paused,
// 4 removed).
const statusOf = (item) => {
  const status = String(item.status ?? "").toUpperCase();
  if (status === "ENABLED" || status === "2") return "enabled";
  if (status === "PAUSED" || status === "3") return "paused";
  if (status === "REMOVED" || status === "4") return "removed";
  return "unknown";
};

// Keep each item once, without the removed ones. Paused items stay (marked
// `paused`), so a hotel whose ads are paused still sees them and their
// history; enabled ones come first.
const visibleItems = (items, idKey) => {
  const kept = items
    .map((item) => ({ ...item, paused: statusOf(item) === "paused" }))
    .filter((item) => statusOf(item) !== "removed");
  const unique = [...new Map(kept.map((item) => [item[idKey], item])).values()];
  return unique.sort((a, b) => Number(a.paused) - Number(b.paused));
};

// Lists come in pages; the filters show every item, so one big page is asked
// (gian-new allows up to 500 per page).
const list = (path, idKey) => ({
  query: (id) => ({ url: `${BASE}/${path}/${id}`, params: { limit: 500 } }),
  transformResponse: (response) => visibleItems(response?.data || [], idKey),
  providesTags: ["GoogleAds"],
  extraOptions: APP,
});

// { entityId, level: "account" | "campaign" | "adgroup" | "ad", range: { start, end } }
const summaryArgs = ({ entityId, level, range }) => ({
  url: `${BASE}/metrics/summary/${entityId}`,
  params: { level, startDate: range.start, endDate: range.end },
});

const data = (response) => response?.data;

export const googleAdsApi = api.injectEndpoints({
  endpoints: (build) => ({
    // -> { configured, connected, canManage, accounts: [linked accounts],
    //      connections: [the hotel's own Google sign-ins] }
    getGoogleAdsStatus: build.query({
      query: () => `${BASE}/status`,
      transformResponse: data,
      providesTags: ["GoogleAdsStatus"],
      extraOptions: APP,
    }),

    getAdsAccounts: build.query({
      query: () => `${BASE}/accounts`,
      transformResponse: (response) => response?.data || [],
      providesTags: ["GoogleAds"],
      extraOptions: APP,
    }),

    getAdsCampaigns: build.query(list("campaigns", "campaignId")),
    getAdsAdGroups: build.query(list("adgroups", "adGroupId")),
    getAdsAds: build.query(list("ads", "adId")),

    // -> { series: [{ date, impressions, clicks, cost, conversions, conversionsValue }], totals, derived, lastActivity }
    getAdsSummary: build.query({
      query: summaryArgs,
      transformResponse: (response) => response?.data || {},
      providesTags: ["GoogleAds"],
      extraOptions: APP,
    }),

    // clicks per device type: [{ device: "2" | "3" | ..., clicks }]
    getAdsDevices: build.query({
      query: ({ entityId, level, range }) => ({
        url: `${BASE}/metrics/devices/${entityId}`,
        params: { level, startDate: range.start, endDate: range.end },
      }),
      transformResponse: (response) => response?.data?.devices || [],
      providesTags: ["GoogleAds"],
      extraOptions: APP,
    }),

    // Totals per child of one parent, in one request:
    // { level: "campaign" | "adgroup" | "ad", parentId, range }
    //   -> { rows: [{ id, lastActivity, impressions, clicks, cost, ... }], levelSynced }
    getAdsBreakdown: build.query({
      query: ({ level, parentId, range }) => ({
        url: `${BASE}/metrics/breakdown`,
        params: { level, parentId, startDate: range.start, endDate: range.end },
      }),
      transformResponse: (response) => ({
        rows: response?.data?.rows || [],
        levelSynced: response?.data?.levelSynced !== false,
      }),
      providesTags: ["GoogleAds"],
      extraOptions: APP,
    }),

    // Google Ads' other reports, read from our database (a sync fetches them):
    // { view, level: "account" | "campaign" | "adgroup", entityId, range }
    //   view: keyword | searchTerm | location | age | gender | hour | network | conversionAction | overview
    //   -> tables { rows, truncated }, hour { hours[24], days[7] }, overview { allConversions, impressionShare, ... }
    //      plus synced (false: never fetched yet) and available (false: per campaign only)
    getAdsInsights: build.query({
      query: ({ view, level, entityId, range }) => ({
        url: `${BASE}/metrics/insights/${entityId}`,
        params: { view, level, startDate: range.start, endDate: range.end },
      }),
      transformResponse: (response) => response?.data || {},
      providesTags: ["GoogleAds"],
      extraOptions: APP,
    }),

    // --- connecting the hotel's own Google login (owner and admins) ---

    // { hid } -> { url } : Google's consent page. Google sends the browser back to
    // /integrations?googleAds=connected&connection=<id> (or cancelled / expired /
    // failed / agency_login).
    startGoogleAdsConnect: build.mutation({
      query: (body) => ({ url: `${BASE}/connect/start`, method: "POST", body }),
      transformResponse: data,
      extraOptions: APP,
    }),

    // connectionId -> { connection, accounts: [{ customerId, name, state }] }
    // state: available | linked | taken | managed | manager
    getGoogleAdsPickable: build.query({
      query: (connectionId) => `${BASE}/connections/${connectionId}/accounts`,
      transformResponse: data,
      providesTags: ["GoogleAdsStatus"],
      extraOptions: APP,
    }),

    refreshGoogleAdsConnection: build.mutation({
      query: (connectionId) => ({ url: `${BASE}/connections/${connectionId}/refresh`, method: "POST" }),
      transformResponse: data,
      invalidatesTags: ["GoogleAdsStatus"],
      extraOptions: APP,
    }),

    // { connectionId, hid, customerIds } -> { linked: [{ customerId, name, syncRunId }] }
    linkGoogleAdsAccounts: build.mutation({
      query: ({ connectionId, ...body }) => ({ url: `${BASE}/connections/${connectionId}/link`, method: "POST", body }),
      transformResponse: data,
      invalidatesTags: ["GoogleAdsStatus", "GoogleAds"],
      extraOptions: APP,
    }),

    disconnectGoogleAdsConnection: build.mutation({
      query: (connectionId) => ({ url: `${BASE}/connections/${connectionId}`, method: "DELETE" }),
      transformResponse: data,
      invalidatesTags: ["GoogleAdsStatus", "GoogleAds"],
      extraOptions: APP,
    }),

    unlinkGoogleAdsAccount: build.mutation({
      query: (customerId) => ({ url: `${BASE}/accounts/${customerId}/link`, method: "DELETE" }),
      transformResponse: data,
      invalidatesTags: ["GoogleAdsStatus", "GoogleAds"],
      extraOptions: APP,
    }),

    // --- syncing (in the background on gian-new) ---

    // { accountId?, campaignId? } -> { runs: [{ id, status, ... }] } at once (202);
    // follow each run with getGoogleAdsRun.
    syncGoogleAds: build.mutation({
      query: ({ accountId, campaignId }) => ({
        url: `${BASE}/sync`,
        method: "POST",
        body: { ...(accountId ? { accountId } : {}), ...(campaignId ? { campaignId } : {}) },
      }),
      transformResponse: data,
      extraOptions: APP,
    }),

    // The page was opened: gian-new syncs accounts whose data is older than 6 hours
    // (once per account per 6-hour block, not counted as a manual sync).
    // -> { runs: [runs to follow], fresh: [account ids that needed nothing] }
    syncGoogleAdsOnOpen: build.mutation({
      query: () => ({ url: `${BASE}/sync/on-open`, method: "POST" }),
      transformResponse: data,
      extraOptions: APP,
    }),

    // runId -> { status: queued | running | done | failed, counts, error, errorCode }
    getGoogleAdsRun: build.query({
      query: (runId) => `${BASE}/sync/runs/${runId}`,
      transformResponse: data,
      keepUnusedDataFor: 0,
      extraOptions: APP,
    }),

    // --- changes to Google Ads (owners and admins) ---

    // accountId -> { canManage, isAdmin, reason, problem } (Google checks without changing anything)
    getAdsAccess: build.query({
      query: (accountId) => ({ url: `${BASE}/manage/access`, params: { accountId } }),
      transformResponse: (response) => response?.data || { canManage: false },
      keepUnusedDataFor: 600,
      extraOptions: APP,
    }),

    // { accountId, level: "campaign" | "adgroup" | "ad", ids, status: "ENABLED" | "PAUSED" }
    setAdsStatus: build.mutation({
      query: (body) => ({ url: `${BASE}/manage/status`, method: "POST", body }),
      invalidatesTags: ["GoogleAds", "GoogleAdsChanges"],
      extraOptions: APP,
    }),

    // { accountId, campaignId, dailyBudget }
    setAdsBudget: build.mutation({
      query: (body) => ({ url: `${BASE}/manage/budget`, method: "POST", body }),
      invalidatesTags: ["GoogleAds", "GoogleAdsChanges"],
      extraOptions: APP,
    }),

    // { accountId, q } -> [{ id, name, type, country }]
    searchAdsLocations: build.query({
      query: ({ accountId, q }) => ({ url: `${BASE}/manage/locations`, params: { accountId, q } }),
      transformResponse: (response) => response?.data || [],
      extraOptions: APP,
    }),

    // { accountId, campaign, validateOnly } -> { campaignId, validated }; created PAUSED
    createAdsCampaign: build.mutation({
      query: (body) => ({ url: `${BASE}/manage/campaigns`, method: "POST", body }),
      invalidatesTags: (result, error, arg) => (arg.validateOnly ? [] : ["GoogleAds", "GoogleAdsChanges"]),
      extraOptions: APP,
    }),

    // accountId -> the latest changes made from the dashboard and by Eazotel
    getAdsChanges: build.query({
      query: (accountId) => ({ url: `${BASE}/manage/changes`, params: { accountId, limit: 20 } }),
      transformResponse: (response) => response?.data || [],
      providesTags: ["GoogleAdsChanges"],
      extraOptions: APP,
    }),
  }),
});

export const {
  useGetGoogleAdsStatusQuery,
  useGetAdsAccountsQuery,
  useGetAdsCampaignsQuery,
  useGetAdsAdGroupsQuery,
  useGetAdsAdsQuery,
  useGetAdsSummaryQuery,
  useGetAdsDevicesQuery,
  useGetAdsBreakdownQuery,
  useGetAdsInsightsQuery,
  useStartGoogleAdsConnectMutation,
  useGetGoogleAdsPickableQuery,
  useRefreshGoogleAdsConnectionMutation,
  useLinkGoogleAdsAccountsMutation,
  useDisconnectGoogleAdsConnectionMutation,
  useUnlinkGoogleAdsAccountMutation,
  useSyncGoogleAdsMutation,
  useSyncGoogleAdsOnOpenMutation,
  useLazyGetGoogleAdsRunQuery,
  useGetAdsAccessQuery,
  useSetAdsStatusMutation,
  useSetAdsBudgetMutation,
  useLazySearchAdsLocationsQuery,
  useCreateAdsCampaignMutation,
  useGetAdsChangesQuery,
} = googleAdsApi;
