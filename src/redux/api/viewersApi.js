import { baseApi } from "./baseApi";

// gian-new's /api/v1/viewers: the account's view-only logins (owner and admins only).
// A viewer = { id, userId, loginId, name, enabled, access: { hids, areas }, createdAt,
// createdBy, lastLoginAt, passwordChangedAt }. In `access`, null means "all" (also
// properties and areas added later).
// Making a login or a new password answers { viewer, password }: `password` is the one
// the server made, in that answer only (null when it was typed).
const APP = { service: "app" };
const data = (response) => response?.data ?? response;

const api = baseApi.enhanceEndpoints({ addTagTypes: ["Viewers", "TeamActivity"] });

export const viewersApi = api.injectEndpoints({
  endpoints: (build) => ({
    // -> { hotelName, properties: [{ hid, name }], areas: [{ id, label }], viewers }
    getViewers: build.query({
      query: () => "/api/v1/viewers",
      transformResponse: (response) => {
        const page = data(response) || {};
        return { properties: [], areas: [], viewers: [], ...page };
      },
      providesTags: ["Viewers"],
      extraOptions: APP,
    }),

    // name -> a free Login ID such as spectra.northwellness
    suggestViewerLoginId: build.query({
      query: (name) => ({ url: "/api/v1/viewers/suggest", params: { name } }),
      transformResponse: (response) => data(response)?.loginId || "",
      extraOptions: APP,
    }),

    // { name, loginId?, password?, access? } -> { viewer, password }
    createViewer: build.mutation({
      query: (body) => ({ url: "/api/v1/viewers", method: "POST", body }),
      transformResponse: data,
      invalidatesTags: ["Viewers", "TeamActivity"],
      extraOptions: APP,
    }),

    // "Add several": { viewers: [{ name?, loginId?, password? }], access?, checkOnly? } ->
    // { rejected, problems: [{ row, field, message }], created: [{ row, viewer, password }],
    //   failed: [{ row, loginId, code, message }] }. Every row is checked first; when any has a
    // problem nothing is made. Rows count from 0, in the order sent.
    addViewers: build.mutation({
      query: (body) => ({ url: "/api/v1/viewers/bulk", method: "POST", body }),
      transformResponse: data,
      invalidatesTags: (result) => (result && !result.rejected && result.created?.length ? ["Viewers", "TeamActivity"] : []),
      extraOptions: APP,
    }),

    // { id, password? } -> { viewer, password }; open sessions of that login end
    resetViewerPassword: build.mutation({
      query: ({ id, password }) => ({
        url: `/api/v1/viewers/${id}/reset-password`,
        method: "POST",
        body: password ? { password } : {},
      }),
      transformResponse: data,
      invalidatesTags: ["Viewers", "TeamActivity"],
      extraOptions: APP,
    }),

    // { id, enabled?, access? }: switch on/off, or change what it can see (signs it out)
    updateViewer: build.mutation({
      query: ({ id, ...body }) => ({ url: `/api/v1/viewers/${id}`, method: "PATCH", body }),
      transformResponse: data,
      invalidatesTags: ["Viewers", "TeamActivity"],
      extraOptions: APP,
    }),

    removeViewer: build.mutation({
      query: (id) => ({ url: `/api/v1/viewers/${id}`, method: "DELETE" }),
      transformResponse: data,
      invalidatesTags: ["Viewers", "TeamActivity"],
      extraOptions: APP,
    }),
  }),
});

export const {
  useGetViewersQuery,
  useLazySuggestViewerLoginIdQuery,
  useCreateViewerMutation,
  useAddViewersMutation,
  useResetViewerPasswordMutation,
  useUpdateViewerMutation,
  useRemoveViewerMutation,
} = viewersApi;

// true when an access choice can be saved: at least one property and one area (null = all)
export const isAccessComplete = (access) =>
  !access || ((!access.hids || access.hids.length > 0) && (!access.areas || access.areas.length > 0));

// "All properties · All areas" / "Lake View · Leads, Calls"
export const describeViewerAccess = (access, properties = [], areas = []) => {
  const names = new Map(properties.map((p) => [p.hid, p.name || p.hid]));
  const labels = new Map(areas.map((a) => [a.id, a.label]));
  const where = access?.hids ? access.hids.map((h) => names.get(h) || h).join(", ") : "All properties";
  const what = access?.areas ? access.areas.map((a) => labels.get(a) || a).join(", ") : "All areas";
  return { where, what };
};
