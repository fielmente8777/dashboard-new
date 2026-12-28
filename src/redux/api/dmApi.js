import { baseApi } from "./baseApi";

const NODE = { service: "node" };

// The live chat of one Meta inbox: Instagram DMs (gian: /api/v1/instagram) or
// Messenger (/api/v1/messenger). Both have the same routes, so both are made
// here; `name` goes into the endpoint names (getInstagramMessages,
// getMessengerMessages ...). The conversation and message lists are also
// changed in place (websocket, sending): see pages/ConversationalTool/
// InstagramDM/hooks/useDmCache.js.
export const createDmApi = ({ name, path }) => {
  const CONVERSATION = `${name}Conversation`;
  const MESSAGE = `${name}Message`;
  const ACCOUNT = `${name}Account`;
  const STARTER = `${name}StarterQuestions`;

  return baseApi.enhanceEndpoints({ addTagTypes: [CONVERSATION, MESSAGE, ACCOUNT, STARTER] }).injectEndpoints({
    endpoints: (build) => ({
      // -> { enabled, accounts }: the Instagram accounts / Facebook Pages connected
      // for this location (saved by the Facebook / Meta connect flow). `enabled` is
      // false when gian has this inbox switched off for the hotel (Messenger).
      [`get${name}Accounts`]: build.query({
        query: (hid) => ({ url: `${path}/accounts`, params: { hid } }),
        transformResponse: (response) => ({
          enabled: response?.result?.enabled ?? true,
          accounts: response?.result?.accounts || [],
        }),
        providesTags: [ACCOUNT],
        extraOptions: NODE,
      }),

      [`get${name}Conversations`]: build.query({
        query: (hid) => ({
          url: `${path}/conversations`,
          params: { hid },
        }),
        transformResponse: (response) => response?.result?.conversations || [],
        providesTags: [CONVERSATION],
        extraOptions: NODE,
      }),

      [`get${name}Messages`]: build.query({
        query: (conversationId) =>
          `${path}/conversations/${conversationId}/messages`,
        transformResponse: (response) => response?.result?.messages || [],
        providesTags: (result, error, conversationId) => [
          { type: MESSAGE, id: conversationId },
        ],
        extraOptions: NODE,
      }),

      // { conversationId, payload } - payload is a FormData (text and / or "file")
      // or an object { text } | { mediaUrl, mimeType, fileName } | { sticker: "like_heart" } (Instagram only)
      // -> { messages, message, canReply }
      [`send${name}Message`]: build.mutation({
        query: ({ conversationId, payload }) => ({
          url: `${path}/conversations/${conversationId}/messages`,
          method: "POST",
          body: payload,
        }),
        transformResponse: (response) => response?.result || {},
        extraOptions: NODE,
      }),

      // { conversationId, mode: "AI" | "HUMAN" } -> { handling, aiReplyCount }
      // "Resume AI" / "Pause AI" in the chat header
      [`update${name}Handling`]: build.mutation({
        query: ({ conversationId, mode }) => ({
          url: `${path}/conversations/${conversationId}/handling`,
          method: "PATCH",
          body: { mode },
        }),
        transformResponse: (response) => response?.result || {},
        extraOptions: NODE,
      }),

      // { messageId, react } -> { messageId, myReaction }  (❤️ a guest's message, Instagram only)
      [`react${name}Message`]: build.mutation({
        query: ({ messageId, react }) => ({
          url: `${path}/messages/${messageId}/react`,
          method: "POST",
          body: { react },
        }),
        transformResponse: (response) => response?.result || {},
        extraOptions: NODE,
      }),

      [`mark${name}ConversationRead`]: build.mutation({
        query: (conversationId) => ({
          url: `${path}/conversations/${conversationId}/read`,
          method: "PATCH",
        }),
        extraOptions: NODE,
      }),

      // deletes the conversation, all its messages and its lead
      [`delete${name}Conversation`]: build.mutation({
        query: (conversationId) => ({
          url: `${path}/conversations/${conversationId}`,
          method: "DELETE",
        }),
        extraOptions: NODE,
      }),

      [`delete${name}Conversations`]: build.mutation({
        query: (conversationIds) => ({
          url: `${path}/conversations`,
          method: "DELETE",
          body: { conversationIds },
        }),
        extraOptions: NODE,
      }),

      // message _ids -> { deleted, conversations: [{ _id, last_message }] }
      [`delete${name}Messages`]: build.mutation({
        query: (ids) => ({
          url: `${path}/messages`,
          method: "DELETE",
          body: { ids },
        }),
        transformResponse: (response) => response?.result || {},
        extraOptions: NODE,
      }),

      // creates the conversation's lead if it has none -> conversation
      [`create${name}Lead`]: build.mutation({
        query: (conversationId) => ({
          url: `${path}/conversations/${conversationId}/lead`,
          method: "POST",
        }),
        transformResponse: (response) => response?.result?.conversation || null,
        extraOptions: NODE,
      }),

      // { conversationId, status?, notes?, assignee? } -> conversation
      [`update${name}Lead`]: build.mutation({
        query: ({ conversationId, ...changes }) => ({
          url: `${path}/conversations/${conversationId}/lead`,
          method: "PATCH",
          body: changes,
        }),
        transformResponse: (response) => response?.result?.conversation || null,
        extraOptions: NODE,
      }),

      // { accountId, hid } -> the questions guests can tap before writing (up to 4), as Meta has them now
      [`get${name}StarterQuestions`]: build.query({
        query: ({ accountId, hid }) => ({
          url: `${path}/accounts/${accountId}/starter-questions`,
          params: { hid },
        }),
        transformResponse: (response) => response?.result?.questions || [],
        providesTags: (result, error, { accountId }) => [{ type: STARTER, id: accountId }],
        extraOptions: NODE,
      }),

      // { accountId, hid, questions } -> the saved questions; [] takes them away
      [`save${name}StarterQuestions`]: build.mutation({
        query: ({ accountId, hid, questions }) => ({
          url: `${path}/accounts/${accountId}/starter-questions`,
          method: "PUT",
          params: { hid },
          body: { questions },
        }),
        transformResponse: (response) => response?.result?.questions || [],
        invalidatesTags: (result, error, { accountId }) =>
          error ? [] : [{ type: STARTER, id: accountId }],
        extraOptions: NODE,
      }),

      // subscribes the connected Pages to the message webhooks (keeps leadgen)
      [`subscribe${name}`]: build.mutation({
        query: (hid) => ({
          url: `${path}/subscribe`,
          method: "POST",
          params: { hid },
        }),
        transformResponse: (response) => response?.result?.results || [],
        extraOptions: NODE,
      }),

      // what is connected, subscribed fields, permissions, counts
      [`get${name}Debug`]: build.query({
        query: (hid) => ({ url: `${path}/debug`, params: { hid } }),
        transformResponse: (response) => response?.result || null,
        extraOptions: NODE,
      }),
    }),
  });
};
