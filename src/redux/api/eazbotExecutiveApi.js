import { baseApi } from "./baseApi";

// "Speak to our executive" from the website chatbot (gian:
// /api/v1/eazbot-web/executive, controllers/eazbotExecutive.controller.ts).
// The ring and "something new in the chat" come over the websocket
// (EazbotExecutive/useExecutiveDesk). A chat is
// { requestId, visitor, messages: [{ seq, from, text, at, clientId }], ended, endedBy }.
const URL = "/api/v1/eazbot-web/executive";
const chatUrl = (requestId, action) => `${URL}/${encodeURIComponent(requestId)}/${action}`;
const extraOptions = { service: "node" };
const transformResponse = (response) => response?.data || null;

export const eazbotExecutiveApi = baseApi.injectEndpoints({
  endpoints: (build) => ({
    // requestId -> the chat; the first Accept of the team wins
    // (409: someone else took it, 410: the visitor stopped waiting)
    acceptExecutiveRequest: build.mutation({
      query: (requestId) => ({ url: chatUrl(requestId, "accept"), method: "POST" }),
      transformResponse,
      extraOptions,
    }),
    // the chats this person has open (after a reload)
    getExecutiveChats: build.query({
      query: () => `${URL}/chats`,
      transformResponse,
      extraOptions,
      keepUnusedDataFor: 0,
    }),
    getExecutiveChat: build.query({
      query: (requestId) => chatUrl(requestId, "chat"),
      transformResponse,
      extraOptions,
      keepUnusedDataFor: 0,
    }),
    // { requestId, text, clientId } -> the message; a retry with the same
    // clientId is not added twice (410: the chat has ended)
    replyExecutiveChat: build.mutation({
      query: ({ requestId, ...body }) => ({ url: chatUrl(requestId, "reply"), method: "POST", body }),
      transformResponse,
      extraOptions,
    }),
    endExecutiveChat: build.mutation({
      query: (requestId) => ({ url: chatUrl(requestId, "end"), method: "POST" }),
      transformResponse,
      extraOptions,
    }),
  }),
});

export const {
  useAcceptExecutiveRequestMutation,
  useLazyGetExecutiveChatsQuery,
  useLazyGetExecutiveChatQuery,
  useReplyExecutiveChatMutation,
  useEndExecutiveChatMutation,
} = eazbotExecutiveApi;
