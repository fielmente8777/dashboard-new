import { baseApi } from "./baseApi";

const NODE = { service: "node" };

const api = baseApi.enhanceEndpoints({
  addTagTypes: [
    "WhatsAppConversation",
    "WhatsAppMessage",
    "QuickReply",
    "CoexistenceImport",
  ],
});

// The WhatsApp live chat. The conversation and message lists are also
// changed in place (new messages from the websocket, messages being sent):
// see useChatCache.
export const whatsappApi = api.injectEndpoints({
  endpoints: (build) => ({
    // which integrations are connected, e.g. { metaWhatsapp, exotel, ... }
    getIntegrationStatus: build.query({
      query: (hid) => ({ url: "/api/v1/integration/get", params: { hid } }),
      transformResponse: (response) => response?.result?.docs || {},
      extraOptions: NODE,
    }),

    // starts the Meta signup; resolves with the URL to open
    connectWhatsApp: build.mutation({
      // popup: the signup ends on a page that closes itself, not on the dashboard
      query: ({ hid, ndid, popup = false }) => ({
        url: "/api/v1/whatsapp/meta/connect",
        method: "POST",
        params: { ndid, hid, ...(popup && { popup: true }) },
        headers: { "x-ndid": ndid },
      }),
      transformResponse: (response) => response?.result?.docs?.signupUrl || "",
      extraOptions: { ...NODE, skipAuth: true },
    }),

    // finishes the Embedded Signup started with FB.login (useWhatsAppSignup):
    // { hid, code, event, wabaId, phoneNumberId, businessId } ->
    // { onboardingType: "cloud_api" | "coexistence", isOnBizApp, wabaId,
    //   phoneNumberId, displayPhoneNumber }
    completeWhatsAppSignup: build.mutation({
      query: (body) => ({
        url: "/api/v1/whatsapp/meta/callback",
        method: "POST",
        body,
      }),
      transformResponse: (response) => response?.result?.docs || null,
      extraOptions: NODE,
    }),

    // Disconnects WhatsApp on Meta too: a normal number is deregistered and the
    // webhooks stop. -> { onboardingType, disconnectInApp, alreadyDisconnected }
    // disconnectInApp: a coexistence number must also be disconnected in the
    // WhatsApp Business app (Settings > Account > Business Platform).
    // Importing from the WhatsApp Business app (coexistence numbers, first 24
    // hours after connecting). -> { available, open, deadlineAt, running,
    // active, contacts, messages, can: { contacts, messages } }; contacts /
    // messages: { status, paused, imported, received, waiting, percent,
    // etaSeconds, error }
    getCoexistenceImport: build.query({
      query: (hid) => ({ url: "/api/v1/whatsapp/coexistence/import", params: { hid } }),
      transformResponse: (response) => response?.result?.docs || null,
      providesTags: ["CoexistenceImport"],
      extraOptions: NODE,
    }),

    // starts it in the background; type: "contacts" | "messages"
    startCoexistenceImport: build.mutation({
      query: ({ hid, type }) => ({
        url: "/api/v1/whatsapp/coexistence/import",
        method: "POST",
        params: { hid },
        body: { type },
      }),
      transformResponse: (response) => response?.result?.docs || null,
      invalidatesTags: ["CoexistenceImport"],
      extraOptions: NODE,
    }),

    // pauses / resumes a running import; type: "contacts" | "messages"
    pauseCoexistenceImport: build.mutation({
      query: ({ hid, type, paused }) => ({
        url: "/api/v1/whatsapp/coexistence/import/pause",
        method: "POST",
        params: { hid },
        body: { type, paused },
      }),
      transformResponse: (response) => response?.result?.docs || null,
      invalidatesTags: ["CoexistenceImport"],
      extraOptions: NODE,
    }),

    disconnectWhatsApp: build.mutation({
      query: (hid) => ({
        url: "/api/v1/whatsapp/account/disconnect",
        method: "POST",
        params: { hid },
      }),
      transformResponse: (response) => response?.result?.docs || null,
      extraOptions: NODE,
    }),

    // the connected account, including whether the AI replies ({ ai: { enabled } })
    getWhatsAppAccount: build.query({
      query: (hid) => ({
        url: "/api/v1/whatsapp/account/connection/details",
        params: { hid },
      }),
      transformResponse: (response) => response?.result?.docs || null,
      extraOptions: NODE,
    }),

    getConversations: build.query({
      query: (hid) => ({
        url: "/api/v1/whatsapp/conversations/all",
        params: { hid },
      }),
      transformResponse: (response) => response?.result?.conversations || [],
      providesTags: ["WhatsAppConversation"],
      extraOptions: NODE,
    }),

    // the chats whose 24-hour reply window is open or closed in the last day,
    // closing soonest first: [{ _id, name, phone, status, assignee,
    // followUpDate, unread, lastMessage, openedAt, closesAt }]
    getReplyWindows: build.query({
      query: (hid) => ({ url: "/api/v1/whatsapp/reply-windows", params: { hid } }),
      transformResponse: (response) => response?.result?.docs || [],
      providesTags: ["WhatsAppConversation"],
      extraOptions: NODE,
    }),

    getMessages: build.query({
      query: (conversationId) =>
        `/api/v1/whatsapp/conversations/${conversationId}/messages`,
      transformResponse: (response) => response?.result?.messages || [],
      providesTags: (result, error, conversationId) => [
        { type: "WhatsAppMessage", id: conversationId },
      ],
      extraOptions: NODE,
    }),

    // { hid, payload } - payload is a FormData (text and / or a file) or a
    // plain object (template, interactive, media by id or url).
    // Resolves with the server's answer whatever its status, so the caller
    // can tell "no credits" (402) from other failures.
    sendMessage: build.mutation({
      queryFn: async ({ hid, payload }, api, extraOptions, baseQuery) => {
        const result = await baseQuery({
          url: "/api/v1/whatsapp/messages/send",
          method: "POST",
          params: { hid },
          body: payload,
        });
        if (result.error && typeof result.error.status !== "number") {
          return { error: result.error };
        }
        return { data: result.data ?? result.error?.data ?? {} };
      },
      extraOptions: NODE,
    }),

    // message ids (the WhatsApp ones, `messageId`)
    deleteMessages: build.mutation({
      query: (ids) => ({
        url: "/api/v1/whatsapp/messages/delete",
        method: "DELETE",
        body: { ids },
      }),
      extraOptions: NODE,
    }),

    markConversationRead: build.mutation({
      query: (conversationId) => ({
        url: `/api/v1/whatsapp/conversations/${conversationId}/read`,
        method: "PATCH",
      }),
      extraOptions: NODE,
    }),

    // { hid, conversationId, phone }
    deleteConversation: build.mutation({
      query: ({ hid, conversationId, phone }) => ({
        url: `/api/v1/whatsapp/conversations/${conversationId}/delete`,
        method: "DELETE",
        params: { hid, phone },
      }),
      extraOptions: NODE,
    }),

    // { hid, conversationIds }
    deleteConversations: build.mutation({
      query: ({ hid, conversationIds }) => ({
        url: "/api/v1/whatsapp/conversations",
        method: "DELETE",
        params: { hid },
        body: { conversationIds },
      }),
      extraOptions: NODE,
    }),

    // --- who answers: the AI or a team member ---
    // { conversationId, userEmail, release? } -> the new { mode, assignedTo }.
    // Take over makes the signed-in user the one replying; release hands the
    // conversation back to the AI.
    setConversationHandling: build.mutation({
      query: ({ conversationId, userEmail, release = false }) => ({
        url: `/api/v1/whatsapp/conversations/${conversationId}/${release ? "release" : "takeover"}`,
        method: "PUT",
        body: { userEmail },
      }),
      transformResponse: (response) => ({
        success: response?.success,
        message: response?.responseMessage || response?.message,
        handling: response?.result?.handling,
      }),
      extraOptions: NODE,
    }),

    // --- automated flows (forms) ---
    getWhatsAppFlows: build.query({
      query: (hid) => ({ url: "/api/v1/whatsapp/flow/get", params: { hid } }),
      transformResponse: (response) => response?.result?.docs?.flows || [],
      extraOptions: NODE,
    }),

    // { hid, ndid, phone } -> true while an automated flow is talking to this number
    getFlowSession: build.query({
      query: (params) => ({ url: "/api/v1/whatsapp/flow-session", params }),
      transformResponse: (response) =>
        Boolean(response?.result?.docs?.flowSession?.isActive),
      extraOptions: NODE,
    }),

    // { hid, ndid, phone, isActive }
    updateFlowSession: build.mutation({
      query: ({ hid, ndid, ...body }) => ({
        url: "/api/v1/whatsapp/flow-session",
        method: "PUT",
        params: { hid, ndid },
        body,
      }),
      extraOptions: NODE,
    }),

    getQuickReplies: build.query({
      query: (hid) => ({ url: "/api/v1/quick-reply", params: { hid } }),
      transformResponse: (response) => response?.result?.docs || [],
      providesTags: ["QuickReply"],
      extraOptions: NODE,
    }),

    // { hid, id?, body } - body is FormData (title, text, shortcut, media, file...);
    // creates the reply, or updates it when `id` is set. -> { success, responseMessage }
    saveQuickReply: build.mutation({
      query: ({ hid, id, body }) => ({
        url: id ? `/api/v1/quick-reply/${id}` : "/api/v1/quick-reply",
        method: id ? "PUT" : "POST",
        params: { hid },
        body,
      }),
      invalidatesTags: ["QuickReply"],
      extraOptions: NODE,
    }),

    // { hid, id } -> { success, responseMessage }
    deleteQuickReply: build.mutation({
      query: ({ hid, id }) => ({
        url: `/api/v1/quick-reply/${id}`,
        method: "DELETE",
        params: { hid },
      }),
      invalidatesTags: ["QuickReply"],
      extraOptions: NODE,
    }),

    // { hid, source?, sources?: string[] } -> how many contacts with a phone number a campaign
    // would reach (every source, or only the chosen ones)
    getCampaignAudience: build.query({
      // campaigns: single ad campaigns [{ source, name }] (gian LeadSegments)
      query: ({ hid, source, sources, campaigns }) => ({
        url: "/api/v1/whatsapp/campaign/users",
        params: {
          hid,
          source: source || undefined,
          sources: sources?.length ? sources.join(",") : undefined,
          campaigns: campaigns?.length ? JSON.stringify(campaigns) : undefined,
        },
      }),
      transformResponse: (response) => response?.result?.totalUsers || 0,
      extraOptions: NODE,
    }),
    // Trade Directory partners with a mobile: { hid, pool, segments? } -> { reachable, capped }
    getTradeWhatsappAudience: build.query({
      query: ({ hid, ...body }) => ({ url: "/api/v1/whatsapp/campaign/trade-preview", method: "POST", params: { hid }, body }),
      transformResponse: (response) => response?.result?.doc || { reachable: 0, capped: false },
      extraOptions: NODE,
    }),
    // hid -> { total, sources: [{ source, count }] }: every source that has contacts with a phone
    getCampaignSources: build.query({
      query: (hid) => ({ url: "/api/v1/whatsapp/campaign/users", params: { hid, withSources: 1 } }),
      transformResponse: (response) => ({
        total: response?.result?.totalUsers || 0,
        sources: response?.result?.sources || [],
      }),
      extraOptions: NODE,
    }),

    // Turns a conversation into a lead (stage, notes, assignee).
    // { hid, ...lead fields }
    createWhatsAppLead: build.mutation({
      query: ({ hid, ...body }) => ({
        url: "/api/v1/whatsapp/lead/create",
        method: "POST",
        params: { hid },
        body,
      }),
      extraOptions: NODE,
    }),
  }),
});

export const {
  useGetIntegrationStatusQuery,
  useConnectWhatsAppMutation,
  useCompleteWhatsAppSignupMutation,
  useDisconnectWhatsAppMutation,
  useGetCoexistenceImportQuery,
  useStartCoexistenceImportMutation,
  usePauseCoexistenceImportMutation,
  useGetWhatsAppAccountQuery,
  useGetConversationsQuery,
  useLazyGetConversationsQuery,
  useGetReplyWindowsQuery,
  useGetMessagesQuery,
  useSendMessageMutation,
  useDeleteMessagesMutation,
  useMarkConversationReadMutation,
  useDeleteConversationMutation,
  useDeleteConversationsMutation,
  useSetConversationHandlingMutation,
  useGetWhatsAppFlowsQuery,
  useGetFlowSessionQuery,
  useUpdateFlowSessionMutation,
  useGetQuickRepliesQuery,
  useSaveQuickReplyMutation,
  useDeleteQuickReplyMutation,
  useGetCampaignAudienceQuery,
  useGetCampaignSourcesQuery,
  useGetTradeWhatsappAudienceQuery,
  useCreateWhatsAppLeadMutation,
} = whatsappApi;
