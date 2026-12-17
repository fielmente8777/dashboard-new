import { baseApi } from "./baseApi";

// The Front Desk on gian-new (/api/v1/front-desk), over nexon's Rooms and Bookings. The answers are
// turned into nexon's shapes here, so the tape chart logic (pages/FrontDesk/tapeChartModel.js,
// tested) is the same whatever the backend. Changing a stay's nights is bookingApi.changeStay
// (gian-new /front-desk/bookings/:id/stay): it re-prices the booking and moves the room stock.
const APP = { service: "app" };
const TAGS = ["FrontDesk", "Room", "Booking", "RoomType"];
const api = baseApi.enhanceEndpoints({ addTagTypes: TAGS });

const toRoom = (r) => ({
  roomType: r.roomType,
  roomName: r.typeName || r.name,
  noOfRooms: String(r.units),
  roomNumbers: r.roomNumbers,
  inMaintanance: r.blocks.map((b) => ({ roomNumber: b.roomNumber, Message: b.reason, start: b.start, end: b.end })),
});

const toBooking = (b) => ({
  bookingId: b.bookingId,
  checkIn: b.checkIn,
  checkOut: b.checkOut,
  roomNumbers: b.roomNumbers,
  guestInfo: { guestName: b.guest.name, Phone: b.guest.phone, EmailId: b.guest.email },
  Adults: b.adults,
  Kids: b.children,
  Bookings: b.booked.map((x) => ({ RoomType: x.roomType, Qty: x.qty })),
  payment: { Status: b.paymentStatus },
  price: { Total: b.total, amountPay: b.paid },
  isCheckedIn: b.checkedIn,
  isCheckedOut: b.checkedOut,
  createdVia: b.createdVia,
});

export const frontDeskApi = api.injectEndpoints({
  endpoints: (build) => ({
    // { rooms, bookings } in nexon's shapes; stays that check out on or after `from`
    getFrontDesk: build.query({
      query: ({ hid, from }) => ({ url: "/api/v1/front-desk", params: { hid, from } }),
      transformResponse: (response) => ({
        rooms: (response?.data?.rooms ?? []).map(toRoom),
        bookings: (response?.data?.bookings ?? []).map(toBooking),
      }),
      providesTags: ["FrontDesk"],
      extraOptions: APP,
    }),
    // { hid, roomNumber, first, last, reason }
    addBlock: build.mutation({
      query: (body) => ({ url: "/api/v1/front-desk/blocks", method: "POST", body }),
      invalidatesTags: TAGS,
      extraOptions: APP,
    }),
    // { hid, block: { roomNumber, reason, start, end }, toRoom, first }
    moveBlock: build.mutation({
      query: (body) => ({ url: "/api/v1/front-desk/blocks", method: "PATCH", body }),
      invalidatesTags: TAGS,
      extraOptions: APP,
    }),
    // { hid, block }
    removeBlock: build.mutation({
      query: (body) => ({ url: "/api/v1/front-desk/blocks", method: "DELETE", body }),
      invalidatesTags: TAGS,
      extraOptions: APP,
    }),
    // { hid, bookingId, fromRoom (null = no room yet), toRoom }: same nights
    moveStayRoom: build.mutation({
      query: ({ bookingId, ...body }) => ({ url: `/api/v1/front-desk/bookings/${encodeURIComponent(bookingId)}/room`, method: "POST", body }),
      invalidatesTags: TAGS,
      extraOptions: APP,
    }),
  }),
});

export const {
  useGetFrontDeskQuery,
  useAddBlockMutation,
  useMoveBlockMutation,
  useRemoveBlockMutation,
  useMoveStayRoomMutation,
} = frontDeskApi;
