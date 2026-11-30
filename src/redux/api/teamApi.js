import { baseApi } from "./baseApi";

// gian-new's /api/v1/team: the "your Eazotel dashboard account is ready" email for a team
// member nexon just created. Answers { success, data: { outcome } }, outcome one of
// queued | already_queued | already_sent | cooldown | busy. The email names the sign-in link
// and the login email, never the password.
export const teamApi = baseApi.injectEndpoints({
  endpoints: (build) => ({
    requestTeamWelcomeEmail: build.mutation({
      query: ({ email, resend = false }) => ({
        url: "/api/v1/team/welcome-email",
        method: "POST",
        body: { email, resend },
      }),
      transformResponse: (response) => response?.data?.outcome ?? null,
      extraOptions: { service: "app" },
    }),
  }),
});

export const { useRequestTeamWelcomeEmailMutation } = teamApi;
