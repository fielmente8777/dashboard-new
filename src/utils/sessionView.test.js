// npm run test:session-view
import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { fromSessionView, toLegacyAuthUser, toLegacyProfile } from "./sessionView.js";

const ownerView = {
  user: { id: "u1", email: "owner@lake.test", name: "Asha", phone: "98765", role: "superadmin", isOwner: true },
  perms: ["bookingEngine", "cms"],
  account: {
    ndid: "lake",
    name: "Lake Group",
    domain: "lakegroup",
    email: "hi@lake.test",
    phone: "12345",
    currency: "INR",
    links: { website: "https://lakegroup.eazotel.com", bookingEngine: null },
  },
  properties: [
    { hid: "11111111", name: "Lake View", city: "Nainital", state: null, country: "India", pinCode: null, perms: ["cms"] },
    { hid: "22222222", name: "Hill Top", city: "Mussoorie", state: null, country: "India", pinCode: null, perms: ["cms"] },
  ],
  subscription: {
    plan: { id: "p1", name: "PRO" },
    status: "ACTIVE",
    state: "active",
    startDate: "2026-12-01T00:00:00.000Z",
    endDate: "2027-01-01T00:00:00.000Z",
    autoRenew: false,
    stopped: null,
    apps: [{ code: "eazbot", name: "Eazbot", isTrial: true, endDate: "2026-12-15T00:00:00.000Z", active: true }],
    appAccess: { eazbot: true, whatsapp: false },
  },
  needsOnboarding: false,
  switchedBy: null,
};

describe("sessionView: the old shapes the pages read", () => {
  it("gives nexon's getuser shape: profile, hotels by hid, links and subscription", () => {
    const profile = toLegacyProfile(ownerView);
    assert.equal(profile.Status, true);
    assert.equal(profile.Profile.ndid, "lake");
    assert.equal(profile.Profile.hotelName, "Lake Group");
    assert.deepEqual(Object.keys(profile.Profile.hotels), ["11111111", "22222222"]);
    assert.equal(profile.Profile.hotels["11111111"].local, "Lake View");
    assert.deepEqual(profile.Data, {
      ndid: "lake",
      websiteLink: "https://lakegroup.eazotel.com",
      bookingEngineLink: null,
    });
    assert.equal(profile.SubscriptionDetails.endDate, "2027-01-01T00:00:00.000Z");
    assert.equal(profile.SubscriptionDetails.planId.planName, "PRO");
    assert.equal(profile.Admin, true);
  });

  it("an owner is an admin with every property and no assigned list", () => {
    const user = toLegacyAuthUser(ownerView);
    assert.equal(user.isAdmin, true);
    assert.equal(user.emailId, "owner@lake.test");
    assert.equal(user.displayName, "Asha");
    assert.deepEqual(user.assigned_location, []);
    assert.deepEqual(user.accessScope, { bookingEngine: true, cms: true });
  });

  it("a team member gets their own properties with their own access at each", () => {
    const member = toLegacyAuthUser({
      ...ownerView,
      user: { ...ownerView.user, isOwner: false, role: "admin" },
      perms: [],
      properties: [{ ...ownerView.properties[1], perms: ["enquiriesManagement", "leadgenform"] }],
    });
    assert.equal(member.isAdmin, false);
    assert.deepEqual(member.assigned_location, [
      { hid: "22222222", accessScope: { enquiriesManagement: true, leadgenform: true } },
    ]);
  });

  it("a staff pause shows as staffStop, which the lock screen reads", () => {
    const { subscription } = fromSessionView({
      ...ownerView,
      subscription: { ...ownerView.subscription, state: "stopped", stopped: { kind: "paused", at: "2026-12-05T00:00:00.000Z", reason: null } },
    });
    assert.deepEqual(subscription.staffStop, { kind: "paused", at: "2026-12-05T00:00:00.000Z", reason: null });
  });

  it("a new account with nothing yet: empty profile, no links, no subscription", () => {
    const fresh = fromSessionView({
      user: { id: "u2", email: "new@hotel.test", name: null, phone: null, role: "superadmin", isOwner: true },
      perms: [],
      account: null,
      properties: [],
      subscription: null,
      needsOnboarding: true,
      switchedBy: null,
    });
    assert.deepEqual(fresh.profile.Profile, {});
    assert.equal(fresh.profile.Data, null);
    assert.equal(fresh.subscription, null);
    assert.equal(fresh.needsOnboarding, true);
  });
});
