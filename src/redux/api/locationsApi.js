import { baseApi } from "./baseApi";

export const locationsApi = baseApi.injectEndpoints({
  endpoints: (build) => ({
    // Adds a hotel location to the account (gian-new; replaced nexon's
    // /multilocation/addlocations/dashboard). The new location gets the first
    // one's website content and its own booking engine.
    // { local (the hotel's name), city, state, country, pincode }
    addLocation: build.mutation({
      query: ({ local, city, state, country, pincode }) => ({
        url: "/api/v1/properties",
        method: "POST",
        body: { name: local, city, state, country, pinCode: pincode || undefined },
      }),
      extraOptions: { service: "app" },
    }),
  }),
});

export const { useAddLocationMutation } = locationsApi;
