import { baseApi } from "./baseApi";

// Guest requests (GRM) on gian-new: /api/v1/grm/*. The hotel's own sign-in is sent;
// the user needs Guest requests (GRM) access for the property.
// The pages count and filter the list themselves, so read the newest 200 at once.
const LIST_LIMIT = 200;

export const grmApi = baseApi.injectEndpoints({
  endpoints: (build) => ({
    // { hid } - the requests guests raised at this property, newest first
    getGuestRequests: build.query({
      query: ({ hid }) => ({ url: "/api/v1/grm/requests", params: { hid, limit: LIST_LIMIT } }),
      transformResponse: (response) => response?.data || [],
      extraOptions: { service: "app" },
    }),

    // { hid } - the emergency alerts guests raised at this property, newest first
    getEmergencyRequests: build.query({
      query: ({ hid }) => ({ url: "/api/v1/grm/emergencies", params: { hid, limit: LIST_LIMIT } }),
      transformResponse: (response) => response?.data || [],
      extraOptions: { service: "app" },
    }),

    // { hid, page } - guests' reviews at the end of their stay, newest first:
    // { items: [{ bookingId, roomNumber, guestName, guestPhoneNumber, rating 1-5, comment, suggestion, updatedAt }],
    //   total, average, page, limit }
    getGuestFeedback: build.query({
      query: ({ hid, page = 1 }) => ({ url: "/api/v1/grm/feedback", params: { hid, page, limit: 20 } }),
      transformResponse: (response) => ({ items: response?.data || [], ...(response?.meta || {}) }),
      extraOptions: { service: "app" },
    }),

    // { hid, requestId, status } - status is one of REQUEST_STATUSES in pages/Grm/constants
    updateRequestStatus: build.mutation({
      query: ({ hid, requestId, status }) => ({
        url: `/api/v1/grm/requests/${encodeURIComponent(requestId)}`,
        method: "PATCH",
        body: { hid, status },
      }),
      extraOptions: { service: "app" },
    }),
  }),
});

export const {
  useGetGuestRequestsQuery,
  useGetEmergencyRequestsQuery,
  useUpdateRequestStatusMutation,
  useGetGuestFeedbackQuery,
} = grmApi;
