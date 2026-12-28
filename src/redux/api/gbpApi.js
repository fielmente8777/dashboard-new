import { baseApi } from "./baseApi";

const APP = { service: "app" };
const BASE = "/api/v1/google-business";

const api = baseApi.enhanceEndpoints({ addTagTypes: ["GbpLocation", "GbpReview", "GbpAutopilot", "GbpConnection"] });

// Google Business Profile (gian-new: /api/v1/google-business; was gian /api/v1/seo).
// The account is resolved from the token; locationId picks one listing.
//   location = { locationId ("accounts/1/locations/2"), locationName, address, averageRating,
//                totalReviewCount, isVerified, lastSyncTime, googleAccountId, ... }
//   review   = { reviewId, reviewerDisplayName, reviewerPhotoUrl, starRating
//                ("ONE".."FIVE"), comment, createTime, hasReply, replyComment,
//                aiReplyDraft, replyStatus, isAutoReplied }
export const gbpApi = api.injectEndpoints({
  endpoints: (build) => ({
    // -> { googleAuthUrl }: Google's sign-in page. The tab reads the listings and closes itself.
    startGbpAuth: build.mutation({
      query: () => ({ url: `${BASE}/connect`, method: "POST" }),
      transformResponse: (response) => ({ googleAuthUrl: response?.data?.url }),
      invalidatesTags: ["GbpConnection"],
      extraOptions: APP,
    }),

    // reads the Google accounts' listings again (once a minute)
    syncGbpLocations: build.mutation({
      query: () => ({ url: `${BASE}/locations/sync`, method: "POST" }),
      invalidatesTags: ["GbpLocation"],
      extraOptions: APP,
    }),

    // -> locations[] of every Google account this client connected
    getGbpLocations: build.query({
      query: () => `${BASE}/locations`,
      transformResponse: (response) => response?.data || [],
      providesTags: ["GbpLocation"],
      extraOptions: APP,
    }),

    // -> [{ googleAccountId, googleEmail }]
    getGbpConnections: build.query({
      query: () => `${BASE}/connections`,
      transformResponse: (response) => response?.data || [],
      providesTags: ["GbpConnection"],
      extraOptions: APP,
    }),

    // { locationId, filter: all | unreplied | replied | positive | negative, page }
    // -> { reviews, total, totalPages }
    getGbpReviews: build.query({
      query: ({ locationId, filter = "all", page = 1, limit = 20 }) => ({
        url: `${BASE}/reviews`,
        params: { locationId, filter, page, limit },
      }),
      transformResponse: (response) => ({
        reviews: response?.data?.reviews || [],
        total: response?.data?.total ?? 0,
        totalPages: response?.data?.totalPages ?? 1,
      }),
      providesTags: ["GbpReview"],
      extraOptions: APP,
    }),

    // locationId -> fetches the newest reviews from Google
    syncGbpReviews: build.mutation({
      query: (locationId) => ({ url: `${BASE}/reviews/sync`, method: "POST", body: { locationId } }),
      invalidatesTags: ["GbpReview", "GbpLocation"],
      extraOptions: APP,
    }),

    // reviewId -> the AI draft, in the listing's tone (charged to the AI credits)
    generateGbpReply: build.mutation({
      query: (reviewId) => ({ url: `${BASE}/reviews/reply-draft`, method: "POST", body: { reviewId } }),
      transformResponse: (response) => response?.data?.aiReply || "",
      extraOptions: APP,
    }),

    // { reviewId, replyText } - posts the reply on Google
    postGbpReply: build.mutation({
      query: ({ reviewId, replyText }) => ({
        url: `${BASE}/reviews/reply`,
        method: "POST",
        body: { reviewId, text: replyText },
      }),
      invalidatesTags: ["GbpReview"],
      extraOptions: APP,
    }),

    // locationId -> { autoReplyEnabled, autoReplyMinStars, autoReplyTone, autoReplySignature }
    getGbpAutopilot: build.query({
      query: (locationId) => ({ url: `${BASE}/settings`, params: { locationId } }),
      transformResponse: (response) => response?.data || null,
      providesTags: ["GbpAutopilot"],
      extraOptions: APP,
    }),

    // { locationId, ...fields to change }
    updateGbpAutopilot: build.mutation({
      query: (body) => ({ url: `${BASE}/settings`, method: "PATCH", body }),
      invalidatesTags: ["GbpAutopilot"],
      extraOptions: APP,
    }),

    disconnectGbp: build.mutation({
      query: (googleAccountId) => ({
        url: `${BASE}/connections/${encodeURIComponent(googleAccountId)}`,
        method: "DELETE",
      }),
      invalidatesTags: ["GbpLocation", "GbpConnection", "GbpReview"],
      extraOptions: APP,
    }),
  }),
});

export const STARS = { ONE: 1, TWO: 2, THREE: 3, FOUR: 4, FIVE: 5 };

export const {
  useStartGbpAuthMutation,
  useSyncGbpLocationsMutation,
  useGetGbpLocationsQuery,
  useGetGbpConnectionsQuery,
  useGetGbpReviewsQuery,
  useSyncGbpReviewsMutation,
  useGenerateGbpReplyMutation,
  usePostGbpReplyMutation,
  useGetGbpAutopilotQuery,
  useUpdateGbpAutopilotMutation,
  useDisconnectGbpMutation,
} = gbpApi;
