import { baseApi } from "./baseApi";

const NODE = { service: "node" };

const api = baseApi.enhanceEndpoints({
  addTagTypes: ["EazbotInboxConversation", "EazbotInboxMessages"],
});

// Inbox > Chatbot: the website chatbot's chats, read only
// (gian: /api/v1/eazbot-inbox, routes/eazbotInbox.route.ts). The widget saves
// them; there is no websocket for them, so the page polls (see EazbotChat).
export const eazbotInboxApi = api.injectEndpoints({
  endpoints: (build) => ({
    // hid -> { conversations: [{ _id, sessionId, visitor, lastMessage,
    //          messageCount, createdAt, updatedAt }], hasMore }
    // (the newest 100; the server also takes ?before= for older ones)
    getBotConversations: build.query({
      query: (hid) => ({
        url: "/api/v1/eazbot-inbox/conversations",
        params: { hid },
      }),
      transformResponse: (response) => ({
        conversations: response?.result?.conversations || [],
        hasMore: Boolean(response?.result?.hasMore),
      }),
      providesTags: ["EazbotInboxConversation"],
      extraOptions: NODE,
    }),

    // id -> { _id, hid, sessionId, visitor, messages: [{ role, content, createdAt }] }
    getBotConversation: build.query({
      query: (id) => `/api/v1/eazbot-inbox/conversations/${id}`,
      transformResponse: (response) => response?.result?.conversation || null,
      providesTags: (result, error, id) => [{ type: "EazbotInboxMessages", id }],
      extraOptions: NODE,
    }),
  }),
});

export const { useGetBotConversationsQuery, useGetBotConversationQuery } =
  eazbotInboxApi;
