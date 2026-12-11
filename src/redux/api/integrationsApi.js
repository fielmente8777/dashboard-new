import { baseApi } from "./baseApi";

const NODE = { service: "node" };
// these endpoints have never been sent the Authorization header
const NODE_OPEN = { service: "node", skipAuth: true };
// Google Analytics is gian-new's now
const APP = { service: "app" };

const api = baseApi.enhanceEndpoints({ addTagTypes: ["Integration", "ExotelAccount", "Analytics", "SearchSite"] });

// Connecting and disconnecting apps on the Integrations page.
// Each answer is passed through as the API sends it.
export const integrationsApi = api.injectEndpoints({
  endpoints: (build) => ({
    // hid -> which apps are connected: { meta, exotel, metaWhatsapp,
    // googleAdsInsight: { status, lastSyncTime }, ... }
    // Read it with hooks/useIntegrationStatus.
    getIntegrationStatus: build.query({
      query: (hid) => ({
        url: "/api/v1/integration/get",
        params: { hid },
        headers: { "ngrok-skip-browser-warning": "true" },
      }),
      transformResponse: (response) => response?.result?.docs,
      providesTags: ["Integration"],
      extraOptions: NODE,
    }),

    // { ndid, hid } -> { result: { docs: { authUrl } } }
    connectMetaLead: build.mutation({
      query: ({ ndid, hid }) => ({
        url: "/api/v1/auth/meta/start",
        params: { ndid, hid },
        headers: { "x-ndid": ndid, "ngrok-skip-browser-warning": "true" },
      }),
      extraOptions: NODE_OPEN,
    }),

    // Google Ads connects through gian-new now: googleAdsApi.startGoogleAdsConnect

    // hid -> { url } - Google's consent page; afterwards gian sends the user
    // back to /integrations?gmail=connected|cancelled
    startGmailAuth: build.mutation({
      query: (hid) => ({ url: "/api/v1/gmail-leads/connect", params: { hid } }),
      extraOptions: NODE,
    }),

    // { hid, id } - id is the app's status key -> { success, responseMessage }
    disconnectIntegration: build.mutation({
      query: ({ hid, id }) => ({
        url: "/api/v1/integration/update",
        method: "PUT",
        params: { hid },
        body: { id },
      }),
      extraOptions: NODE,
    }),

    // { hid, apiKey, authToken, accountSID, subDomain, virtualNumber } -> { success, responseMessage }
    connectExotel: build.mutation({
      query: ({ hid, ...body }) => ({
        url: "/api/v1/call/auth/connect",
        method: "POST",
        params: { hid },
        body,
      }),
      invalidatesTags: ["Integration", "ExotelAccount"],
      extraOptions: NODE,
    }),

    // hid -> { connected, connectedAt, config: { accountSID, subDomain,
    // virtualNumber, apiKey (masked) }, balance: { amount, currency, pricingPlan,
    // updatedAt, isLow, isEmpty, lowThreshold } | null, balanceError, checkedAt }
    // The keys are per account; hid only keeps one cache entry per hotel.
    // gian asks Exotel for the balance at most once a minute.
    getExotelOverview: build.query({
      query: () => "/api/v1/call/account/overview",
      transformResponse: (response) => response?.result?.doc || null,
      providesTags: ["ExotelAccount"],
      extraOptions: NODE,
    }),

    // hid -> asks Exotel again now (skips that minute) and updates the overview
    refreshExotelOverview: build.mutation({
      query: () => ({ url: "/api/v1/call/account/overview", params: { fresh: true } }),
      transformResponse: (response) => response?.result?.doc || null,
      async onQueryStarted(hid, { dispatch, queryFulfilled }) {
        try {
          const { data } = await queryFulfilled;
          dispatch(integrationsApi.util.upsertQueryData("getExotelOverview", hid, data));
        } catch {
          // the page keeps the last answer and shows the error toast
        }
      },
      extraOptions: NODE,
    }),

    // { client_id, client_secret } -> { Status, Message }
    connectOtpLess: build.mutation({
      query: (body) => ({ url: "/otp/connect", method: "POST", body }),
    }),

    // Google Analytics: hid -> { connected, email, propertyId }
    getAnalyticsStatus: build.mutation({
      query: (hid) => ({ url: "/api/v1/google/analytics/connection", params: { hid } }),
      transformResponse: (response) => response?.data,
      extraOptions: APP,
    }),

    // hid -> { url } - Google's sign-in page, for a popup. The popup posts
    // { type: "GOOGLE_OAUTH_SUCCESS", email } or { type: "GOOGLE_OAUTH_FAILED", reason } back.
    startAnalyticsConnect: build.mutation({
      query: (hid) => ({ url: "/api/v1/google/analytics/connect", method: "POST", body: { hid } }),
      transformResponse: (response) => response?.data,
      extraOptions: APP,
    }),

    disconnectAnalytics: build.mutation({
      query: (hid) => ({ url: "/api/v1/google/analytics/connection", method: "DELETE", params: { hid } }),
      invalidatesTags: ["Analytics", "SearchSite"],
      extraOptions: APP,
    }),
  }),
});

export const {
  useGetIntegrationStatusQuery,
  useConnectMetaLeadMutation,
  useStartGmailAuthMutation,
  useDisconnectIntegrationMutation,
  useConnectExotelMutation,
  useGetExotelOverviewQuery,
  useRefreshExotelOverviewMutation,
  useConnectOtpLessMutation,
  useGetAnalyticsStatusMutation,
  useStartAnalyticsConnectMutation,
  useDisconnectAnalyticsMutation,
} = integrationsApi;
