import { getSignedInToken } from "../../utils/session";
import { baseApi } from "./baseApi";
import { demoAiWallet } from "../../components/AiCredits/aiCreditsDemo";

const NODE = { service: "node" };
const BASE = "/api/v1/ai-credits";
const result = (response) => response?.result;

// Admin calls go out with the signed-in owner's own token: after switching
// into a client account the default token is the client's, and gian checks
// the admin's email (AI_CREDITS_ADMIN_EMAILS) on the token it receives.
const asAdmin = (args) => {
  const request = typeof args === "string" ? { url: args } : args;
  const token = getSignedInToken();
  return token ? { ...request, headers: { ...request.headers, Authorization: `Bearer ${token}` } } : request;
};

const clean = (params = {}) =>
  Object.fromEntries(Object.entries(params).filter(([, v]) => v !== undefined && v !== null && v !== "" && v !== "all"));

// AI credit wallet (gian: /api/v1/ai-credits).
export const aiCreditsApi = baseApi
  .enhanceEndpoints({ addTagTypes: ["AiWallet", "AiAdmin", "BillingAccount"] })
  .injectEndpoints({
    endpoints: (build) => ({
      /* ------------------------------ tenant ------------------------------ */

      // { wallet, thresholds: { low, critical }, packages }
      getAiWallet: build.query({
        queryFn: async (_arg, _api, _extra, fetchWithBQ) => {
          const response = await fetchWithBQ(`${BASE}/wallet`);
          if (response.error?.status === 404) return { data: demoAiWallet() };
          if (response.error) return { error: response.error };
          return { data: result(response.data) };
        },
        providesTags: ["AiWallet"],
        extraOptions: NODE,
      }),

      // Can this tenant use AI right now? Polled, and refreshed after any
      // recharge / adjustment / blocked request (tag AiWallet), so AI actions
      // turn back on without a reload.
      // { paused, reason: "insufficient_credits" | "wallet_suspended" | null, availableCredits, requiredCredits }
      getAiStatus: build.query({
        query: () => `${BASE}/status`,
        transformResponse: (response) => response?.data,
        providesTags: ["AiWallet"],
        // gian-new reads the same wallet
        extraOptions: { service: "app" },
      }),

      // { items, pagination }; params: { page, limit, type }
      getAiTransactions: build.query({
        query: (params) => ({ url: `${BASE}/transactions`, params: clean(params) }),
        transformResponse: result,
        providesTags: ["AiWallet"],
        extraOptions: NODE,
      }),

      // { summary: { totals, daily, byProvider, byModel, byService }, items, pagination }
      // params: { from, to, service, provider, page, limit }
      getAiUsage: build.query({
        query: (params) => ({ url: `${BASE}/usage`, params: clean(params) }),
        transformResponse: result,
        providesTags: ["AiWallet"],
        extraOptions: NODE,
      }),

      // { totals: { credits, totalTokens }, items: [{ group, credits, totalTokens, requests, chats, byChat, lastUsedAt }] }
      // params: { from, to }. One combined row per app (WhatsApp, Instagram, ...).
      getAiUsageBreakdown: build.query({
        query: (params) => ({ url: `${BASE}/usage/breakdown`, params: clean(params) }),
        transformResponse: result,
        providesTags: ["AiWallet"],
        extraOptions: NODE,
      }),

      // Credits per lead: { items: [{ chatId, app, name, contact, credits, totalTokens, requests, failed,
      // lastUsedAt, lead: { id, hid, name, stage, source } | null }], totals: { credits, requests, failed },
      // pagination }. `requests` counts failed replies too. params: { group, search, from, to, page, limit };
      // without a group: every chat app together. A chatId of null is replies from before chats were saved.
      getAiUsageChats: build.query({
        query: (params) => ({ url: `${BASE}/usage/chats`, params: clean(params) }),
        transformResponse: result,
        providesTags: ["AiWallet"],
        extraOptions: NODE,
      }),

      // Uses over time. { interval, totals: { uses, failed, chats, credits, totalTokens,
      // avgCreditsPerUse, maxCreditsPerUse, historyUses }, buckets: [{ bucket, uses, failed, chats,
      // credits, totalTokens, historyUses, byApp: { whatsapp: ₹, ... } }] }
      // params: { interval: day|week|month, from, to, group, service, chatId }
      getAiUsageActivity: build.query({
        query: (params) => ({ url: `${BASE}/usage/activity`, params: clean(params) }),
        transformResponse: result,
        providesTags: ["AiWallet"],
        extraOptions: NODE,
      }),

      // Each AI use (a reply, a draft, ...), newest first. { items: [{ requestId, at, service, app,
      // credits, totalTokens, calls, models, status, error, units, history, chatId, chatName,
      // chatContact }], pagination }. params: { from, to, group, service, chatId, status, page, limit }
      getAiUses: build.query({
        query: (params) => ({ url: `${BASE}/usage/uses`, params: clean(params) }),
        transformResponse: result,
        providesTags: ["AiWallet"],
        extraOptions: NODE,
      }),

      // Recharges are paid like plans, through gian-new's billing (Razorpay, GST invoice, receipt).
      // { packages: [{ id, name, credits, popular, currency, price, gst, total, totalPaise }],
      //   gstPercent, canPay, paymentsReady }; price/gst/total in rupees, GST added to the package price.
      getAiCreditShop: build.query({
        query: () => "/api/v1/billing/ai-credits",
        transformResponse: (response) => {
          const shop = response?.data ?? {};
          return {
            ...shop,
            packages: (shop.packages ?? []).map((p) => ({
              id: p.id,
              name: p.name,
              credits: p.credits, // ₹ added to the credit balance
              tokens: p.tokens ?? 0, // the same shown as tokens (display only)
              replies: p.replies ?? 0, // about this many WhatsApp AI replies
              popular: p.popular,
              currency: p.currency,
              price: p.pricePaise / 100,
              gst: p.gstPaise / 100,
              total: p.totalPaise / 100,
              totalPaise: p.totalPaise,
            })),
          };
        },
        providesTags: ["AiWallet"],
        extraOptions: { service: "app" },
      }),

      // pack -> { orderId, amountPaise, currency, keyId, description, prefill, purchase }
      createAiRecharge: build.mutation({
        query: (pack) => ({
          url: "/api/v1/billing/ai-credits/checkout",
          method: "POST",
          body: { packageId: pack.id, expectedTotalPaise: pack.totalPaise },
        }),
        transformResponse: (response) => response?.data,
        extraOptions: { service: "app" },
      }),

      // Razorpay checkout's handler result -> { credited, credits, balance }
      verifyAiRecharge: build.mutation({
        query: (body) => ({ url: "/api/v1/billing/ai-credits/confirm", method: "POST", body }),
        transformResponse: (response) => response?.data,
        // the payment also shows on the plans page's payment list
        invalidatesTags: ["AiWallet", "BillingAccount"],
        extraOptions: { service: "app" },
      }),

      /* ------------------------------ admin ------------------------------ */

      // { overview, tenants: { items, pagination }, settings }
      getAdminAiOverview: build.query({
        query: (params) => asAdmin({ url: `${BASE}/admin/overview`, params: clean(params) }),
        transformResponse: result,
        providesTags: ["AiAdmin"],
        extraOptions: NODE,
      }),

      getAdminAiTenant: build.query({
        query: (tenantId) => asAdmin(`${BASE}/admin/tenants/${encodeURIComponent(tenantId)}`),
        transformResponse: result,
        providesTags: ["AiAdmin"],
        extraOptions: NODE,
      }),

      getAdminAiTenantTransactions: build.query({
        query: ({ tenantId, ...params }) =>
          asAdmin({ url: `${BASE}/admin/tenants/${encodeURIComponent(tenantId)}/transactions`, params: clean(params) }),
        transformResponse: result,
        providesTags: ["AiAdmin"],
        extraOptions: NODE,
      }),

      getAdminAiTenantUsage: build.query({
        query: ({ tenantId, ...params }) =>
          asAdmin({ url: `${BASE}/admin/tenants/${encodeURIComponent(tenantId)}/usage`, params: clean(params) }),
        transformResponse: result,
        providesTags: ["AiAdmin"],
        extraOptions: NODE,
      }),

      // { tenantId, direction: "add" | "deduct", amount, reason, idempotencyKey }
      adjustAiCredits: build.mutation({
        query: (body) => asAdmin({ url: `${BASE}/admin/adjust`, method: "POST", body }),
        transformResponse: result,
        invalidatesTags: ["AiAdmin", "AiWallet"],
        extraOptions: NODE,
      }),

      setAiWalletStatus: build.mutation({
        query: ({ tenantId, ...body }) =>
          asAdmin({ url: `${BASE}/admin/tenants/${encodeURIComponent(tenantId)}/status`, method: "PATCH", body }),
        transformResponse: result,
        invalidatesTags: ["AiAdmin", "AiWallet"],
        extraOptions: NODE,
      }),

      getAdminAiPricing: build.query({
        query: () => asAdmin(`${BASE}/admin/pricing`),
        transformResponse: result,
        providesTags: ["AiAdmin"],
        extraOptions: NODE,
      }),

      saveAiPricing: build.mutation({
        query: ({ id, ...body }) =>
          asAdmin({ url: `${BASE}/admin/pricing${id ? `/${id}` : ""}`, method: id ? "PATCH" : "POST", body }),
        transformResponse: result,
        invalidatesTags: ["AiAdmin"],
        extraOptions: NODE,
      }),

      getAdminAiPackages: build.query({
        query: () => asAdmin(`${BASE}/admin/packages`),
        transformResponse: result,
        providesTags: ["AiAdmin"],
        extraOptions: NODE,
      }),

      saveAiPackage: build.mutation({
        query: ({ id, ...body }) =>
          asAdmin({ url: `${BASE}/admin/packages${id ? `/${id}` : ""}`, method: id ? "PATCH" : "POST", body }),
        transformResponse: result,
        invalidatesTags: ["AiAdmin", "AiWallet"],
        extraOptions: NODE,
      }),

      updateAiCreditSettings: build.mutation({
        query: (body) => asAdmin({ url: `${BASE}/admin/settings`, method: "PUT", body }),
        transformResponse: result,
        invalidatesTags: ["AiAdmin", "AiWallet"],
        extraOptions: NODE,
      }),

      /* ------------------------- admin: API usage analytics ------------------------- */

      // { range, trackingSince, totals, byProvider, byModel, byService, daily }; params: { from, to }
      getAdminAiAnalytics: build.query({
        query: (params) => asAdmin({ url: `${BASE}/admin/analytics`, params: clean(params) }),
        transformResponse: result,
        providesTags: ["AiAdmin"],
        extraOptions: NODE,
      }),

      // { items, pagination }; params: { from, to, provider, sort, order, page, limit }
      getAdminAiAnalyticsModels: build.query({
        query: (params) => asAdmin({ url: `${BASE}/admin/analytics/models`, params: clean(params) }),
        transformResponse: result,
        providesTags: ["AiAdmin"],
        extraOptions: NODE,
      }),

      // { items, pagination }; params: { from, to, search, sort, order, page, limit }
      getAdminAiAnalyticsClients: build.query({
        query: (params) => asAdmin({ url: `${BASE}/admin/analytics/clients`, params: clean(params) }),
        transformResponse: result,
        providesTags: ["AiAdmin"],
        extraOptions: NODE,
      }),

      // { tenantId, name, byModel, calls: { items, pagination } }
      getAdminAiAnalyticsClient: build.query({
        query: ({ tenantId, ...params }) =>
          asAdmin({ url: `${BASE}/admin/analytics/clients/${encodeURIComponent(tenantId)}`, params: clean(params) }),
        transformResponse: result,
        providesTags: ["AiAdmin"],
        extraOptions: NODE,
      }),
    }),
  });

export const {
  useGetAiWalletQuery,
  useGetAiStatusQuery,
  useGetAiTransactionsQuery,
  useGetAiUsageQuery,
  useGetAiUsageBreakdownQuery,
  useGetAiUsageChatsQuery,
  useGetAiUsageActivityQuery,
  useGetAiUsesQuery,
  useGetAiCreditShopQuery,
  useCreateAiRechargeMutation,
  useVerifyAiRechargeMutation,
  useGetAdminAiOverviewQuery,
  useGetAdminAiTenantQuery,
  useGetAdminAiTenantTransactionsQuery,
  useGetAdminAiTenantUsageQuery,
  useAdjustAiCreditsMutation,
  useSetAiWalletStatusMutation,
  useGetAdminAiPricingQuery,
  useSaveAiPricingMutation,
  useGetAdminAiPackagesQuery,
  useSaveAiPackageMutation,
  useUpdateAiCreditSettingsMutation,
  useGetAdminAiAnalyticsQuery,
  useGetAdminAiAnalyticsModelsQuery,
  useGetAdminAiAnalyticsClientsQuery,
  useGetAdminAiAnalyticsClientQuery,
} = aiCreditsApi;
