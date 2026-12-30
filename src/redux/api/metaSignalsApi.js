import { baseApi } from "./baseApi";

// The hotel's Meta Pixel, and its lead stages and bookings sent back to Meta. Served by gian
// ("node"): /api/v1/meta-signals (gian/src/services/metaSignals). Owners and admins only, and
// only for accounts it is switched on for.
const BASE = "/api/v1/meta-signals";
const NODE = { service: "node" };
const doc = (response) => response?.result?.doc ?? null;

export const metaSignalsApi = baseApi.enhanceEndpoints({ addTagTypes: ["MetaSignals"] }).injectEndpoints({
  endpoints: (build) => ({
    // hid -> { on, canManage }
    getMetaSignalsAccess: build.query({
      query: (hid) => ({ url: `${BASE}/access`, params: { hid } }),
      transformResponse: doc,
      keepUnusedDataFor: 600,
      extraOptions: NODE,
    }),

    // hid -> { pixelId, token: { set, hint }, crmOn, whatsappOn, whatsappConnected, problem, last30Days }
    getMetaSignals: build.query({
      query: (hid) => ({ url: BASE, params: { hid } }),
      transformResponse: doc,
      providesTags: ["MetaSignals"],
      extraOptions: NODE,
    }),

    // { hid, pixelId?, token?, crmOn?, whatsappOn? }
    saveMetaSignals: build.mutation({
      query: ({ hid, ...body }) => ({ url: BASE, method: "PUT", params: { hid }, body }),
      transformResponse: doc,
      invalidatesTags: ["MetaSignals"],
      extraOptions: NODE,
    }),

    // { hid, testCode }: one event that shows only under "Test events" in Events Manager
    sendMetaTestEvent: build.mutation({
      query: ({ hid, testCode }) => ({ url: `${BASE}/test`, method: "POST", params: { hid }, body: { testCode } }),
      extraOptions: NODE,
    }),
  }),
});

export const {
  useGetMetaSignalsAccessQuery,
  useGetMetaSignalsQuery,
  useSaveMetaSignalsMutation,
  useSendMetaTestEventMutation,
} = metaSignalsApi;
