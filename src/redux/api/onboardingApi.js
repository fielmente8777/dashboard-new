import { baseApi } from "./baseApi";

export const onboardingApi = baseApi.injectEndpoints({
  endpoints: (build) => ({
    // Sets up the signed-in account in one call (gian-new): profile, first
    // location, website, booking engine and the 14-day trial. Replaced nexon
    // /eazotel/createwebsite + gian /api/v1/onboarding. Safe to repeat: a retry
    // finishes what is missing. -> { ndid, hid, domain, links, created }
    createAccount: build.mutation({
      query: (form) => ({
        url: "/api/v1/accounts",
        method: "POST",
        body: {
          hotelName: form.hotelName,
          hotelEmail: form.hotelEmail,
          hotelPhone: form.hotelPhone,
          category: form.accommodationType || "hotel",
          city: form.city,
          state: form.state,
          country: form.country,
          pinCode: form.pinCode || undefined,
          currency: form.currency || "INR",
        },
      }),
      transformResponse: (response) => response?.data,
      extraOptions: { service: "app" },
    }),
  }),
});

export const { useCreateAccountMutation } = onboardingApi;
