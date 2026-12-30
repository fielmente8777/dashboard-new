import { baseApi } from "./baseApi";

// Ads that open a WhatsApp chat, made from the dashboard in the hotel's own Meta ad account.
// Served by gian ("node"): /api/v1/meta-ads (gian/src/services/metaAds). Owners and admins only,
// and only for accounts it is switched on for.
const BASE = "/api/v1/meta-ads";
const NODE = { service: "node" };
const doc = (response) => response?.result?.doc ?? null;
const docs = (response) => response?.result?.docs ?? [];

export const metaAdsApi = baseApi.enhanceEndpoints({ addTagTypes: ["WhatsAppAds"] }).injectEndpoints({
  endpoints: (build) => ({
    // hid -> { on, canManage }
    getMetaAdsAccess: build.query({
      query: (hid) => ({ url: `${BASE}/access`, params: { hid } }),
      transformResponse: doc,
      keepUnusedDataFor: 600,
      extraOptions: NODE,
    }),

    // hid -> { page, accounts: [{ id, name, currency, usable, reason, minDailyBudget }], numbers, problem }
    // read from Meta when the form opens; can take several seconds
    getMetaAdOptions: build.query({
      query: (hid) => ({ url: `${BASE}/options`, params: { hid } }),
      transformResponse: doc,
      keepUnusedDataFor: 300,
      extraOptions: NODE,
    }),

    // { hid, q } -> [{ key, type: "city" | "region" | "country", name, country }]
    searchMetaAdPlaces: build.query({
      query: ({ hid, q }) => ({ url: `${BASE}/places`, params: { hid, q } }),
      transformResponse: docs,
      extraOptions: NODE,
    }),

    // hid -> the ads made here, newest first, with Meta's own status
    getWhatsAppAds: build.query({
      query: (hid) => ({ url: `${BASE}/whatsapp-ads`, params: { hid } }),
      transformResponse: docs,
      providesTags: ["WhatsAppAds"],
      extraOptions: NODE,
    }),

    // { hid, ad, picture: File } -> the new ad, paused
    createWhatsAppAd: build.mutation({
      query: ({ hid, ad, picture }) => {
        const body = new FormData();
        body.append("hid", hid);
        body.append("ad", JSON.stringify(ad));
        body.append("picture", picture);
        return { url: `${BASE}/whatsapp-ads`, method: "POST", body };
      },
      transformResponse: doc,
      invalidatesTags: ["WhatsAppAds"],
      extraOptions: NODE,
    }),

    // { hid, id, on } -> { on, endsAt }
    setWhatsAppAdRunning: build.mutation({
      query: ({ hid, id, on }) => ({ url: `${BASE}/whatsapp-ads/${id}/status`, method: "POST", body: { hid, on } }),
      transformResponse: doc,
      // also after a refusal: Meta may have changed only a part
      invalidatesTags: ["WhatsAppAds"],
      extraOptions: NODE,
    }),
  }),
});

export const {
  useGetMetaAdsAccessQuery,
  useGetMetaAdOptionsQuery,
  useLazySearchMetaAdPlacesQuery,
  useGetWhatsAppAdsQuery,
  useCreateWhatsAppAdMutation,
  useSetWhatsAppAdRunningMutation,
} = metaAdsApi;
