// gian-new's analytics and leads answers -> the shapes the dashboard's pages already read
// (gian's ContactUs rows and its analytics / call-analytics answers). Pure: no imports, so
// `npm run test:lead-view` runs it. Pages should move to the clean shapes over time.

// GET /api/v1/leads item -> a gian ContactUs-like row
export const toLegacyLead = (lead) => ({
  _id: lead.id,
  hId: lead.hid,
  Name: lead.name ?? "",
  Email: lead.email ?? "",
  Contact: lead.phone ?? "",
  Subject: lead.subject ?? "",
  Message: lead.message ?? "",
  created_from: lead.source ?? "",
  status: lead.stage ?? "",
  Created_at: lead.createdAt,
  assignee: lead.assignee ?? "",
  convertedBy: lead.convertedBy ?? null,
  // the list only says how many notes there are; the lead page loads them
  notes: Array.from({ length: lead.notesCount ?? 0 }, () => ({})),
  meta: lead.campaign
    ? {
        campaign_id: lead.campaign.id,
        campaign_name: lead.campaign.name,
        ad_id: lead.campaign.adId,
        ad_name: lead.campaign.adName,
        form_id: lead.campaign.formId,
      }
    : undefined,
  instagram: lead.instagramUsername ? { username: lead.instagramUsername } : undefined,
});

const groups = (rows) => (rows ?? []).map(({ key, count }) => ({ _id: key, count }));

// GET /api/v1/analytics/leads -> gian's GET /analytics answer (docs)
export const toLegacyLeadStats = (stats) =>
  stats
    ? {
        totalLeads: [{ count: stats.total }],
        convertedLeads: [{ count: stats.converted }],
        sourceBreakdown: groups(stats.bySource),
        statusBreakdown: groups(stats.byStage),
        totalWhatsappConversations: stats.whatsappConversations,
        todayLeads: stats.today,
      }
    : null;

const named = (rows, name) => (rows ?? []).map(({ key, count }) => ({ [name]: key, count }));

// GET /api/v1/analytics/calls -> gian's call analytics answer (doc)
export const toLegacyCallAnalytics = (data) =>
  data
    ? {
        summary: data.summary,
        trend: data.trend ?? [],
        statusDistribution: named(data.byStatus, "status"),
        directionDistribution: named(data.byDirection, "direction"),
        stageDistribution: named(data.byStage, "stage"),
        topCallers: data.topCallers ?? [],
      }
    : null;
