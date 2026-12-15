import { getToken } from "../../utils/session";
import {
  addProblemsMessage,
  fromTeamMember,
  toMemberChanges,
  toNewMemberRow,
} from "../../utils/teamMembers";
import { baseApi } from "./baseApi";

const api = baseApi.enhanceEndpoints({ addTagTypes: ["TeamUsers"] });
const app = { service: "app" };

// gian-new's access areas ({ id, keys }), needed to turn the form's flags into areas
const areasFor = async (baseQuery) => {
  const result = await baseQuery("/api/v1/team/members/options");
  return result.error ? { error: result.error } : { areas: result.data?.data?.areas ?? [] };
};

// The account's team.
// - getTeamUsers (nexon, token in the URL): names for "assigned to", "called by" and the like.
// - the Team page and adding, changing and removing people: gian-new (/api/v1/team/members), so
//   access is saved as gian-new's areas (the same list as the admin console) and the plan's
//   user limits apply. utils/teamMembers.js converts between the two shapes.
// A user is { _id, emailId, phone, displayName, userName, role, access_id (the password), isAdmin,
// createdAt, assigned_location: [{ hid, disPlayLocation, accessScope }] }
export const usersApi = api.injectEndpoints({
  endpoints: (build) => ({
    getTeamUsers: build.query({
      query: () => `/user/${getToken()}`,
      // view-only logins (role "viewer") are not team members: they never appear in
      // team lists or "Attempted by"; Team Management lists them on their own
      transformResponse: (response) => (response?.data || []).filter((user) => user?.role !== "viewer"),
      providesTags: ["TeamUsers"],
      extraOptions: { skipAuth: true },
    }),

    // The Team page (admins and Team management only), from gian-new:
    // { hotelName, properties, areas, frontDeskAreas, maxRows,
    //   users: [older shape + _id, kind, canEdit, canRemove, isYou] }
    getTeamPage: build.query({
      query: () => "/api/v1/team/members",
      transformResponse: (response) => {
        const page = response?.data ?? {};
        return { ...page, users: (page.members ?? []).map((m) => fromTeamMember(m, page.areas)) };
      },
      providesTags: ["TeamUsers"],
      extraOptions: app,
    }),

    // One person from the add form (older shape), saved by gian-new with its access areas.
    // The form asks for the welcome email itself. A full plan answers 409 TEAM_SEATS_FULL.
    createUser: build.mutation({
      async queryFn(user, _api, _extra, baseQuery) {
        const { areas, error } = await areasFor(baseQuery);
        if (error) return { error };
        const result = await baseQuery({
          url: "/api/v1/team/members",
          method: "POST",
          body: { rows: [toNewMemberRow(user, areas)], sendWelcome: false },
        });
        if (result.error) return { error: result.error };
        const answer = result.data?.data;
        if (answer?.rejected || answer?.failed?.length) {
          const message = answer.rejected ? addProblemsMessage(answer) : answer.failed[0].message;
          return { error: { status: 400, data: { success: false, error: { code: "TEAM_MEMBER_INVALID", message } } } };
        }
        return { data: answer?.created?.[0] ?? null };
      },
      invalidatesTags: ["TeamUsers"],
      extraOptions: app,
    }),

    // The edit form's body (older shape, with `_id`). An empty password keeps it.
    updateUser: build.mutation({
      async queryFn(user, _api, _extra, baseQuery) {
        const { areas, error } = await areasFor(baseQuery);
        if (error) return { error };
        const result = await baseQuery({
          url: `/api/v1/team/members/${user._id}`,
          method: "PATCH",
          body: toMemberChanges(user, areas),
        });
        return result.error ? { error: result.error } : { data: result.data?.data ?? null };
      },
      invalidatesTags: ["TeamUsers"],
      extraOptions: app,
    }),

    // by gian-new user id (`_id`)
    deleteUser: build.mutation({
      query: (id) => ({
        url: `/api/v1/team/members/${id}`,
        method: "DELETE",
      }),
      transformResponse: (response) => response?.data ?? null,
      invalidatesTags: ["TeamUsers"],
      extraOptions: app,
    }),
  }),
});

export const {
  useGetTeamUsersQuery,
  useGetTeamPageQuery,
  useCreateUserMutation,
  useUpdateUserMutation,
  useDeleteUserMutation,
} = usersApi;
