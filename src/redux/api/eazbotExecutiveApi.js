import { baseApi } from "./baseApi";

// "Speak to our executive" from the website chatbot (gian-new: modules/live-chat).
// The ring and "something new in the chat" come over its event stream
// (EazbotExecutive/liveChatStream). A chat is
// { requestId, visitor, visitorAway, messages: [{ seq, from, text, at, clientId }], ended, endedBy }.
const URL = "/api/v1/live-chat";
const chatUrl = (requestId, action) => `${URL}/${encodeURIComponent(requestId)}/${action}`;
const extraOptions = { service: "app" };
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
    // who is waiting now: [{ requestId, hid, visitor, msLeft }]
    getRingingExecutive: build.query({
      query: () => `${URL}/ringing`,
      transformResponse,
      extraOptions,
      keepUnusedDataFor: 0,
    }),
    // the chats this person has open (after a reload)
    getExecutiveChats: build.query({
      query: () => `${URL}/chats`,
      transformResponse,
      extraOptions,
      keepUnusedDataFor: 0,
    }),
    getExecutiveChat: build.query({
      query: (requestId) => `${URL}/${encodeURIComponent(requestId)}`,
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
    // saved chats and missed requests of one hotel, newest first, 20 at a time:
    // { items: [{ requestId, status: "open" | "ended" | "missed", visitor, acceptedBy,
    //   createdAt, endedAt, endedBy, messageCount }], next }
    getLiveChatHistory: build.infiniteQuery({
      infiniteQueryOptions: { initialPageParam: "", getNextPageParam: (lastPage) => lastPage?.next || undefined },
      query: ({ queryArg: { hid, status }, pageParam }) => ({
        url: `${URL}/history`,
        params: { hid, ...(status ? { status } : {}), ...(pageParam ? { before: pageParam } : {}) },
      }),
      transformResponse,
      extraOptions,
      keepUnusedDataFor: 0,
    }),
    // one saved chat with its messages
    getLiveChatHistoryChat: build.query({
      query: (requestId) => `${URL}/history/${encodeURIComponent(requestId)}`,
      transformResponse,
      extraOptions,
      keepUnusedDataFor: 0,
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
  useLazyGetRingingExecutiveQuery,
  useLazyGetExecutiveChatsQuery,
  useLazyGetExecutiveChatQuery,
  useReplyExecutiveChatMutation,
  useEndExecutiveChatMutation,
  useGetLiveChatHistoryInfiniteQuery,
  useGetLiveChatHistoryChatQuery,
} = eazbotExecutiveApi;
