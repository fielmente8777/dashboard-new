import { baseApi } from "./baseApi";
import { toLegacyLead, toLegacyLeadStats } from "../../utils/leadView";

const NODE = { service: "node" };
const APP = { service: "app" };

const api = baseApi.enhanceEndpoints({ addTagTypes: ["Lead", "LeadWebhooks"] });

// "a" | ["a", "b"] | "" -> "a" | "a,b" | undefined
const toListParam = (value) => {
  const list = Array.isArray(value) ? value : [value];
  return list.filter(Boolean).join(",") || undefined;
};

// The filters every leads request understands. `source` is a list of
// sources (All Leads page), `createdFrom` a single one (the per-source pages).
// `stage` is one stage or a list of them.
const toLeadParams = ({
  hid,
  page,
  limit,
  search,
  stage,
  source,
  notes,
  createdFrom,
  from,
  to,
  assignee,
  convertedBy,
  chat,
}) => ({
  hid,
  page,
  limit,
  search: search || undefined,
  stage: toListParam(stage),
  source: toListParam(source),
  notes: notes || undefined,
  created_from: createdFrom || undefined,
  // team members: who attempted it ("__none" = nobody yet), who converted it (email)
  assignee: toListParam(assignee),
  converted_by: convertedBy || undefined,
  // the lead's WhatsApp chat: "connected" | "waiting" | "none"
  chat: chat || undefined,
  // the range only applies when both ends are set
  from: from && to ? from : undefined,
  to: from && to ? to : undefined,
});

