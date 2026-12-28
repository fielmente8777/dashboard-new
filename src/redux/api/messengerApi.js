import { createDmApi } from "./dmApi";

// Facebook Messenger live chat. gian has it switched on per hotel (MESSENGER_NDIDS): until then
// only the accounts request answers, with enabled: false (see hooks/useMessengerEnabled.js).
export const messengerApi = createDmApi({ name: "Messenger", path: "/api/v1/messenger" });

export const {
  useGetMessengerAccountsQuery,
  useGetMessengerConversationsQuery,
  useGetMessengerMessagesQuery,
  useSendMessengerMessageMutation,
  useReactMessengerMessageMutation,
  useMarkMessengerConversationReadMutation,
  useUpdateMessengerHandlingMutation,
  useDeleteMessengerConversationMutation,
  useDeleteMessengerConversationsMutation,
  useDeleteMessengerMessagesMutation,
  useCreateMessengerLeadMutation,
  useUpdateMessengerLeadMutation,
  useGetMessengerStarterQuestionsQuery,
  useSaveMessengerStarterQuestionsMutation,
  useSubscribeMessengerMutation,
  useLazyGetMessengerDebugQuery,
} = messengerApi;
