import { baseApi } from "./baseApi";

const NODE = { service: "node" };
const URL = "/api/v1/ai-knowledge/settings";

const api = baseApi.enhanceEndpoints({ addTagTypes: ["AiKnowledge", "KnowledgeBase"] });

export const aiKnowledgeApi = api.injectEndpoints({
  endpoints: (build) => ({
    getAiKnowledgeSettings: build.query({
      query: (hid) => ({ url: URL, params: { hid } }),
      transformResponse: (response) => response?.result || null,
      providesTags: ["AiKnowledge"],
      extraOptions: NODE,
    }),

    saveAiKnowledgeSettings: build.mutation({
      query: ({ hid, replyName }) => ({ url: URL, method: "PUT", params: { hid }, body: { replyName } }),
      invalidatesTags: ["AiKnowledge"],
      extraOptions: NODE,
    }),

    claimSharedKnowledgeBase: build.mutation({
      query: (hid) => ({ url: `${URL}/claim`, method: "POST", params: { hid } }),
      invalidatesTags: ["AiKnowledge", "KnowledgeBase"],
      extraOptions: NODE,
    }),
  }),
});

export const {
  useGetAiKnowledgeSettingsQuery,
  useSaveAiKnowledgeSettingsMutation,
  useClaimSharedKnowledgeBaseMutation,
} = aiKnowledgeApi;
