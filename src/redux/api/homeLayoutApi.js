import { baseApi } from "./baseApi";

// gian-new: src/modules/home-layout
const APP = { service: "app" };
const URL = "/api/v1/home-layout";

const api = baseApi.enhanceEndpoints({ addTagTypes: ["HomeLayout"] });

// Which blocks the home page shows for one property (Settings › Home page).
//   hid -> { hid, saved, canChange, headline, sections: [{ key, visible }], updatedAt, updatedBy }
// saved=false: nothing chosen yet; the home page then puts the connected apps first
// (pages/Home/homeLayout.js).
export const homeLayoutApi = api.injectEndpoints({
  endpoints: (build) => ({
    getHomeLayout: build.query({
      query: (hid) => ({ url: URL, params: { hid } }),
      transformResponse: (response) => response?.data ?? null,
      providesTags: (_r, _e, hid) => [{ type: "HomeLayout", id: hid }],
      extraOptions: APP,
    }),

    // { hid, headline, sections } -> the layout as saved
    saveHomeLayout: build.mutation({
      query: (body) => ({ url: URL, method: "PUT", body }),
      transformResponse: (response) => response?.data ?? null,
      invalidatesTags: (_r, _e, { hid }) => [{ type: "HomeLayout", id: hid }],
      extraOptions: APP,
    }),

    // hid -> back to automatic
    resetHomeLayout: build.mutation({
      query: (hid) => ({ url: URL, method: "DELETE", params: { hid } }),
      transformResponse: (response) => response?.data ?? null,
      invalidatesTags: (_r, _e, hid) => [{ type: "HomeLayout", id: hid }],
      extraOptions: APP,
    }),
  }),
});

export const { useGetHomeLayoutQuery, useSaveHomeLayoutMutation, useResetHomeLayoutMutation } = homeLayoutApi;
