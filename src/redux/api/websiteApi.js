import { baseApi } from "./baseApi";

// The hotel's website content on gian-new (/api/v1/website), over nexon's WebsiteData, so the
// live hotel websites show every change at once.
//   gallery: { categories: [{ name, images: [link], required }], engineBanner: link | null }
//   content (faq | events | blogs | offers): { section, max, items: [{ key, ...fields }] }
//   policies: { privacy, cancellation, terms } (HTML)
//   profile: { footer, social: { facebook: { url, show } ... }, reviews, tracking }
const APP = { service: "app" };
const data = (response) => response?.data ?? null;
const api = baseApi.enhanceEndpoints({ addTagTypes: ["WebsiteGallery", "RoomType", "WebsiteContent", "WebsitePolicies", "WebsiteProfile"] });

// the gallery answer of a change is the whole new gallery: put it straight in the cache
const updateCache = (hid) => async (_arg, { dispatch, queryFulfilled }) => {
  try {
    const { data: gallery } = await queryFulfilled;
    if (gallery) dispatch(websiteApi.util.upsertQueryData("getGallery", hid, gallery));
  } catch {
    // the error is shown by the page
  }
};

// a content change answers the whole new list: put it in the cache. When someone else changed the
// list meanwhile (409 CONTENT_CHANGED), load it again so the page shows what is there now.
const updateList = ({ section, hid }, { dispatch, queryFulfilled }) =>
  queryFulfilled.then(
    ({ data: list }) => list && dispatch(websiteApi.util.upsertQueryData("getWebsiteContent", { section, hid }, list)),
    (failure) => {
      if (failure?.error?.status === 409) dispatch(websiteApi.util.invalidateTags([{ type: "WebsiteContent", id: section }]));
    },
  );
const upsertInto = (endpoint) => (arg, { dispatch, queryFulfilled }) =>
  queryFulfilled.then(
    ({ data: value }) => value && dispatch(websiteApi.util.upsertQueryData(endpoint, arg.hid, value)),
    () => {},
  );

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
    // ── FAQ, events, blogs, offers ─────────────────────────────────────
    // { section, hid }
    getWebsiteContent: build.query({
      query: ({ section, hid }) => ({ url: `/api/v1/website/content/${section}`, params: { hid } }),
      transformResponse: data,
      providesTags: (_r, _e, { section }) => [{ type: "WebsiteContent", id: section }],
      extraOptions: APP,
    }),
    // { section, hid, item }
    addWebsiteContent: build.mutation({
      query: ({ section, hid, item }) => ({ url: `/api/v1/website/content/${section}`, method: "POST", body: { hid, item } }),
      transformResponse: data,
      onQueryStarted: updateList,
      extraOptions: APP,
    }),
    // { section, hid, key, item }
    updateWebsiteContent: build.mutation({
      query: ({ section, hid, key, item }) => ({ url: `/api/v1/website/content/${section}/${key}`, method: "PUT", body: { hid, item } }),
      transformResponse: data,
      onQueryStarted: updateList,
      extraOptions: APP,
    }),
    // { section, hid, key }
    deleteWebsiteContent: build.mutation({
      query: ({ section, hid, key }) => ({ url: `/api/v1/website/content/${section}/${key}`, method: "DELETE", params: { hid } }),
      transformResponse: data,
      onQueryStarted: updateList,
      extraOptions: APP,
    }),
    // { section, hid, keys: every key, in the new order }
    reorderWebsiteContent: build.mutation({
      query: ({ section, hid, keys }) => ({ url: `/api/v1/website/content/${section}/order`, method: "PUT", body: { hid, keys } }),
      transformResponse: data,
      onQueryStarted: updateList,
      extraOptions: APP,
    }),

    // ── policies, profile ──────────────────────────────────────────────
    getWebsitePolicies: build.query({
      query: (hid) => ({ url: "/api/v1/website/policies", params: { hid } }),
      transformResponse: data,
      providesTags: ["WebsitePolicies"],
      extraOptions: APP,
    }),
    // { hid, privacy?, cancellation?, terms? } (only the ones sent change)
    updateWebsitePolicies: build.mutation({
      query: (body) => ({ url: "/api/v1/website/policies", method: "PATCH", body }),
      transformResponse: data,
      onQueryStarted: upsertInto("getWebsitePolicies"),
      extraOptions: APP,
    }),
    getWebsiteProfile: build.query({
      query: (hid) => ({ url: "/api/v1/website/profile", params: { hid } }),
      transformResponse: data,
      providesTags: ["WebsiteProfile"],
      extraOptions: APP,
    }),
    // { hid, footer?, social?, reviews?, tracking? } (only the fields sent change)
    updateWebsiteProfile: build.mutation({
      query: (body) => ({ url: "/api/v1/website/profile", method: "PATCH", body }),
      transformResponse: data,
      onQueryStarted: upsertInto("getWebsiteProfile"),
      extraOptions: APP,
    }),
  }),
});

export const {
  useGetWebsiteContentQuery,
  useAddWebsiteContentMutation,
  useUpdateWebsiteContentMutation,
  useDeleteWebsiteContentMutation,
  useReorderWebsiteContentMutation,
  useGetWebsitePoliciesQuery,
  useUpdateWebsitePoliciesMutation,
  useGetWebsiteProfileQuery,
  useUpdateWebsiteProfileMutation,
  useGetPropertyPhotosQuery,
  useGetGalleryQuery,
  useAddGalleryImagesMutation,
  useRemoveGalleryImageMutation,
  useReorderGalleryMutation,
  useSetEngineBannerMutation,
  useUploadWebsitePhotoMutation,
} = websiteApi;
