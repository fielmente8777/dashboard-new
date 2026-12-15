import { baseApi } from "./baseApi";

// gian-new: src/modules/business-categories
const APP = { service: "app" };

const api = baseApi.enhanceEndpoints({ addTagTypes: ["BusinessCategory"] });

// What kind of business the account is (hotel, resort, travel company ...).
export const businessCategoryApi = api.injectEndpoints({
  endpoints: (build) => ({
    // -> { current: { code, name } | null, categories: [{ code, name }], canChange }
    getBusinessCategory: build.query({
      query: () => "/api/v1/business-categories/mine",
      transformResponse: (response) => response?.data ?? null,
      providesTags: ["BusinessCategory"],
      extraOptions: APP,
    }),

    // { code } from the list, or { name } typed under "Other" (added for everyone) -> same as above
    setBusinessCategory: build.mutation({
      query: (choice) => ({ url: "/api/v1/business-categories/mine", method: "PUT", body: choice }),
      transformResponse: (response) => response?.data ?? null,
      async onQueryStarted(_choice, { dispatch, queryFulfilled }) {
        try {
          const { data } = await queryFulfilled;
          if (data) dispatch(businessCategoryApi.util.upsertQueryData("getBusinessCategory", undefined, data));
        } catch {
          // the card shows the error toast and keeps the last answer
        }
      },
      extraOptions: APP,
    }),
  }),
});

export const { useGetBusinessCategoryQuery, useSetBusinessCategoryMutation } = businessCategoryApi;
