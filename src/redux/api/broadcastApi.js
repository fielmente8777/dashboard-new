import { baseApi } from "./baseApi";

const NODE = { service: "node" };

const api = baseApi.enhanceEndpoints({ addTagTypes: ["WhatsAppCampaign", "WhatsAppGroup"] });

// WhatsApp broadcast campaigns. The audience count and the templates come
// from whatsappApi (getCampaignAudience) and callsApi (getWhatsAppTemplates).
export const broadcastApi = api.injectEndpoints({
  endpoints: (build) => ({
    getCampaigns: build.query({
      query: (hid) => ({ url: "/api/v1/whatsapp/campaign", params: { hid } }),
      transformResponse: (response) => response?.result?.docs?.campaigns || [],
      providesTags: ["WhatsAppCampaign"],
      extraOptions: NODE,
    }),

    // { id, page, limit, status?, search? } -> { campaign, recipients, total }
    getCampaignDetails: build.query({
      // `fresh` only makes a new cache entry (Refresh): it is not sent
      // eslint-disable-next-line no-unused-vars
      query: ({ id, fresh, ...params }) => ({
        url: `/api/v1/whatsapp/campaign/broadcast/${id}`,
        params,
      }),
      transformResponse: (response) => {
        const doc = response?.result?.doc || {};
        return {
          campaign: doc.campaign || null,
          // where everyone is now, counted from the people themselves (adds up to the audience)
          breakdown: doc.breakdown || null,
          recipients: doc.recipients || [],
          total: doc.pagination?.total ?? 0,
        };
      },
      providesTags: (result, error, { id }) => [
        { type: "WhatsAppCampaign", id },
      ],
      extraOptions: NODE,
    }),

    // hid -> { dailyLimit (-1 = unlimited), usedToday, perMinute, maxRecipients, activeCampaigns,
    // maxActiveCampaigns }: Meta's 24-hour limit for this number and the pace gian sends at
    getCampaignLimits: build.query({
      query: (hid) => ({ url: "/api/v1/whatsapp/campaign/limits", params: { hid } }),
      transformResponse: (response) => response?.result || null,
      providesTags: ["WhatsAppCampaign"],
      extraOptions: NODE,
    }),

    // the popup's count and cost, by gian's own rules (one per number, already-sent left out):
    // { hid, ...same body as create } -> { found, alreadySent, willSend, cost, costPerMessage }
    getCampaignPreview: build.query({
      query: ({ hid, ...body }) => ({ url: "/api/v1/whatsapp/campaign/preview", method: "POST", params: { hid }, body }),
      transformResponse: (response) => response?.result || null,
      extraOptions: NODE,
    }),

    // hid -> how many Contacts of this property have a phone number
    getCampaignContactsCount: build.query({
      query: (hid) => ({ url: "/api/v1/whatsapp/campaign/contacts", params: { hid } }),
      transformResponse: (response) => response?.result?.total || 0,
      extraOptions: NODE,
    }),

    // { hid, campaignName, template: {...}, source? }
    createCampaign: build.mutation({
      query: ({ hid, ...body }) => ({
        url: "/api/v1/whatsapp/campaign/create",
        method: "POST",
        params: { hid },
        body,
      }),
      invalidatesTags: ["WhatsAppCampaign"],
      extraOptions: NODE,
    }),

    // "Send test": the chosen template, values filled in, to up to 5 of the team's own numbers.
    // { hid, to: ["9198…"], template: {...same as create}, linkUrl? } -> { results: [{ phone, ok, error? }], sent, cost }
    // Saves no campaign. Each message is a real WhatsApp message, paid from the wallet.
    testCampaign: build.mutation({
      query: ({ hid, ...body }) => ({ url: "/api/v1/whatsapp/campaign/test", method: "POST", params: { hid }, body }),
      transformResponse: (response) => response?.result || null,
      extraOptions: NODE,
    }),

    // the few minutes before a new campaign starts (status "scheduled"): cancel it, nothing is
    // sent -> { undone, restore } (the pop-up settings it was made with)
    undoCampaign: build.mutation({
      query: ({ hid, campaignId }) => ({
        url: `/api/v1/whatsapp/campaign/broadcast/${campaignId}/undo`,
        method: "POST",
        params: { hid },
      }),
      transformResponse: (response) => response?.result || null,
      invalidatesTags: ["WhatsAppCampaign"],
      extraOptions: NODE,
    }),

    // skip the rest of the wait and start sending
    sendCampaignNow: build.mutation({
      query: ({ hid, campaignId }) => ({
        url: `/api/v1/whatsapp/campaign/broadcast/${campaignId}/send-now`,
        method: "POST",
        params: { hid },
      }),
      invalidatesTags: (result, error, { campaignId }) => ["WhatsAppCampaign", { type: "WhatsAppCampaign", id: campaignId }],
      extraOptions: NODE,
    }),

    // sends the campaign's template again to one recipient whose message failed
    // { hid, campaignId, recipientId }
    resendCampaignRecipient: build.mutation({
      query: ({ hid, campaignId, recipientId }) => ({
        url: `/api/v1/whatsapp/campaign/broadcast/${campaignId}/recipients/${recipientId}/resend`,
        method: "POST",
        params: { hid },
      }),
      invalidatesTags: (result, error, { campaignId }) => [
        { type: "WhatsAppCampaign", id: campaignId },
      ],
      extraOptions: NODE,
    }),

    // several failed people at once: { hid, campaignId, recipientIds } or { hid, campaignId, all: true }
    // -> { queued, skipped, overLimit }
    resendCampaignRecipients: build.mutation({
      query: ({ hid, campaignId, recipientIds, all }) => ({
        url: `/api/v1/whatsapp/campaign/broadcast/${campaignId}/resend`,
        method: "POST",
        params: { hid },
        body: all ? { all: true } : { recipientIds },
      }),
      transformResponse: (response) => response?.result?.doc || { queued: 0, skipped: 0, overLimit: 0 },
      invalidatesTags: (result, error, { campaignId }) => [{ type: "WhatsAppCampaign", id: campaignId }],
      extraOptions: NODE,
    }),

    // A stopped campaign: what would go wrong if it restarted now, asked fresh at every press.
    // -> { ok, needsConfirm, problems: [{ level: block | warn | info, code, message }], willSend, later, cost }
    checkCampaignRestart: build.mutation({
      query: ({ hid, campaignId }) => ({
        url: `/api/v1/whatsapp/campaign/broadcast/${campaignId}/restart-check`,
        method: "GET",
        params: { hid },
      }),
      transformResponse: (response) => response?.result?.doc || null,
      extraOptions: NODE,
    }),

    // Sends a stopped campaign again (everyone failed that sending again can help). gian answers
    // 409 with the same review when something blocks it, or a warning wasn't accepted yet.
    restartCampaign: build.mutation({
      query: ({ hid, campaignId, acceptWarnings }) => ({
        url: `/api/v1/whatsapp/campaign/broadcast/${campaignId}/restart`,
        method: "POST",
        params: { hid },
        body: acceptWarnings ? { acceptWarnings: true } : {},
      }),
      transformResponse: (response) => response?.result?.doc || { queued: 0 },
      invalidatesTags: (result, error, { campaignId }) => [{ type: "WhatsAppCampaign", id: campaignId }, "WhatsAppCampaign"],
      extraOptions: NODE,
    }),

    // The numbers a campaign left out (wrong numbers), each with what can be done:
    // -> [{ phone, name, reason, kind: "country" | "edit", suggestions: [{ code, country, phone }] }]
    getCampaignWrongNumbers: build.query({
      query: ({ hid, campaignId }) => ({
        url: `/api/v1/whatsapp/campaign/broadcast/${campaignId}/wrong-numbers`,
        params: { hid },
      }),
      transformResponse: (response) => response?.result?.items || [],
      providesTags: (result, error, { campaignId }) => [{ type: "WhatsAppCampaign", id: campaignId }],
      extraOptions: NODE,
    }),

    // Saves the right numbers in Leads, Contacts and groups and adds them to the campaign as
    // "Not sent" (Resend sends them). { hid, campaignId, fixes: [{ from, to }] }
    // -> { fixed, added, alreadyIn, updated: { leads, contacts, groupMembers }, refused: [{ from, to, reason }] }
    fixCampaignWrongNumbers: build.mutation({
      query: ({ hid, campaignId, fixes }) => ({
        url: `/api/v1/whatsapp/campaign/broadcast/${campaignId}/wrong-numbers/fix`,
        method: "POST",
        params: { hid },
        body: { fixes },
      }),
      transformResponse: (response) => response?.result || null,
      invalidatesTags: (result, error, { campaignId }) => [{ type: "WhatsAppCampaign", id: campaignId }, "Lead"],
      extraOptions: NODE,
    }),

    /* ── WhatsApp groups (gian whatsapp_groups): numbers imported from Excel / CSV, apart from Contacts ── */

    // hid -> [{ id, name, count, createdAt, updatedAt, lastImportAt }]
    getWhatsAppGroups: build.query({
      query: (hid) => ({ url: "/api/v1/whatsapp/groups", params: { hid } }),
      transformResponse: (response) => response?.result?.groups || [],
      providesTags: ["WhatsAppGroup"],
      extraOptions: NODE,
    }),

    // { hid, name, members?: [{ phone, name }] (at most 5,000) } -> { group, imported }
    createWhatsAppGroup: build.mutation({
      query: ({ hid, ...body }) => ({ url: "/api/v1/whatsapp/groups", method: "POST", params: { hid }, body }),
      transformResponse: (response) => response?.result,
      invalidatesTags: ["WhatsAppGroup"],
      extraOptions: NODE,
    }),

    // { hid, id, members: [{ phone, name }] (at most 5,000) } -> { added, already, invalid, invalidCount, count, overLimit }
    importIntoWhatsAppGroup: build.mutation({
      query: ({ hid, id, members }) => ({
        url: `/api/v1/whatsapp/groups/${id}/members`,
        method: "POST",
        params: { hid },
        body: { members },
      }),
      transformResponse: (response) => response?.result,
      invalidatesTags: ["WhatsAppGroup"],
      extraOptions: NODE,
    }),

    renameWhatsAppGroup: build.mutation({
      query: ({ hid, id, name }) => ({ url: `/api/v1/whatsapp/groups/${id}`, method: "PATCH", params: { hid }, body: { name } }),
      invalidatesTags: ["WhatsAppGroup"],
      extraOptions: NODE,
    }),

    deleteWhatsAppGroup: build.mutation({
      query: ({ hid, id }) => ({ url: `/api/v1/whatsapp/groups/${id}`, method: "DELETE", params: { hid } }),
      invalidatesTags: ["WhatsAppGroup"],
      extraOptions: NODE,
    }),

    // { hid, id, page, limit, search } -> { group, rows, total, page, limit }
    getWhatsAppGroupMembers: build.query({
      query: ({ hid, id, ...params }) => ({ url: `/api/v1/whatsapp/groups/${id}/members`, params: { hid, ...params } }),
      transformResponse: (response) => response?.result || { rows: [], total: 0 },
      providesTags: (result, error, { id }) => [{ type: "WhatsAppGroup", id }],
      extraOptions: NODE,
    }),

    // { hid, id, phones: [] } -> { removed, count }
    removeWhatsAppGroupMembers: build.mutation({
      query: ({ hid, id, phones }) => ({
        url: `/api/v1/whatsapp/groups/${id}/members/remove`,
        method: "POST",
        params: { hid },
        body: { phones },
      }),
      invalidatesTags: (result, error, { id }) => ["WhatsAppGroup", { type: "WhatsAppGroup", id }],
      extraOptions: NODE,
    }),
  }),
});

export const {
  useGetCampaignsQuery,
  useGetCampaignDetailsQuery,
  useCreateCampaignMutation,
  useGetCampaignLimitsQuery,
  useGetCampaignPreviewQuery,
  useGetCampaignContactsCountQuery,
  useResendCampaignRecipientMutation,
  useResendCampaignRecipientsMutation,
  useTestCampaignMutation,
  useUndoCampaignMutation,
  useSendCampaignNowMutation,
  useGetWhatsAppGroupsQuery,
  useCreateWhatsAppGroupMutation,
  useImportIntoWhatsAppGroupMutation,
  useCheckCampaignRestartMutation,
  useRestartCampaignMutation,
  useGetCampaignWrongNumbersQuery,
  useFixCampaignWrongNumbersMutation,
  useRenameWhatsAppGroupMutation,
  useDeleteWhatsAppGroupMutation,
  useGetWhatsAppGroupMembersQuery,
  useRemoveWhatsAppGroupMembersMutation,
} = broadcastApi;
