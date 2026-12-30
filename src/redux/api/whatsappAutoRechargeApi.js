import { baseApi } from "./baseApi";

const NODE = { service: "node" };
const BASE = "/api/v1/whatsapp/billing/auto-recharge";
const docs = (response) => response?.result?.docs ?? null;

// Automatic recharge of the WhatsApp credits by UPI AutoPay
// (gian: src/services/whatsappAutoRecharge).
export const whatsappAutoRechargeApi = baseApi.enhanceEndpoints({ addTagTypes: ["WhatsAppAutoRecharge"] }).injectEndpoints({
  endpoints: (build) => ({
    // hid -> { available, status: active|paused|off, note, amount, below, monthlyCap, thisMonth, underWay, limits }
    getWhatsAppAutoRecharge: build.query({
      query: (hid) => ({ url: BASE, params: { hid } }),
      transformResponse: docs,
      providesTags: ["WhatsAppAutoRecharge"],
      extraOptions: NODE,
    }),

    // { hid, amount, below, monthlyCap } -> the order to approve in Razorpay's window
    startWhatsAppAutoRecharge: build.mutation({
      query: ({ hid, ...body }) => ({ url: `${BASE}/start`, method: "POST", params: { hid }, body }),
      transformResponse: docs,
      extraOptions: NODE,
    }),

    // { hid, razorpay_order_id, razorpay_payment_id, razorpay_signature }
    confirmWhatsAppAutoRecharge: build.mutation({
      query: ({ hid, ...body }) => ({ url: `${BASE}/confirm`, method: "POST", params: { hid }, body }),
      transformResponse: docs,
      invalidatesTags: ["WhatsAppAutoRecharge"],
      extraOptions: NODE,
    }),

    stopWhatsAppAutoRecharge: build.mutation({
      query: ({ hid }) => ({ url: `${BASE}/stop`, method: "POST", params: { hid } }),
      transformResponse: docs,
      invalidatesTags: ["WhatsAppAutoRecharge"],
      extraOptions: NODE,
    }),
  }),
});

export const {
  useGetWhatsAppAutoRechargeQuery,
  useStartWhatsAppAutoRechargeMutation,
  useConfirmWhatsAppAutoRechargeMutation,
  useStopWhatsAppAutoRechargeMutation,
} = whatsappAutoRechargeApi;
