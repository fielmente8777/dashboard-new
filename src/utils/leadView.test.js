// npm run test:lead-view
import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { toLegacyCallAnalytics, toLegacyLead, toLegacyLeadStats } from "./leadView.js";

describe("leadView: gian-new answers in the shapes the pages read", () => {
  it("a lead", () => {
    const lead = toLegacyLead({
      id: "l1",
      hid: "11111111",
      name: "Ravi",
      email: null,
      phone: "98765",
      subject: null,
      message: null,
      source: "facebook",
      stage: "Converted",
      createdAt: "2026-12-06T19:30:00.000Z",
      assignee: null,
      convertedBy: "desk@lake.test",
      notesCount: 2,
      campaign: { id: "c1", name: "Winter offer", adId: null, adName: null, formId: null },
      instagramUsername: null,
    });
    assert.equal(lead._id, "l1");
    assert.equal(lead.Contact, "98765");
    assert.equal(lead.Email, "");
    assert.equal(lead.created_from, "facebook");
    assert.equal(lead.notes.length, 2);
    assert.equal(lead.meta.campaign_name, "Winter offer");
  });

  it("the home page's lead numbers", () => {
    const stats = toLegacyLeadStats({
      total: 12,
      converted: 3,
      bySource: [{ key: "website", count: 12 }],
      byStage: [{ key: "open", count: 9 }],
      today: 2,
      whatsappConversations: 5,
      window: null,
    });
    assert.equal(stats.totalLeads[0].count, 12);
    assert.equal(stats.convertedLeads[0].count, 3);
    assert.deepEqual(stats.sourceBreakdown, [{ _id: "website", count: 12 }]);
    assert.equal(stats.todayLeads, 2);
  });

  it("call analytics groups", () => {
    const calls = toLegacyCallAnalytics({ summary: {}, trend: [], byStatus: [{ key: "completed", count: 8 }], byDirection: [], byStage: [], topCallers: [] });
    assert.deepEqual(calls.statusDistribution, [{ status: "completed", count: 8 }]);
  });
});
