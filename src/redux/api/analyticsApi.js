import { baseApi, getApiErrorMessage } from "./baseApi";

// Google Analytics and Search Console, from gian-new (/api/v1/google).
const APP = { service: "app" };

const datesOf = (range) => ({ startDate: range.start, endDate: range.end });

// A report for one hotel and date range. `range` is { start, end } in the
// Google Analytics date format: "YYYY-MM-DD" (or "7daysAgo", "today", ...).
const report = (build, name, pick = (data) => data) =>
  build.query({
    query: ({ hid, range }) => ({
      url: `/api/v1/google/analytics/${name}`,
      params: { hid, ...datesOf(range) },
    }),
    transformResponse: (response) => pick(response?.data || {}),
    providesTags: ["Analytics"],
    extraOptions: APP,
  });

// gian-new's error codes -> the states the Search Console screens show
const SEARCH_ERRORS = {
  GOOGLE_NOT_CONNECTED: "NOT_CONNECTED",
  GOOGLE_SIGN_IN_EXPIRED: "SIGN_IN_EXPIRED",
  SEARCH_CONSOLE_NOT_SET_UP: "NOT_CONFIGURED",
  GOOGLE_NO_ACCESS: "PERMISSION_DENIED",
};

const api = baseApi.enhanceEndpoints({ addTagTypes: ["Analytics", "SearchSite"] });

export const analyticsApi = api.injectEndpoints({
  endpoints: (build) => ({
    // { chartData, activePropertyId, email }; a 404 when not connected
    getAnalyticsOverview: report(build, "overview"),
    getTrafficSources: report(build, "traffic-sources"), // { channels, sources }
    getTopPages: report(build, "pages", (data) => data.topPages || []),
    getConversions: report(build, "conversions"), // { events, conversions, guestActions }
    getDeviceAnalytics: report(build, "devices"), // { devices, browsers, operatingSystems }
    getGeoAnalytics: report(build, "geo"), // { countries, cities }

    // Google Search Console: the top searches (up to 10) that showed the
    // hotel's website. { hid, range } ->
    // { siteUrl, queries: [{ keyword, clicks, impressions, ctr, position }] }
    // An error is { errorCode, message } (NOT_CONNECTED, NOT_CONFIGURED, ...).
    getSearchQueries: build.query({
      query: ({ hid, range }) => ({
        url: "/api/v1/google/search-console/queries",
        params: { hid, ...datesOf(range) },
      }),
      transformResponse: (response) => response?.data,
      transformErrorResponse: (error) => ({
        errorCode: SEARCH_ERRORS[error?.data?.error?.code] || "API_ERROR",
        message: getApiErrorMessage(error, ""),
      }),
      providesTags: ["Analytics"],
      // the first answer may have found the website by itself: show it in the settings
      async onQueryStarted(_, { dispatch, queryFulfilled }) {
        try {
          await queryFulfilled;
          dispatch(api.util.invalidateTags(["SearchSite"]));
        } catch {
          // shown by the page
        }
      },
      extraOptions: APP,
    }),

    // hid -> { configured, siteUrl, type: "domain" | "url_prefix", domain }
    getSearchSite: build.query({
      query: (hid) => ({ url: "/api/v1/google/search-console", params: { hid } }),
      transformResponse: (response) => response?.data,
      providesTags: ["SearchSite"],
      extraOptions: APP,
    }),

    // { hid, domain, type } - the hotel's own website only
    saveSearchSite: build.mutation({
      query: (body) => ({ url: "/api/v1/google/search-console", method: "PUT", body }),
      invalidatesTags: ["SearchSite", "Analytics"],
      extraOptions: APP,
    }),

    // hid -> { email, properties: [{ property_id, name, account }] }, the Google
    // Analytics properties of the Google account this person signed in to in the
    // last hour (403 GOOGLE_SIGN_IN_NEEDED otherwise)
    getAnalyticsProperties: build.query({
      query: (hid) => ({ url: "/api/v1/google/analytics/properties", params: { hid } }),
      transformResponse: (response) => ({
        email: response?.data?.email || "",
        properties: (response?.data?.properties || []).map(({ propertyId, ...rest }) => ({
          property_id: propertyId,
          ...rest,
        })),
      }),
      extraOptions: APP,
    }),

    // { hid, propertyId } - every report reloads for the new property
    saveAnalyticsProperty: build.mutation({
      query: (body) => ({ url: "/api/v1/google/analytics/connection", method: "PUT", body }),
      invalidatesTags: ["Analytics", "SearchSite"],
      extraOptions: APP,
    }),
  }),
});

export const {
  useGetAnalyticsOverviewQuery,
  useGetTrafficSourcesQuery,
  useGetTopPagesQuery,
  useGetConversionsQuery,
  useGetDeviceAnalyticsQuery,
  useGetGeoAnalyticsQuery,
  useGetSearchQueriesQuery,
  useGetSearchSiteQuery,
  useSaveSearchSiteMutation,
  useGetAnalyticsPropertiesQuery,
  useLazyGetAnalyticsPropertiesQuery,
  useSaveAnalyticsPropertyMutation,
} = analyticsApi;
