import { baseApi } from "./baseApi";

// "Speak to our executive" from the website chatbot (gian:
// /api/v1/eazbot-web/executive, controllers/eazbotExecutive.controller.ts).
// The ring itself comes over the websocket (useExecutiveRequests).
export const eazbotExecutiveApi = baseApi.injectEndpoints({
  endpoints: (build) => ({
    // requestId -> { requestId, visitor }; the first Accept of the team wins
    // (409: someone else took it, 410: the visitor stopped waiting)
    acceptExecutiveRequest: build.mutation({
      query: (requestId) => ({
        url: `/api/v1/eazbot-web/executive/${encodeURIComponent(requestId)}/accept`,
        method: "POST",
      }),
      transformResponse: (response) => response?.data || null,
      extraOptions: { service: "node" },
    }),
  }),
});

export const { useAcceptExecutiveRequestMutation } = eazbotExecutiveApi;
