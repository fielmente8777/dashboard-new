import { baseApi } from "./baseApi";

// The booking engine's hotel side, on gian-new (/api/v1/booking-desk). It writes nexon's own
// collections in nexon's shapes, so the live booking engine, Google Hotel Ads links and old pages
// all read what is saved here. Answers come as { data, meta }.
const APP = { service: "app" };
const data = (response) => response?.data ?? null;

const api = baseApi.enhanceEndpoints({
  addTagTypes: ["Inventory", "Price", "MealPackage", "AdPackage", "Engine"],
});

// saved photo links; an old http:// one is read over https so it can be saved again on edit
const secure = (urls) => (urls || []).map((u) => String(u).replace(/^http:\/\//i, "https://"));

// gian-new package views -> the field names the pages have always used
const mealView = (p) => ({
  ...p,
  planId: p.id,
  packageName: p.name,
  packageDesc: p.description,
  packagePrice: p.price,
  packageImage: secure(p.images),
  planStart: p.validFrom,
  planEnd: p.validTo,
});
const holidayView = (p) => ({
  ...p,
  packageId: p.id,
  packageName: p.name,
  packageDesc: p.description,
  packagePrice: p.price,
  packageImage: secure(p.images),
  packageStart: p.validFrom,
  packageEnd: p.validTo,
});

// { slot: { date: "12" } } edits -> [{ slot, values: { date: 12 } }]; empty cells are left alone
const toChanges = (edits) =>
  Object.entries(edits)
    .map(([slot, values]) => ({
      slot: String(slot),
      values: Object.fromEntries(
        Object.entries(values)
          .filter(([, v]) => v !== "" && v !== null && v !== undefined)
          .map(([date, v]) => [date, Math.round(Number(v))]),
      ),
    }))
    .filter((c) => Object.keys(c.values).length > 0);

export const bookingEngineApi = api.injectEndpoints({
  endpoints: (build) => ({
    // --- inventory and prices: one window of nights for every room type ---
    // { hid, from?, days? } -> { inventory: { slot: { date: left } }, price: { slot: { date: rupees } },
    //                            names: { slot: name }, units: { slot: rooms }, prev, next }
    getCalendar: build.query({
      query: ({ hid, from, days = 7 }) => ({
        url: "/api/v1/booking-desk/calendar",
        params: { hid, days, ...(from ? { from } : {}) },
      }),
      transformResponse: (response) => {
        const cal = response?.data;
        const out = { inventory: {}, price: {}, names: {}, units: {}, prev: cal?.prev, next: cal?.next, from: cal?.from };
        for (const room of cal?.rooms ?? []) {
          out.names[room.slot] = room.name;
          out.units[room.slot] = room.units;
          out.inventory[room.slot] = {};
          out.price[room.slot] = {};
          for (const night of room.nights) {
            out.inventory[room.slot][night.date] = night.left;
            out.price[room.slot][night.date] = night.price;
          }
        }
        return out;
      },
      providesTags: ["Inventory", "Price"],
      extraOptions: APP,
    }),

    // { hid, edits: { slot: { date: value } } }
    saveInventory: build.mutation({
      query: ({ hid, edits }) => ({ url: "/api/v1/booking-desk/inventory", method: "PATCH", body: { hid: String(hid), changes: toChanges(edits) } }),
      transformResponse: data,
      invalidatesTags: ["Inventory"],
      extraOptions: APP,
    }),
    savePrices: build.mutation({
      query: ({ hid, edits }) => ({ url: "/api/v1/booking-desk/prices", method: "PATCH", body: { hid: String(hid), changes: toChanges(edits) } }),
      transformResponse: data,
      invalidatesTags: ["Price"],
      extraOptions: APP,
    }),

    // --- meal (price) packages ---
    getMealPackages: build.query({
      query: (hid) => ({ url: "/api/v1/booking-desk/meal-plans", params: { hid } }),
      transformResponse: (response) => (response?.data ?? []).map(mealView),
      providesTags: ["MealPackage"],
      extraOptions: APP,
    }),
    // { hid, name, description, price, images: [https], validFrom, validTo, perRoom }
    createMealPackage: build.mutation({
      query: (body) => ({ url: "/api/v1/booking-desk/meal-plans", method: "POST", body }),
      transformResponse: data,
      invalidatesTags: ["MealPackage"],
      extraOptions: APP,
    }),
    // { id, ...the same body as create } (every field is replaced)
    updateMealPackage: build.mutation({
      query: ({ id, ...body }) => ({ url: `/api/v1/booking-desk/meal-plans/${id}`, method: "PUT", body }),
      transformResponse: data,
      invalidatesTags: ["MealPackage"],
      extraOptions: APP,
    }),
    // { hid, planId }
    deleteMealPackage: build.mutation({
      query: ({ hid, planId }) => ({ url: `/api/v1/booking-desk/meal-plans/${planId}`, method: "DELETE", params: { hid } }),
      invalidatesTags: ["MealPackage"],
      extraOptions: APP,
    }),

    // --- holiday (ad) packages ---
    getAdPackages: build.query({
      query: (hid) => ({ url: "/api/v1/booking-desk/packages", params: { hid } }),
      transformResponse: (response) => (response?.data ?? []).map(holidayView),
      providesTags: ["AdPackage"],
      extraOptions: APP,
    }),
    // { hid, name, description, inclusions, itinerary, guests, days, nights, price, images, validFrom, validTo, roomSlot }
    createAdPackage: build.mutation({
      query: (body) => ({ url: "/api/v1/booking-desk/packages", method: "POST", body }),
      transformResponse: data,
      invalidatesTags: ["AdPackage"],
      extraOptions: APP,
    }),
    // { id, ...the same body as create } (every field is replaced)
    updateAdPackage: build.mutation({
      query: ({ id, ...body }) => ({ url: `/api/v1/booking-desk/packages/${id}`, method: "PUT", body }),
      transformResponse: data,
      invalidatesTags: ["AdPackage"],
      extraOptions: APP,
    }),
    // { hid, packageId }
    deleteAdPackage: build.mutation({
      query: ({ hid, packageId }) => ({ url: `/api/v1/booking-desk/packages/${packageId}`, method: "DELETE", params: { hid } }),
      invalidatesTags: ["AdPackage"],
      extraOptions: APP,
    }),

    // one image (Blob/File, already shrunk by utils/imageCompress.js) -> { url, size, type }
    // folder: "packages" | "website" | "engine" | "rooms"
    uploadMediaImage: build.mutation({
      query: ({ hid, file, folder = "website" }) => ({
        url: "/api/v1/media/images",
        method: "POST",
        params: { hid, folder },
        headers: { "Content-Type": file.type || "image/webp" },
        body: file,
      }),
      transformResponse: data,
      extraOptions: APP,
    }),
  }),
});

export const {
  useGetCalendarQuery,
  useSaveInventoryMutation,
  useSavePricesMutation,
  useGetMealPackagesQuery,
  useCreateMealPackageMutation,
  useUpdateMealPackageMutation,
  useDeleteMealPackageMutation,
  useGetAdPackagesQuery,
  useCreateAdPackageMutation,
  useUpdateAdPackageMutation,
  useDeleteAdPackageMutation,
  useUploadMediaImageMutation,
} = bookingEngineApi;
