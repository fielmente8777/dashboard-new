import { baseApi } from "./baseApi";
import { fromSessionView } from "../../utils/sessionView";

// Kept for the whole session. The slices (userProfile, subscription,
// hotelsWebsiteData) copy each answer, and pages read it from there.
// Load and refresh them with the thunks in redux/session.js.
const SESSION_SECONDS = 24 * 60 * 60;

// Every endpoint takes the token, even where the request does not use it, so a
// new sign-in never reads the previous account's answer from the cache.
export const sessionApi = baseApi.injectEndpoints({
  endpoints: (build) => ({
    // Dashboard v3: everything needed at start-up in one gian-new call (replaces nexon's
    // getuser + user-details and gian's subscription/my). The answer is kept as gian-new sends
    // it (`session`) and also in the old shapes the pages read (utils/sessionView.js):
    //   { session, profile, authUser, subscription, needsOnboarding }
    getSession: build.query({
      // the token only keys the cache (a new sign-in never reads the last account's answer)
      query: () => "/api/v1/session",
      transformResponse: (response) => fromSessionView(response?.data ?? null),
      keepUnusedDataFor: SESSION_SECONDS,
      extraOptions: { service: "app" },
    }),

    // { token, hid } -> { WebsiteData | Hotels, Newsletter }
    // hid picks the selected location's website out of the answer.
    // Still nexon (website content moves to gian-new in a later phase): with a gian-new sign-in
    // it answers { Status: false } and the website pages show no data until then.
    getWebsiteData: build.query({
      query: ({ token }) => `/cms/get/navbar?id=${token}`,
      keepUnusedDataFor: SESSION_SECONDS,
      extraOptions: { skipAuth: true },
    }),
  }),
});