export const leadsApi = api.injectEndpoints({
  endpoints: (build) => ({
    // { hid, page, limit, search?, stage?, source?, notes?, createdFrom?, from?, to? }
    //   -> { leads, total, campaigns }
    getLeads: build.query({
      query: (filters) => ({
        url: "/api/v1/leads/get",
        params: toLeadParams(filters),
      }),
      transformResponse: (response) => ({
        leads: response?.result?.docs?.leads || [],
        total: response?.result?.pagination?.total || 0,
        campaigns: response?.result?.docs?.allCampaigns || [],
      }),
      providesTags: ["Lead"],
      extraOptions: NODE,
    }),

    // Home page lead stats: totals, today, converted, WhatsApp conversations,
    // and the source / status breakdowns.
    // gian-new GET /api/v1/analytics/leads, in the shape gian's /analytics gave (utils/leadView.js)
    // Pass hid alone for all time, or { hid, from, to } ("YYYY-MM-DD", whole days) for a range.
    getLeadStats: build.query({
      query: (arg) => {
        const { hid, from, to } = typeof arg === "object" && arg ? arg : { hid: arg };
        return { url: "/api/v1/analytics/leads", params: from && to ? { hid, from, to } : { hid } };
      },
      transformResponse: (response) => toLegacyLeadStats(response?.data),
      providesTags: ["Lead"],
      extraOptions: APP,
    }),

    // The newest leads of a location (home page), from gian-new GET /api/v1/leads:
    // { leads (gian's row shape), total }. The full Leads page still uses getLeads until it moves.
    getRecentLeads: build.query({
      query: ({ hid, limit = 10 }) => ({ url: "/api/v1/leads", params: { hid, limit } }),
      transformResponse: (response) => ({
        leads: (response?.data?.items ?? []).map(toLegacyLead),
        total: response?.data?.total ?? 0,
      }),
      providesTags: ["Lead"],
      extraOptions: APP,
    }),

    // Every enquiry of a location, unpaged; the analytics page counts them.
    getAllEnquiries: build.query({
      query: (hid) => ({ url: "/api/v1/leads/enquiries", params: { hid } }),
      transformResponse: (response) => response?.data || [],
      providesTags: ["Lead"],
      extraOptions: APP,
    }),

    // { hid, leadId } -> the lead, or null. `hid` is the lead's own location.
    getLead: build.query({
      query: ({ hid, leadId }) => ({
        url: `/api/v1/leads/get/${leadId}`,
        params: { hid },
      }),
      transformResponse: (response) => {
        const docs = response?.result?.docs;
        // the answer has not always had the same shape
        return (
          docs?.lead ||
          docs?.leads?.[0] ||
          response?.result?.lead ||
          (docs && !Array.isArray(docs) ? docs : null)
        );
      },
      providesTags: ["Lead"],
      extraOptions: NODE,
    }),

    // { hid, leadId } -> { chat, conversation }: the lead's WhatsApp chat, for the
    // lead page. `chat` as on the leads (pages/Leads/leadChat.js); `conversation`
    // is null while there is none. Changed in place too: see useChatCache.
    getLeadChat: build.query({
      query: ({ hid, leadId }) => ({
        url: `/api/v1/leads/${leadId}/chat`,
        params: { hid },
      }),
      transformResponse: (response) => response?.result?.docs || { chat: null, conversation: null },
      extraOptions: NODE,
    }),

    // One lead of a filtered list, by its position in it:
    // { hid, position, ...the list's filters } -> { lead, total }.
    // Deliberately not tagged: editing the lead on screen can move it out of
    // the filter, and the page must keep showing that lead, not the next one.
    getLeadAtPosition: build.query({
      query: ({ position, ...filters }) => ({
        url: "/api/v1/leads/get",
        params: toLeadParams({ ...filters, page: position, limit: 1 }),
      }),
      transformResponse: (response) => ({
        lead: response?.result?.docs?.leads?.[0] || null,
        total: response?.result?.pagination?.total || 0,
      }),
      extraOptions: NODE,
    }),

    // Same filters without paging -> { leads, truncated, maxRows }. The
    // server stops at maxRows; truncated says there were more.
    // A mutation so the (large) answer is never cached.
    exportLeads: build.mutation({
      query: ({ page: _page, limit: _limit, ...filters }) => ({
        url: "/api/v1/leads/get",
        params: { ...toLeadParams(filters), is_export: "1" },
      }),
      transformResponse: (response) => ({
        leads: response?.result?.docs?.leads || [],
        truncated: Boolean(response?.result?.truncated),
        maxRows: response?.result?.maxRows || 0,
      }),
      extraOptions: NODE,
    }),

    // { hid, leadId, ...fields to change } e.g. status, followUpDate,
    // turnAwayCode, assignee. WhatsApp leads are addressed by conversationId.
    // Notes with voice recordings go as { hid, leadId, form } (FormData).
    updateLead: build.mutation({
      query: ({ hid, form, ...body }) => ({
        url: `/api/v1/leads/${body.leadId || body.conversationId}/update`,
        method: "PUT",
        params: { hid },
        body: form ?? body,
      }),
      // a new name also reaches the number's calls
      invalidatesTags: ["Lead", "Call"],
      extraOptions: NODE,
    }),

    // Adds one lead by hand (gian-new). Takes the Add lead form's fields:
    // { Name, Contact, Email, hId, status, created_from, campaign_name, notes,
    //   check_in, check_out, numberOfGuest } -> { id (the lead's guest_id), enquiryId }
    createLead: build.mutation({
      query: (lead) => ({
        url: "/api/v1/leads/enquiries",
        method: "POST",
        body: {
          hid: String(lead.hId),
          name: lead.Name,
          phone: lead.Contact,
          email: lead.Email || null,
          source: lead.created_from || null,
          stage: lead.status || "Open",
          campaign: lead.campaign_name || null,
          notes: (lead.notes || []).map(({ activitySource, message, createdAt, updatedAt }) => ({
            activitySource,
            message,
            createdAt,
            updatedAt,
          })),
          checkIn: lead.check_in || null,
          checkOut: lead.check_out || null,
          guests: lead.numberOfGuest != null && lead.numberOfGuest !== "" ? String(lead.numberOfGuest) : null,
        },
      }),
      transformResponse: (response) => response?.data,
      invalidatesTags: ["Lead"],
      extraOptions: APP,
    }),

    // "I'm interested in services": a request to the Eazotel team (gian-new)
    requestServices: build.mutation({
      query: (services) => ({
        url: "/api/v1/leads/service-requests",
        method: "POST",
        body: { services },
      }),
      extraOptions: APP,
    }),

    // up to 100 lead ids at a time
    deleteLeads: build.mutation({
      query: (ids) => ({
        url: "/api/v1/leads/enquiries",
        method: "DELETE",
        body: { ids },
      }),
      invalidatesTags: ["Lead"],
      extraOptions: APP,
    }),

    // { hid, leads } - one batch of leads read from a CSV file
    importLeads: build.mutation({
      query: ({ hid, leads }) => ({
        url: "/api/v1/leads/import",
        method: "POST",
        params: { hid },
        body: leads,
      }),
      extraOptions: NODE,
    }),

    // --- Import & Convert Leads (spreadsheet upload) ---
    // file -> { importId, headers, totalRows, columnValues }
    uploadLeadsImportFile: build.mutation({
      query: (file) => {
        const body = new FormData();
        body.append("file", file);
        return { url: "/api/v1/leads-import/upload", method: "POST", body };
      },
      transformResponse: (response) => response?.result?.doc || {},
      extraOptions: NODE,
    }),

    // { hid, importId, mapping, rules } -> what the import would change
    previewLeadsImport: build.mutation({
      query: ({ hid, ...body }) => ({
        url: "/api/v1/leads-import/preview",
        method: "POST",
        params: { hid },
        body,
      }),
      transformResponse: (response) => response?.result,
      extraOptions: NODE,
    }),

    // pulls the latest leads from the connected Meta lead forms
    // Fetch Meta leads for selected date range
syncMetaLeads: build.mutation({
  query: ({ hid, from, to }) => ({
    url: "/api/v1/meta/leads/bulk-import",
    method: "POST",
    params: {
      hid,
      from,
      to,
    },
    body: {},
  }),
  invalidatesTags: ["Lead"],
  extraOptions: NODE,
}),

    // hid -> { google|wordpress|webflow: { usedOld, movedAt } }: whether the old gian webhook brought
    // this account leads, and whether the hotel said it moved to the new link (Settings → Lead webhooks)
    getLeadWebhookStatus: build.query({
      query: (hid) => ({ url: "/api/v1/leads/webhooks", params: { hid } }),
      transformResponse: (response) => response?.data ?? null,
      providesTags: ["LeadWebhooks"],
      extraOptions: APP,
    }),
    // { hid, kind, moved } -> the new status
    setLeadWebhookMoved: build.mutation({
      query: ({ hid, kind, moved }) => ({ url: `/api/v1/leads/webhooks/${kind}`, method: "PUT", body: { hid: String(hid), moved } }),
      transformResponse: (response) => response?.data ?? null,
      onQueryStarted: (arg, { dispatch, queryFulfilled }) =>
        queryFulfilled.then(
          ({ data }) => data && dispatch(leadsApi.util.upsertQueryData("getLeadWebhookStatus", arg.hid, data)),
          () => {},
        ),
      extraOptions: APP,
    }),

  }),
});

export const {
  useGetLeadsQuery,
  useGetRecentLeadsQuery,
  useLazyGetLeadsQuery,
  useGetLeadStatsQuery,
  useGetAllEnquiriesQuery,
  useGetLeadQuery,
  useGetLeadChatQuery,
  useGetLeadAtPositionQuery,
  useExportLeadsMutation,
  useUpdateLeadMutation,
  useCreateLeadMutation,
  useRequestServicesMutation,
  useDeleteLeadsMutation,
  useImportLeadsMutation,
  useUploadLeadsImportFileMutation,
  usePreviewLeadsImportMutation,
  useSyncMetaLeadsMutation,
  useGetLeadWebhookStatusQuery,
  useSetLeadWebhookMovedMutation,
} = leadsApi;
