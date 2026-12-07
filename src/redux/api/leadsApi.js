import { baseApi } from "./baseApi";
import { toLegacyLead, toLegacyLeadStats } from "../../utils/leadView";

const NODE = { service: "node" };
// gian-new (dashboard v3)
const APP = { service: "app" };

const api = baseApi.enhanceEndpoints({ addTagTypes: ["Lead"] });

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
    getLeadStats: build.query({
      query: (hid) => ({ url: "/api/v1/analytics/leads", params: { hid } }),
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
      query: (hid) => ({
        url: "/eazotel/get-all-contact-queries",
        params: { hId: hid },
      }),
      transformResponse: (response) => response?.Data || [],
      providesTags: ["Lead"],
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

    // Adds one lead by hand. Body: { Name, Contact, Email, hId, ndid, Domain,
    // status, created_from, campaign_name, notes, check_in, check_out, numberOfGuest }
    createLead: build.mutation({
      query: (body) => ({ url: "/eazotel/addcontacts", method: "POST", body }),
      invalidatesTags: ["Lead"],
    }),

    // up to 10 lead ids at a time
    deleteLeads: build.mutation({
      query: (ids) => ({
        url: "/eazotel/delete-multiple-contact-queries",
        method: "DELETE",
        body: { ids },
      }),
      invalidatesTags: ["Lead"],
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

    // --- one-time password that guards the export ---
    // sends the code to the account's WhatsApp number
    // { hid, channel: "whatsapp" | "email" }. Email goes only to the owner's login email and the
    // marketing email; the answer's result.docs.sentTo lists them masked.
    sendExportOtp: build.mutation({
      query: ({ hid, channel = "whatsapp" }) => ({
        url: "/api/v1/otp/send-otp",
        method: "POST",
        params: { hid, channel },
      }),
      extraOptions: NODE,
    }),

    // where the export code can be emailed, masked: { email: ["ow***@hotel.com", ...] }
    getExportOtpTargets: build.query({
      query: () => "/api/v1/otp/targets",
      transformResponse: (response) => response?.result ?? response?.data ?? response,
      extraOptions: NODE,
    }),

    // { ndid, otp } -> true when the code is right
    verifyExportOtp: build.mutation({
      query: (body) => ({
        url: "/api/v1/otp/verify-otp",
        method: "POST",
        body,
      }),
      transformResponse: (response) => ({
        verified: Boolean(
          response?.result?.success && response?.result?.docs?.response,
        ),
        message: response?.result?.responseMessage || response?.responseMessage,
      }),
      extraOptions: NODE,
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
  useGetLeadAtPositionQuery,
  useExportLeadsMutation,
  useUpdateLeadMutation,
  useCreateLeadMutation,
  useDeleteLeadsMutation,
  useImportLeadsMutation,
  useUploadLeadsImportFileMutation,
  usePreviewLeadsImportMutation,
  useSyncMetaLeadsMutation,
  useSendExportOtpMutation,
  useGetExportOtpTargetsQuery,
  useVerifyExportOtpMutation,
} = leadsApi;
