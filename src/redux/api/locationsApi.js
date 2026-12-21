import { baseApi } from "./baseApi";

export const locationsApi = baseApi.injectEndpoints({
  endpoints: (build) => ({
    // Adds a hotel location to the account (gian-new; replaced nexon's
    // /multilocation/addlocations/dashboard). The new location gets the first
    // one's website content and its own booking engine.
    // { name, category, phone, email, address, city, state, country, pinCode } -> { data: { hid, name } }
    addLocation: build.mutation({
      query: (body) => ({ url: "/api/v1/properties", method: "POST", body }),
      extraOptions: { service: "app" },
    }),

    // Properties on Google Maps by name, as the website's sign-up finds them (gian, public, each
    // search is paid: 30 per 10 minutes). [{ placeId, title, fullAddress, rating, thumbnail, details }]
    lookupProperty: build.query({
      query: (q) => ({ url: "/api/v1/onboarding/lookup", params: { q } }),
      transformResponse: (response) => response?.result?.matches ?? [],
      keepUnusedDataFor: 600,
      extraOptions: { service: "node", skipAuth: true },
    }),
  }),
});

export const { useAddLocationMutation, useLookupPropertyQuery } = locationsApi;
