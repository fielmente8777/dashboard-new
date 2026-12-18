// npm run test:billing
import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { comparisonRows } from "./planComparison.js";

// the plans page PDF of 2026-12-14
const limits = (teamMembers, properties, aiCreditsPerUser) => ({ teamMembers, properties, aiCreditsPerUser });
const PLANS = [
  { code: "BASIC", name: "Basic", price: 499, isCustom: false, includedApps: [], limits: limits(1, 1, 100), support: "standard", extraUserPrice: null, frontDeskUserPrice: null },
  { code: "PRO", name: "Pro", price: 999, isCustom: false, includedApps: ["booking_engine", "lead_management"], limits: limits(3, 1, 500), support: "premium", extraUserPrice: null, frontDeskUserPrice: null },
  { code: "ENTERPRISE", name: "Enterprise", price: 0, isCustom: true, includedApps: [], limits: limits(-1, -1, -1), support: "enterprise", extraUserPrice: null, frontDeskUserPrice: 0 },
];
const APPS = [
  { code: "booking_engine", name: "Booking Engine + Reservation Desk", price: 1000 },
  { code: "lead_management", name: "Lead Management", price: 500 },
  { code: "whatsapp", name: "WhatsApp Chat", price: 1000 },
  { code: "exotel", name: "Exotel Call Tracking", price: 1000 },
  { code: "eazbot", name: "Eazbot", price: 500 },
  { code: "meta", name: "Meta Leads", price: 500 },
];
const SETTINGS = { seatPrice: 499, frontDeskSeatPrice: 149 };

describe("comparisonRows", () => {
  const rows = comparisonRows(PLANS, APPS, SETTINGS);
  const byLabel = (label) => rows.find((r) => r.label === label)?.cells;

  it("prices and users read as on the plans page", () => {
    assert.deepEqual(byLabel("Platform fee / property"), ["₹499", "₹999", "Custom quote"]);
    assert.deepEqual(byLabel("Properties"), ["1", "1", "Unlimited"]);
    assert.deepEqual(byLabel("Full users included"), ["1 (admin)", "3 (incl. admin)", "As quoted"]);
    assert.deepEqual(byLabel("Extra full user"), ["₹499 / month", "₹499 / month", "Volume pricing"]);
    assert.deepEqual(byLabel("Front-desk user"), ["₹149 / month", "₹149 / month", "Included"]);
    assert.deepEqual(byLabel("AI wallet money per user / month"), ["₹100", "₹500", "Custom"]);
    assert.deepEqual(byLabel("Support"), ["Email", "Priority", "Dedicated account manager"]);
  });

  it("apps that read the same share a row", () => {
    assert.deepEqual(byLabel("Booking Engine + Reservation Desk"), ["Add-on · ₹1,000", "Included", "Included"]);
    assert.deepEqual(byLabel("Lead Management"), ["Add-on · ₹500", "Included", "Included"]);
    assert.deepEqual(byLabel("WhatsApp Chat, Exotel Call Tracking"), [
      "Add-on · ₹1,000 each",
      "Add-on · ₹1,000 each",
      "Included",
    ]);
    assert.deepEqual(byLabel("Eazbot, Meta Leads"), ["Add-on · ₹500 each", "Add-on · ₹500 each", "Included"]);
  });
});
