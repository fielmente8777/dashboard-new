import { baseApi } from "./baseApi";

const NODE = { service: "node" };

const api = baseApi.enhanceEndpoints({ addTagTypes: ["AiKeys"] });

// The client's own OpenAI / Claude keys (gian /api/v1/ai-keys). While one is in use, the AI
// features run on it and no Eazotel AI credits are charged for them. A key is never sent
// back, only its last 4 characters.
//   list -> { ready, inUse, keys: [{ provider, label, last4, model, inUse, status, lastError,
//            checkedAt, failedAt, addedBy, updatedAt }], providers: [{ provider, label }] }
export const aiKeysApi = api.injectEndpoints({
  endpoints: (build) => ({
    getAiKeys: build.query({
      query: () => ({ url: "/api/v1/ai-keys" }),
      transformResponse: (response) => response?.result || null,
      providesTags: ["AiKeys"],
      extraOptions: NODE,
    }),

    // { provider, apiKey } -> { provider, models: [] } (nothing saved)
    checkAiKey: build.mutation({
      query: (body) => ({ url: "/api/v1/ai-keys/check", method: "POST", body }),
      transformResponse: (response) => response?.result,
      extraOptions: NODE,
    }),

    // { provider, apiKey?, model }: without apiKey only the model changes
    saveAiKey: build.mutation({
      query: ({ provider, ...body }) => ({ url: `/api/v1/ai-keys/${provider}`, method: "PUT", body }),
      invalidatesTags: ["AiKeys"],
      extraOptions: NODE,
    }),

    // provider ("openai" | "anthropic") or null for Eazotel's AI
    chooseAiKey: build.mutation({
      query: (provider) => ({ url: "/api/v1/ai-keys/in-use", method: "PUT", body: { provider } }),
      invalidatesTags: ["AiKeys"],
      extraOptions: NODE,
    }),

    testAiKey: build.mutation({
      query: (provider) => ({ url: `/api/v1/ai-keys/${provider}/test`, method: "POST" }),
      invalidatesTags: ["AiKeys"],
      extraOptions: NODE,
    }),

    removeAiKey: build.mutation({
      query: (provider) => ({ url: `/api/v1/ai-keys/${provider}`, method: "DELETE" }),
      invalidatesTags: ["AiKeys"],
      extraOptions: NODE,
    }),
  }),
});

export const {
  useGetAiKeysQuery,
  useCheckAiKeyMutation,
  useSaveAiKeyMutation,
  useChooseAiKeyMutation,
  useTestAiKeyMutation,
  useRemoveAiKeyMutation,
} = aiKeysApi;
