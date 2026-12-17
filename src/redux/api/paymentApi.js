import { baseApi } from "./baseApi";

// The hotel's Razorpay payments, read on gian-new (/api/v1/booking-desk/payments) with the keys
// saved in the booking engine settings; the secret never reaches the browser.
const APP = { service: "app" };

export const paymentApi = baseApi.injectEndpoints({
  endpoints: (build) => ({
    // One page of Razorpay payments (raw Razorpay items). `hid` is part of the argument so each
    // hotel location gets its own cached list. Empty when no keys are saved.
    getPayments: build.query({
      query: ({ hid, skip }) => ({
        url: "/api/v1/booking-desk/payments",
        params: { hid, skip, count: 10 },
      }),
      transformResponse: (response) => response?.data ?? [],
      extraOptions: APP,
    }),

    // One payment (pay_…) or order (order_…). type: "order" | "payment" (the id says which)
    findPayment: build.query({
      query: ({ hid, id }) => ({
        url: `/api/v1/booking-desk/payments/${encodeURIComponent(id)}`,
        params: { hid },
      }),
      transformResponse: (response) => (response?.data ? [response.data] : []),
      extraOptions: APP,
    }),
  }),
});

export const { useGetPaymentsQuery, useFindPaymentQuery } = paymentApi;
