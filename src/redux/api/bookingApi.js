import { baseApi } from "./baseApi";

// Bookings, on gian-new (/api/v1/booking-desk and /api/v1/front-desk). Bookings come back in
// nexon's own document shape (guestInfo, price, payment, Bookings…), so the pages read them as before.
const APP = { service: "app" };

// a filter's payment status ("1" | "2" | "3", as the page has always sent it) -> gian-new's name
const PAYMENT_STATUS = { 1: "pending", 2: "part_paid", 3: "paid" };
// gian-new hands out at most 100 a page; the pages show and search every booking
const PAGE = 100;
const MAX_PAGES = 100;

// filter: null | { type: "dates", from, to } | { type: "bookingId", id } | { type: "payment", status }
const toParams = (hid, filter) => {
  const params = { hid: String(hid), limit: PAGE };
  if (filter?.type === "dates") Object.assign(params, { from: filter.from, to: filter.to });
  if (filter?.type === "bookingId") params.ref = String(filter.id || "").trim().toUpperCase();
  if (filter?.type === "payment" && PAYMENT_STATUS[filter.status]) params.status = PAYMENT_STATUS[filter.status];
  return params;
};

const api = baseApi.enhanceEndpoints({ addTagTypes: ["Booking", "Room", "Lead", "Inventory", "FrontDesk"] });

export const bookingApi = api.injectEndpoints({
  endpoints: (build) => ({
    // { hid, filter? } - every booking of the hotel (or the filtered ones), oldest first as the
    // pages have always had them. Read 100 a page until the last.
    getBookings: build.query({
      async queryFn({ hid, filter }, _api, _extra, fetchPage) {
        const params = toParams(hid, filter);
        const all = [];
        for (let page = 1; page <= MAX_PAGES; page += 1) {
          const result = await fetchPage({ url: "/api/v1/booking-desk/bookings", params: { ...params, page } });
          if (result.error) return { error: result.error };
          const items = result.data?.data ?? [];
          all.push(...items);
          const total = Number(result.data?.meta?.total) || 0;
          if (items.length < PAGE || all.length >= total) break;
        }
        return { data: all.reverse() };
      },
      providesTags: ["Booking"],
      extraOptions: APP,
    }),

    // Saves a booking made in the dashboard (New booking, a lead's Convert to booking):
    // { hid, guest, checkIn, checkOut, adults, children, room: { slot, qty } | null, price, payment,
    //   specialRequest, createdVia, createdByName, leadId?, guestId? } -> { bookingId, inventoryShort }
    createReservation: build.mutation({
      query: (body) => ({ url: "/api/v1/booking-desk/bookings", method: "POST", body }),
      transformResponse: (response) => response?.data ?? null,
      invalidatesTags: ["Booking", "Lead", "Inventory", "FrontDesk"],
      extraOptions: APP,
    }),

    // Changes a stay's dates and/or room (front desk drag, Extend stay):
    // { hid, bookingId, checkIn, checkOut, fromRoom?, toRoom? }. gian-new re-prices it, sets the
    // payment status and moves the booking engine's room stock night by night.
    changeStay: build.mutation({
      query: ({ bookingId, hid, ...body }) => ({
        url: `/api/v1/front-desk/bookings/${encodeURIComponent(bookingId)}/stay`,
        method: "PATCH",
        body: { hid: String(hid), ...body },
      }),
      transformResponse: (response) => response?.data ?? null,
      invalidatesTags: ["Booking", "Room", "Inventory", "FrontDesk"],
      extraOptions: APP,
    }),
  }),
});

export const { useGetBookingsQuery, useCreateReservationMutation, useChangeStayMutation } = bookingApi;
