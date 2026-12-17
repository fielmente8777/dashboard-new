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
    // The Razorpay keys on the Payment Gateway page. Seeing the secret or replacing the keys needs
    // a 6-digit code emailed to the person signed in. purpose: "view" | "change"
    sendKeysCode: build.mutation({
      query: ({ hid, purpose }) => ({ url: "/api/v1/booking-engine/payment-keys/code", method: "POST", body: { hid: String(hid), purpose } }),
      transformResponse: data,
      extraOptions: APP,
    }),
    // -> { keyId, keySecret }. Not cached anywhere: the dialog keeps it only while open.
    revealKeys: build.mutation({
      query: ({ hid, code }) => ({ url: "/api/v1/booking-engine/payment-keys/reveal", method: "POST", body: { hid: String(hid), code } }),
      transformResponse: data,
      extraOptions: APP,
    }),
    // -> the new settings (the secret is never in them)
    changeKeys: build.mutation({
      query: ({ hid, code, keyId, keySecret }) => ({
        url: "/api/v1/booking-engine/payment-keys",
        method: "PUT",
        body: { hid: String(hid), code, keyId, keySecret },
      }),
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

export const {
  useGetEngineSettingsQuery,
  useUpdateEngineSettingsMutation,
  useSendKeysCodeMutation,
  useRevealKeysMutation,
  useChangeKeysMutation,
} = engineSettingsApi;
