import { baseApi } from "./baseApi";

const NODE = { service: "node" };
const URL = "/api/v1/whatsapp/guest-messages";
const docs = (response) => response?.result?.docs ?? null;

// The WhatsApp messages guests get by themselves around their stay
// (gian: src/services/guestMessages).
export const guestMessagesApi = baseApi.enhanceEndpoints({ addTagTypes: ["GuestMessages"] }).injectEndpoints({
  endpoints: (build) => ({
    // hid -> { available, connected, hotelName, reviewLink, checkInTime, timeZone,
    //          messages: [{ kind, on, preview, button, approval: { status, reason } | null }],
    //          recent: { sent30, failed30, last: [{ kind, bookingId, status, reason, at }] } }
    getGuestMessages: build.query({
      query: (hid) => ({ url: URL, params: { hid } }),
      transformResponse: docs,
      providesTags: ["GuestMessages"],
      extraOptions: NODE,
    }),

    // { hid, on: { confirmed, arrival, thanks }, reviewLink, checkInTime, timeZone }
    saveGuestMessages: build.mutation({
      query: ({ hid, ...body }) => ({ url: URL, method: "PUT", params: { hid }, body }),
      transformResponse: docs,
      invalidatesTags: ["GuestMessages"],
      extraOptions: NODE,
    }),
  }),
});

export const { useGetGuestMessagesQuery, useSaveGuestMessagesMutation } = guestMessagesApi;
