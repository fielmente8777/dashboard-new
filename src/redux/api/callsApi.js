import { baseApi } from "./baseApi";
import { toLegacyCallAnalytics } from "../../utils/leadView";

const NODE = { service: "node" };

const api = baseApi.enhanceEndpoints({ addTagTypes: ["Call"] });

export const callsApi = api.injectEndpoints({
  endpoints: (build) => ({
    // true when the calling provider (Exotel) is connected for this account
    getCallConnection: build.query({
      query: () => "/api/v1/call/connection/status",
      transformResponse: (response) => Boolean(response?.result?.status),
      extraOptions: NODE,
    }),

    // what this user should be told about the calling balance (gian decides who sees what):
    // { level: "none" | "ok" | "low" | "empty", audience: "admin" | "caller" | null,
    //   title, message, alertKey, amount?, currency?, daysLeft?, runsOutAt?, rechargeUrl? }
    // gian-new, from the balance readings gian saves every hour
    getBalanceAlert: build.query({
      query: () => "/api/v1/calling/balance-alert",
      transformResponse: (response) => response?.data ?? { level: "none" },
      extraOptions: { service: "app" },
    }),

    // { hid, page, limit, search?, source? } -> { calls, total }
    // `source`: where the guests came from, e.g. ["whatsapp", "meta"] (pages/Calls/components/callSources.js)
    getCalls: build.query({
      query: ({ hid, page, limit, search, source }) => ({
        url: "/api/v1/call/getall",
        params: {
          hid,
          page,
          limit,
          search: search || undefined,
          source: source?.length ? source.join(",") : undefined,
        },
      }),
      transformResponse: (response) => ({
        calls: response?.result?.docs?.calls || [],
        total: response?.result?.pagination?.total || 0,
      }),
      providesTags: ["Call"],
      extraOptions: NODE,
    }),

    // pulls the latest calls from the provider into our list
    importCalls: build.mutation({
      query: (hid) => ({ url: "/api/v1/call/import", params: { hid } }),
      invalidatesTags: ["Call"],
      extraOptions: NODE,
    }),

    // { hid, phone, name } - the name of a caller found nowhere else (rang the Exotel number
    // directly); every call of that number shows it from now on
    saveGuestName: build.mutation({
      query: ({ hid, phone, name }) => ({ url: "/api/v1/call/guest-name", method: "PUT", params: { hid }, body: { phone, name } }),
      // the number's Exotel lead (and its leads without a name) get the name too
      invalidatesTags: ["Call", "Lead"],
      extraOptions: NODE,
    }),

    // hid -> { callers, created, alreadyLeads, skipped }. Past callers of the Exotel
    // number who are not leads yet become leads (no alerts for them). gian runs it once
    // per property; later calls answer { skipped: true } straight away.
    backfillExotelLeads: build.mutation({
      query: (hid) => ({ url: "/api/v1/call/leads/backfill", method: "POST", params: { hid } }),
      transformResponse: (response) => response?.result?.docs || null,
      extraOptions: NODE,
    }),

    // { hid, fromNumber, toNumber, guestName?, guestSource?, leadId? } - rings `fromNumber`
    // first, then connects it to `toNumber`; the guest's name and source stay with the call
    makeCall: build.mutation({
      query: ({ hid, ...body }) => ({
        url: "/api/v1/call/auth/make-call",
        method: "POST",
        params: { hid },
        body,
      }),
      extraOptions: NODE,
    }),

    // { hid, sid, ...fields to change } e.g. stage, priority, followUpDate
    // Notes with voice recordings go as { hid, sid, form } (FormData).
    updateCall: build.mutation({
      query: ({ hid, form, ...body }) => ({
        url: `/api/v1/call/update-call/${body.sid}`,
        method: "PUT",
        params: { hid },
        body: form ?? body,
      }),
      invalidatesTags: ["Call"],
      extraOptions: NODE,
    }),

    // { hid, from, to } (ISO dates) -> { summary, trend, statusDistribution, directionDistribution }
    // gian-new GET /api/v1/analytics/calls, in the shape gian's call analytics gave
    getCallAnalytics: build.query({
      query: ({ hid, from, to }) => ({
        url: "/api/v1/analytics/calls",
        params: { hid, from, to },
      }),
      transformResponse: (response) => toLegacyCallAnalytics(response?.data),
      extraOptions: { service: "app" },
    }),

    // --- shared look-ups the calls pages need ---
    getWhatsAppTemplates: build.query({
      query: (hid) => ({
        url: "/api/v1/whatsapp/message/template/get",
        params: { hid },
      }),
      transformResponse: (response) => response?.result?.docs?.data || [],
      extraOptions: NODE,
    }),
  }),
});

export const {
  useGetCallConnectionQuery,
  useGetBalanceAlertQuery,
  useGetCallsQuery,
  useImportCallsMutation,
  useMakeCallMutation,
  useSaveGuestNameMutation,
  useBackfillExotelLeadsMutation,
  useUpdateCallMutation,
  useGetCallAnalyticsQuery,
  useGetWhatsAppTemplatesQuery,
} = callsApi;

// the team list moved to usersApi; re-exported for the pages that import it here
export { useGetTeamUsersQuery } from "./usersApi";
