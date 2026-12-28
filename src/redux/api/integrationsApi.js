import { baseApi } from "./baseApi";

const NODE = { service: "node" };
// gian-new: src/modules/integrations, and Google Analytics
const APP = { service: "app" };

const api = baseApi.enhanceEndpoints({ addTagTypes: ["Integration", "IntegrationApps", "ExotelAccount", "Analytics", "SearchSite"] });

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

    // hid -> { ndid, hid, apps: { whatsapp, meta_leads, exotel, gmail, google_ads,
    // google_analytics, google_business, sender_email }, canManage, capabilities }
    // Each app: { connected, summary, managedBy, warnings: [{ code, message }], details }.
    // Read from each app's own records on gian-new (the flags above drift).
    // Read it with hooks/useIntegrationStatus.
    getIntegrationApps: build.query({
      query: (hid) => ({ url: "/api/v1/integrations", params: { hid } }),
      transformResponse: (response) => response?.data ?? null,
      providesTags: ["IntegrationApps"],
      extraOptions: APP,
    }),

    // { hid, app } - app: meta_leads | exotel | gmail | google_analytics
    // -> { app, changed, message, pages? } (stops the app itself, not just its flag)
    disconnectApp: build.mutation({
      query: ({ hid, app }) => ({ url: `/api/v1/integrations/${app}/disconnect`, method: "POST", body: { hid } }),
      transformResponse: (response) => response?.data ?? null,
      invalidatesTags: ["Integration", "IntegrationApps", "ExotelAccount"],
      extraOptions: APP,
    }),

    // hid -> { url }: Sign in with Meta on gian-new (only when capabilities.metaSignIn)
    startMetaSignIn: build.mutation({
      query: (hid) => ({ url: "/api/v1/integrations/meta/start", method: "POST", body: { hid } }),
      transformResponse: (response) => response?.data ?? null,
      extraOptions: APP,
    }),

    // { ndid, hid } -> { result: { docs: { authUrl } } }
    // Signed in: gian takes the account from the token (ndid is only checked against it).
    connectMetaLead: build.mutation({
      query: ({ ndid, hid }) => ({
        url: "/api/v1/auth/meta/start",
        params: { ndid, hid },
        headers: { "x-ndid": ndid, "ngrok-skip-browser-warning": "true" },
      }),
      extraOptions: NODE,
    }),

    // Google Ads connects through gian-new now: googleAdsApi.startGoogleAdsConnect

    // hid -> { url } - Google's consent page; afterwards gian-new sends the user back to the
    // property's Gmail page with ?gmail=connected|cancelled|error
    startGmailAuth: build.mutation({
      query: (hid) => ({ url: "/api/v1/gmail/connect", method: "POST", body: { hid } }),
      transformResponse: (response) => response?.data,
      extraOptions: APP,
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
      invalidatesTags: ["Integration", "IntegrationApps", "ExotelAccount"],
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

    // { hid, clientId, clientSecret } -> { app: "otpless", connected, hid } (was nexon /otp/connect)
    connectOtpLess: build.mutation({
      query: (body) => ({ url: "/api/v1/integrations/otpless", method: "POST", body }),
      transformResponse: (response) => response?.data,
      extraOptions: APP,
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
  useGetIntegrationAppsQuery,
  useDisconnectAppMutation,
  useStartMetaSignInMutation,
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
