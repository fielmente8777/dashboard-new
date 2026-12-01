// npm run test:lead-activity
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { isAssignedTo } from "../hooks/useCurrentMember.js";
import { LEAD_ACTIONS } from "./leadActivity.js";

const known = (map) => (id) => (id ? map[id] : undefined);

describe("activity log: lead changes", () => {
  it("names the old and new Attempted by, and the lead", () => {
    const line = LEAD_ACTIONS.updateLead(
      { leadId: "L1", assignee: "Aman", assigneeEmail: "aman@h.com" },
      known({ L1: { name: "Priya Sharma", assignee: "Riya" } }),
    );
    assert.equal(line.summary, "Changed Attempted by from Riya to Aman on lead Priya Sharma");
    assert.equal(line.details.previousAssignee, "Riya");
    assert.equal(line.details.assignee, "Aman");
    assert.deepEqual(line.after, { assignee: "Aman" });
  });

  it("the first Attempted by is 'set', not 'changed'", () => {
    const line = LEAD_ACTIONS.updateLead({ leadId: "L1", assignee: "Aman" }, known({ L1: { name: "Priya" } }));
    assert.equal(line.summary, "Set Attempted by to Aman on lead Priya");
  });

  it("puts several changes in one sentence", () => {
    const line = LEAD_ACTIONS.updateLead(
      { leadId: "L1", status: "Turn Away", turnAwayCode: "Price", followUpDate: null, assignee: "Aman", notes: [] },
      known({}),
    );
    assert.equal(line.summary, "Moved it to Turn Away (Price), set Attempted by to Aman, updated its notes on a lead");
  });

  it("a chat's update is found by its conversation id", () => {
    const line = LEAD_ACTIONS.updateLead(
      { conversationId: "C1", assignee: "Aman" },
      known({ C1: { name: "Guest on WhatsApp", assignee: "Riya" } }),
    );
    assert.match(line.summary, /from Riya to Aman on lead Guest on WhatsApp/);
    assert.equal(line.details.leadId, "C1");
  });

  it("follow-up only changes are named; anything else falls back to the generic line", () => {
    assert.equal(LEAD_ACTIONS.updateLead({ leadId: "L1", followUpDate: "2026-12-02" }, known({})).summary, "Set a follow-up on a lead");
    assert.equal(LEAD_ACTIONS.updateLead({ leadId: "L1", email: "x" }, known({})), null);
    assert.equal(LEAD_ACTIONS.updateLead(null, known({})), null);
  });

  it("keeps details small and flat (gian-new accepts at most 15, strings ≤300)", () => {
    const line = LEAD_ACTIONS.updateLead({ leadId: "L1", status: "Converted", assignee: "A".repeat(500) }, known({}));
    assert.ok(Object.keys(line.details).length <= 15);
    for (const value of Object.values(line.details)) {
      assert.ok(value === null || ["string", "number", "boolean"].includes(typeof value));
      if (typeof value === "string") assert.ok(value.length <= 300);
    }
    assert.ok(line.summary.length <= 200);
  });
});

describe("activity log: bookings, leads, calls", () => {
  it("says whether a booking came from a lead", () => {
    assert.equal(
      LEAD_ACTIONS.createReservation({ createdVia: "lead", guestName: "Priya", leadId: "L1", total: 5000 }).summary,
      "Converted lead Priya to a booking",
    );
    assert.equal(LEAD_ACTIONS.createReservation({ createdVia: "reservation_desk", guestName: "Asha" }).summary, "Made a new booking for Asha");
    assert.equal(LEAD_ACTIONS.createReservation({}).summary, "Made a new booking for a guest");
  });

  it("names new leads and calls", () => {
    assert.equal(LEAD_ACTIONS.createLead({ Name: "Priya", created_from: "other" }).summary, "Added lead Priya (source: other)");
    assert.equal(LEAD_ACTIONS.makeCall({ guestName: "Priya", leadId: "L1" }).summary, "Called Priya through Exotel");
  });
});

describe("is this lead mine?", () => {
  const me = { userName: "Aman", emailId: "Aman@Hotel.com" };
  it("by email, ignoring case", () => {
    assert.equal(isAssignedTo(me, "Someone", "aman@hotel.com"), true);
    assert.equal(isAssignedTo(me, "Aman", "riya@hotel.com"), false);
  });
  it("by name when there is no email on the lead", () => {
    assert.equal(isAssignedTo(me, "aman", undefined), true);
    assert.equal(isAssignedTo(me, "Riya", undefined), false);
  });
  it("nobody set, or nobody signed in", () => {
    assert.equal(isAssignedTo(me, "", null), false);
    assert.equal(isAssignedTo(null, "Aman", null), false);
  });
});
