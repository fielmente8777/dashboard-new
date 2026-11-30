import { baseApi } from "./baseApi";

// gian-new's /api/v1/team, with the dashboard's own token. Answers { success, data }.
const APP = { service: "app" };
const data = (response) => response?.data ?? response;

const api = baseApi.enhanceEndpoints({ addTagTypes: ["TeamUsers", "TeamActivity"] });

export const teamApi = api.injectEndpoints({
  endpoints: (build) => ({
    // The "your Eazotel dashboard account is ready" email for a member nexon just created.
    // outcome: queued | already_queued | already_sent | cooldown | busy. Never holds the password.
    requestTeamWelcomeEmail: build.mutation({
      query: ({ email, resend = false }) => ({
        url: "/api/v1/team/welcome-email",
        method: "POST",
        body: { email, resend },
      }),
      transformResponse: (response) => response?.data?.outcome ?? null,
      extraOptions: APP,
    }),

    // What the signed-in user may give new members: { hotelName, properties: [{ hid, name }],
    // areas: [{ id, label }], maxRows }. Admins get everything; others only what they have.
    getTeamAddOptions: build.query({
      query: () => "/api/v1/team/members/options",
      transformResponse: data,
      extraOptions: APP,
    }),

    // The "Add several" table. rows: [{ name, email, phone, password, locations: [{ hid, areas }] }].
    // -> { rejected, problems: [{ row, field, message }], created: [...], failed: [...] }
    addTeamMembers: build.mutation({
      query: ({ rows, sendWelcome = true, checkOnly = false }) => ({
        url: "/api/v1/team/members",
        method: "POST",
        body: { rows, sendWelcome, checkOnly },
      }),
      transformResponse: data,
      invalidatesTags: (result, error, { checkOnly }) => (checkOnly ? [] : ["TeamUsers", "TeamActivity"]),
      extraOptions: APP,
    }),

    // What this account's own team did, newest first: { items, nextCursor }. Lines by Eazotel
    // staff are never sent here (they are for the admin console). member = one person's id.
    getTeamActivity: build.query({
      query: ({ before, member, limit = 50 } = {}) => ({
        url: "/api/v1/team/activity",
        params: { limit, ...(before ? { before } : {}), ...(member ? { member } : {}) },
      }),
      transformResponse: data,
      providesTags: ["TeamActivity"],
      extraOptions: APP,
    }),
  }),
});

export const {
  useRequestTeamWelcomeEmailMutation,
  useGetTeamAddOptionsQuery,
  useAddTeamMembersMutation,
  useGetTeamActivityQuery,
} = teamApi;
