import { baseApi } from "./baseApi";

// Shop sales: a WooCommerce shop's orders next to the Google and Meta ad spend.
// Served by gian ("node"): /api/v1/shop-sales (gian/src/services/shopSales).
// Orders come without the buyer: no names, emails, phones or addresses.
const NODE = { service: "node" };
const BASE = "/api/v1/shop-sales";
const doc = (response) => response?.result?.doc ?? null;

const api = baseApi.enhanceEndpoints({ addTagTypes: ["ShopConnection", "ShopSales"] });

export const shopSalesApi = api.injectEndpoints({
  endpoints: (build) => ({
    // hid -> { ready, oneClick, canManage, shop: null | { url, name, last4, status, lastError, needsKey,
    //   lastSyncAt, running, history: { done, from, page, totalPages }, orders, addedBy } }
    getShopConnection: build.query({
      query: (hid) => ({ url: `${BASE}/connection`, params: { hid } }),
      transformResponse: doc,
      providesTags: ["ShopConnection"],
      extraOptions: NODE,
    }),

    // { hid, url, consumerKey, consumerSecret } -> the connection; the import starts by itself
    connectShop: build.mutation({
      query: (body) => ({ url: `${BASE}/connection`, method: "PUT", body }),
      transformResponse: doc,
      invalidatesTags: ["ShopConnection", "ShopSales"],
      extraOptions: NODE,
    }),

    // { hid, url } -> { url }: the shop's own Approve page. Its server then sends gian a read-only
    // key, and the browser comes back to /integrations?woocommerce=back&success=1|0
    startShopApproval: build.mutation({
      query: (body) => ({ url: `${BASE}/connect/start`, method: "POST", body }),
      transformResponse: doc,
      extraOptions: NODE,
    }),

    // hid -> { removed }: gian deletes the key and the saved orders
    disconnectShop: build.mutation({
      query: (hid) => ({ url: `${BASE}/connection`, method: "DELETE", params: { hid } }),
      transformResponse: doc,
      invalidatesTags: ["ShopConnection", "ShopSales"],
      extraOptions: NODE,
    }),

    // hid -> reads new orders in the background (gian allows it every 5 minutes)
    refreshShop: build.mutation({
      query: (hid) => ({ url: `${BASE}/refresh`, method: "POST", body: { hid } }),
      transformResponse: doc,
      invalidatesTags: ["ShopConnection"],
      extraOptions: NODE,
    }),

    // { hid, since, until } -> sales, sources, products and Google Ads (gian's own database, fast)
    getShopSummary: build.query({
      query: (params) => ({ url: `${BASE}/summary`, params }),
      transformResponse: doc,
      providesTags: ["ShopSales"],
      extraOptions: NODE,
    }),

    // { hid, since, until } -> Meta spend next to its sales. The first read of some dates asks
    // Meta and can take up to a minute; gian then keeps a copy for 30 minutes.
    getShopMeta: build.query({
      query: (params) => ({ url: `${BASE}/meta`, params }),
      transformResponse: doc,
      providesTags: ["ShopSales"],
      extraOptions: NODE,
    }),

    // { hid, since, until, page, limit, channel } -> { rows, total }
    getShopOrders: build.query({
      query: ({ channel, ...params }) => ({ url: `${BASE}/orders`, params: { ...params, ...(channel && { channel }) } }),
      transformResponse: (response) => ({ rows: response?.result?.docs ?? [], total: response?.result?.total ?? 0 }),
      providesTags: ["ShopSales"],
      extraOptions: NODE,
    }),
  }),
});

export const {
  useGetShopConnectionQuery,
  useConnectShopMutation,
  useStartShopApprovalMutation,
  useDisconnectShopMutation,
  useRefreshShopMutation,
  useGetShopSummaryQuery,
  useGetShopMetaQuery,
  useGetShopOrdersQuery,
} = shopSalesApi;
