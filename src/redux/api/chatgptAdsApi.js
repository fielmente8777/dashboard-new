import { baseApi } from "./baseApi";

// ChatGPT Ads (OpenAI Ads) lives on gian-new (src/modules/chatgpt-ads): the ad accounts this
// property connected with an API key, their numbers (read from our database) and the background sync.
const APP = { service: "app" };
const BASE = "/api/v1/chatgpt-ads";
const data = (response) => response?.data;

const api = baseApi.enhanceEndpoints({ addTagTypes: ["ChatGptAdsStatus", "ChatGptAdsReport"] });

export const chatgptAdsApi = api.injectEndpoints({
  endpoints: (build) => ({
    // hid -> { configured, connected, canManage, accounts: [{ accountId, name, currency, timezone,
    //   keyHint, status: "active" | "broken", problem, linkedAt, lastSyncedAt,
    //   lastSync: null | { status: queued | running | done | failed, at, error, warnings } }] }
    // Read it with pages/ChatGptAds/useChatGptAdsStatus: it follows a sync until it is done.
    getChatGptAdsStatus: build.query({
      query: (hid) => ({ url: `${BASE}/status`, params: { hid } }),
      transformResponse: data,
      providesTags: ["ChatGptAdsStatus"],
      extraOptions: APP,
    }),

    // { hid, apiKey } -> { account, run }. The same account's new key replaces the old one.
    // The key is only sent: no answer ever holds it.
    connectChatGptAds: build.mutation({
      query: (body) => ({ url: `${BASE}/connect`, method: "POST", body }),
      transformResponse: data,
      invalidatesTags: ["ChatGptAdsStatus", "ChatGptAdsReport"],
      extraOptions: APP,
    }),

    // accountId -> deletes the key and the synced numbers (nothing changes in ChatGPT Ads)
    disconnectChatGptAds: build.mutation({
      query: (accountId) => ({ url: `${BASE}/accounts/${accountId}`, method: "DELETE" }),
      transformResponse: data,
      invalidatesTags: ["ChatGptAdsStatus", "ChatGptAdsReport"],
      extraOptions: APP,
    }),

    // { accountId, level: "account" | "campaign" | "adgroup", entityId?, range: { start, end }, syncedAt }
    //   -> { currency, totals, derived, series, previous: { totals, derived, series }, lastActivity, item,
    //        children: { level: "campaign" | "adgroup" | "ad", rows: [{ id, name, status, title, url, ...numbers }] } }
    // `syncedAt` is not sent: a finished sync changes it, so the numbers are read again.
    getChatGptAdsReport: build.query({
      query: ({ accountId, level, entityId, range }) => ({
        url: `${BASE}/accounts/${accountId}/report`,
        params: { level, ...(entityId ? { entityId } : {}), startDate: range.start, endDate: range.end },
      }),
      transformResponse: data,
      providesTags: ["ChatGptAdsReport"],
      extraOptions: APP,
    }),

    // accountId -> queued at once (202); follow it with the status
    syncChatGptAds: build.mutation({
      query: (accountId) => ({ url: `${BASE}/sync`, method: "POST", body: { accountId } }),
      transformResponse: data,
      invalidatesTags: ["ChatGptAdsStatus"],
      extraOptions: APP,
    }),

    // hid -> the page was opened: gian-new syncs what is older than 6 hours (not a manual sync)
    syncChatGptAdsOnOpen: build.mutation({
      query: (hid) => ({ url: `${BASE}/sync/on-open`, method: "POST", body: { hid } }),
      transformResponse: data,
      invalidatesTags: (result) => (result?.runs?.length ? ["ChatGptAdsStatus"] : []),
      extraOptions: APP,
    }),
  }),
});

export const {
  useGetChatGptAdsStatusQuery,
  useConnectChatGptAdsMutation,
  useDisconnectChatGptAdsMutation,
  useGetChatGptAdsReportQuery,
  useSyncChatGptAdsMutation,
  useSyncChatGptAdsOnOpenMutation,
} = chatgptAdsApi;
