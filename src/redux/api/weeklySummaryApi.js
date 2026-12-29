import { baseApi } from "./baseApi";

// The weekly lead summary: every Monday, last week's leads and what is still waiting, by
// email, WhatsApp, the bell and the mobile app. Served by gian ("node"):
// /api/v1/weekly-summary (gian/src/services/weeklySummary).
const extraOptions = { service: "node" };
const BASE = "/api/v1/weekly-summary";
const doc = (response) => response?.result?.doc ?? null;

export const weeklySummaryApi = baseApi.enhanceEndpoints({ addTagTypes: ["WeeklySummarySettings"] }).injectEndpoints({
  endpoints: (build) => ({
    // hid -> { settings: { enabled, channels, emails, phones }, recipients, defaults, last }
    getWeeklySummarySettings: build.query({
      query: (hid) => ({ url: `${BASE}/settings`, params: { hid } }),
      transformResponse: doc,
      providesTags: ["WeeklySummarySettings"],
      extraOptions,
    }),

    // { hid, enabled, channels: { email, whatsapp, app }, emails|null, phones|null }
    saveWeeklySummarySettings: build.mutation({
      query: (body) => ({ url: `${BASE}/settings`, method: "PUT", body }),
      transformResponse: doc,
      invalidatesTags: ["WeeklySummarySettings"],
      extraOptions,
    }),

    // hid -> { summary, subject, html, notification }: last week as it would go out, not sent
    getWeeklySummaryPreview: build.query({
      query: (hid) => ({ url: `${BASE}/preview`, params: { hid } }),
      transformResponse: doc,
      extraOptions,
    }),

    // hid -> { to }: emails the preview to the signed-in person only
    sendWeeklySummaryTest: build.mutation({
      query: (hid) => ({ url: `${BASE}/test`, method: "POST", body: { hid } }),
      transformResponse: doc,
      extraOptions,
    }),
  }),
});

export const {
  useGetWeeklySummarySettingsQuery,
  useSaveWeeklySummarySettingsMutation,
  useGetWeeklySummaryPreviewQuery,
  useSendWeeklySummaryTestMutation,
} = weeklySummaryApi;
