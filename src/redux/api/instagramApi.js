import { createDmApi } from "./dmApi";

// Instagram DMs live chat
export const instagramApi = createDmApi({ name: "Instagram", path: "/api/v1/instagram" });

export const {
  useGetInstagramAccountsQuery,
  useGetInstagramConversationsQuery,
  useGetInstagramMessagesQuery,
  useSendInstagramMessageMutation,
  useMarkInstagramConversationReadMutation,
  useReactInstagramMessageMutation,
  useUpdateInstagramHandlingMutation,
  useDeleteInstagramConversationMutation,
  useDeleteInstagramConversationsMutation,
  useDeleteInstagramMessagesMutation,
  useCreateInstagramLeadMutation,
  useUpdateInstagramLeadMutation,
  useGetInstagramStarterQuestionsQuery,
  useSaveInstagramStarterQuestionsMutation,
  useSubscribeInstagramMutation,
  useLazyGetInstagramDebugQuery,
} = instagramApi;
