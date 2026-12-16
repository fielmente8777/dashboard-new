import { baseApi } from "./baseApi";

// The HR pages (Human resources > Applications / Analytics), on gian-new
// (was nexon's /career/get-applications).
export const talentApi = baseApi.injectEndpoints({
  endpoints: (build) => ({
    // -> { data: applications } (the token picks the account)
    getApplications: build.query({
      query: () => "/api/v1/careers/applications",
      extraOptions: { service: "app" },
    }),
  }),
});
