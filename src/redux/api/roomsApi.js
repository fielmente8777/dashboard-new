import { baseApi } from "./baseApi";

// Room types of the booking engine, on gian-new (/api/v1/rooms). Phase 1 writes nexon's Rooms
// in its own shape, so every change shows at once on the live booking engine and in the pages
// that still read rooms from nexon (Reservation desk, Front desk: the "Room" tag).
//
// A room: { id, hid, slot, name, subheading, description, adults, children, units, roomNumbers,
//           price, weekendPricing: { enabled, weekday, weekend }, photos[], amenities[], tag }
const APP = { service: "app" };
const data = (response) => response?.data ?? null;

const api = baseApi.enhanceEndpoints({ addTagTypes: ["RoomType", "Room"] });

export const roomsApi = api.injectEndpoints({
  endpoints: (build) => ({
    // { maxRoomTypes, amenityGroups: [{ id, label, amenities: [{ key, label }] }] }
    getRoomCatalog: build.query({
      query: () => "/api/v1/rooms/catalog",
      transformResponse: data,
      keepUnusedDataFor: 24 * 60 * 60,
      extraOptions: APP,
    }),

    getRoomTypes: build.query({
      query: (hid) => ({ url: "/api/v1/rooms", params: { hid } }),
      transformResponse: (response) => response?.data ?? [],
      providesTags: ["RoomType"],
      extraOptions: APP,
    }),

    createRoomType: build.mutation({
      query: (room) => ({ url: "/api/v1/rooms", method: "POST", body: room }),
      transformResponse: data,
      invalidatesTags: ["RoomType", "Room"],
      extraOptions: APP,
    }),

    // { id, hid, ...only the fields that change }
    updateRoomType: build.mutation({
      query: ({ id, ...changes }) => ({ url: `/api/v1/rooms/${id}`, method: "PATCH", body: changes }),
      transformResponse: data,
      invalidatesTags: ["RoomType", "Room"],
      extraOptions: APP,
    }),

    deleteRoomType: build.mutation({
      query: ({ id, hid }) => ({ url: `/api/v1/rooms/${id}`, method: "DELETE", params: { hid } }),
      transformResponse: data,
      invalidatesTags: ["RoomType", "Room"],
      extraOptions: APP,
    }),

    // one photo (a Blob/File, already shrunk by utils/imageCompress.js) -> { url, size, type }
    uploadRoomPhoto: build.mutation({
      query: ({ hid, file }) => ({
        url: "/api/v1/media/images",
        method: "POST",
        params: { hid, folder: "rooms" },
        headers: { "Content-Type": file.type || "image/webp" },
        body: file,
      }),
      transformResponse: data,
      extraOptions: APP,
    }),
  }),
});

export const {
  useGetRoomCatalogQuery,
  useGetRoomTypesQuery,
  useCreateRoomTypeMutation,
  useUpdateRoomTypeMutation,
  useDeleteRoomTypeMutation,
  useUploadRoomPhotoMutation,
} = roomsApi;
