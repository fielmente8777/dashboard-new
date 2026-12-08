import { baseApi } from "./baseApi";

// The booking engine settings of a property on gian-new (/api/v1/booking-engine/settings): what
// the guest booking page offers and shows. Eazotel staff edit the same settings in the admin
// console. The Razorpay Key Secret is write-only: the answer only says hasRazorpaySecret.
const APP = { service: "app" };
const data = (response) => response?.data ?? null;
const api = baseApi.enhanceEndpoints({ addTagTypes: ["EngineSettings"] });

export const engineSettingsApi = api.injectEndpoints({
  endpoints: (build) => ({
    getEngineSettings: build.query({
      query: (hid) => ({ url: "/api/v1/booking-engine/settings", params: { hid } }),
      transformResponse: data,
      providesTags: (_result, _error, hid) => [{ type: "EngineSettings", id: hid }],
      extraOptions: APP,
    }),
    // { hid, ...only the fields that changed } -> the new settings
    updateEngineSettings: build.mutation({
      query: (body) => ({ url: "/api/v1/booking-engine/settings", method: "PATCH", body }),
      transformResponse: data,
      onQueryStarted: (arg, { dispatch, queryFulfilled }) =>
        queryFulfilled.then(
          ({ data: settings }) => settings && dispatch(engineSettingsApi.util.upsertQueryData("getEngineSettings", arg.hid, settings)),
          () => {},
        ),
      extraOptions: APP,
    }),
  }),
});

export const { useGetEngineSettingsQuery, useUpdateEngineSettingsMutation } = engineSettingsApi;
