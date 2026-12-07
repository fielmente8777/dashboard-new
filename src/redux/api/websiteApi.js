import { baseApi } from "./baseApi";

// The hotel's website content on gian-new (/api/v1/website), over nexon's WebsiteData, so the
// live hotel websites show every change at once. Gallery first; the other sections follow.
//   gallery: { categories: [{ name, images: [link], required }], engineBanner: link | null }
const APP = { service: "app" };
const data = (response) => response?.data ?? null;
const api = baseApi.enhanceEndpoints({ addTagTypes: ["WebsiteGallery", "RoomType"] });

// the gallery answer of a change is the whole new gallery: put it straight in the cache
const updateCache = (hid) => async (_arg, { dispatch, queryFulfilled }) => {
  try {
    const { data: gallery } = await queryFulfilled;
    if (gallery) dispatch(websiteApi.util.upsertQueryData("getGallery", hid, gallery));
  } catch {
    // the error is shown by the page
  }
};

export const websiteApi = api.injectEndpoints({
  endpoints: (build) => ({
    // every photo of the property in one answer (one source for Gallery, the AI knowledge base
    // and the booking engine): { categories, engineBanner, rooms: [{ id, name, type, photos }] }
    getPropertyPhotos: build.query({
      query: (hid) => ({ url: "/api/v1/website/photos", params: { hid } }),
      transformResponse: data,
      providesTags: ["WebsiteGallery", "RoomType"],
      extraOptions: APP,
    }),
    getGallery: build.query({
      query: (hid) => ({ url: "/api/v1/website/gallery", params: { hid } }),
      transformResponse: data,
      providesTags: ["WebsiteGallery"],
      extraOptions: APP,
    }),
    // { hid, category, images: [link] } (a new category is made)
    addGalleryImages: build.mutation({
      query: (body) => ({ url: "/api/v1/website/gallery/images", method: "POST", body }),
      transformResponse: data,
      onQueryStarted: (arg, api2) => updateCache(arg.hid)(arg, api2),
      extraOptions: APP,
    }),
    // { hid, category, image }
    removeGalleryImage: build.mutation({
      query: (body) => ({ url: "/api/v1/website/gallery/images", method: "DELETE", body }),
      transformResponse: data,
      onQueryStarted: (arg, api2) => updateCache(arg.hid)(arg, api2),
      extraOptions: APP,
    }),
    // { hid, category, images: [link] in the new order }
    reorderGallery: build.mutation({
      query: (body) => ({ url: "/api/v1/website/gallery/order", method: "PUT", body }),
      transformResponse: data,
      onQueryStarted: (arg, api2) => updateCache(arg.hid)(arg, api2),
      extraOptions: APP,
    }),
    // { hid, image }: the booking engine's top banner
    setEngineBanner: build.mutation({
      query: (body) => ({ url: "/api/v1/website/engine-banner", method: "PUT", body }),
      transformResponse: data,
      onQueryStarted: (arg, api2) => updateCache(arg.hid)(arg, api2),
      extraOptions: APP,
    }),
    // one photo (already shrunk) for the website -> { url }
    uploadWebsitePhoto: build.mutation({
      query: ({ hid, file }) => ({
        url: "/api/v1/media/images",
        method: "POST",
        params: { hid, folder: "website" },
        headers: { "Content-Type": file.type || "image/webp" },
        body: file,
      }),
      transformResponse: data,
      extraOptions: APP,
    }),
  }),
});

export const {
  useGetPropertyPhotosQuery,
  useGetGalleryQuery,
  useAddGalleryImagesMutation,
  useRemoveGalleryImageMutation,
  useReorderGalleryMutation,
  useSetEngineBannerMutation,
  useUploadWebsitePhotoMutation,
} = websiteApi;
