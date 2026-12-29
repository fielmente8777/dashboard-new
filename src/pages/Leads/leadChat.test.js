import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  autoReplyState,
  describeLeadChat,
  guestFirstName,
  leadChatLine,
  leadChatProgress,
  leadTemplateValues,
  toWhatsAppNumber,
} from "./leadChat.js";

describe("a lead's WhatsApp chat in words", () => {
  it("has a badge for every state, and none for Instagram and Messenger leads", () => {
    assert.equal(describeLeadChat(null), null);
    assert.equal(describeLeadChat({ state: "none" }).label, "Not started");
    assert.equal(describeLeadChat({ state: "waiting", read: false }).label, "Sent, waiting for reply");
    assert.equal(describeLeadChat({ state: "waiting", read: true }).label, "Read, waiting for reply");
    assert.equal(describeLeadChat({ state: "connected" }).tone, "green");
  });

  it("says why nothing went out", () => {
    assert.match(leadChatLine({ state: "none", reason: "off" }), /was off/);
    assert.match(leadChatLine({ state: "failed", reason: "no_credits" }), /credits/);
    assert.match(leadChatLine({ state: "failed", reason: "failed", detail: "Not on WhatsApp" }), /Not on WhatsApp$/);
    assert.equal(leadChatLine({ state: "none", reason: null }), "No message has gone out yet.");
    // Fielmente's first live test, Dec 2026
    assert.match(leadChatLine({ state: "failed", reason: "failed", detail: "Business eligibility payment issue" }), /payment method/);
  });

  it("counts the steps", () => {
    assert.deepEqual(
      [{ state: "none" }, { state: "waiting" }, { state: "waiting", read: true }, { state: "connected" }].map(leadChatProgress),
      [1, 2, 3, 4],
    );
  });
});

describe("a message to a lead", () => {
  it("gets the country code", () => {
    assert.equal(toWhatsAppNumber("+91 98765-43210"), "919876543210");
    assert.equal(toWhatsAppNumber("8140483847"), "918140483847");
    assert.equal(toWhatsAppNumber("09876543210"), "919876543210");
    assert.equal(toWhatsAppNumber("+6581234567"), "6581234567");
    assert.equal(toWhatsAppNumber("+977 9812345678"), "9779812345678");
  });

  it("names the guest and the hotel", () => {
    assert.equal(guestFirstName("Mr. Rohit Menon"), "Rohit");
    assert.equal(guestFirstName("PRIYA NAIR"), "Priya");
    assert.equal(guestFirstName("a@b.co"), "there");
    assert.deepEqual(
      leadTemplateValues({ body: ["Asha", "Sample", "2 PM"], header: [] }, { name: "Kabir Singh", hotelName: "Lake View" }),
      { body: ["Kabir", "Lake View", "2 PM"], header: [] },
    );
  });
});

describe("the automatic message's state", () => {
  const templates = [{ name: "ok", status: "APPROVED" }, { name: "new", status: "PENDING" }, { name: "bad", status: "REJECTED" }];
  const label = (config) => autoReplyState(config, templates).label;
  it("never looks fine when nothing is sent", () => {
    assert.equal(label({ enabled: false, templateName: "ok" }), "Off");
    // Fielmente, Dec 2026: on, but a flow with none chosen
    assert.equal(label({ enabled: true, type: "flow", templateName: null }), "Not sending: choose a template");
    assert.equal(label({ enabled: true, templateName: "gone" }), "Not sending: template not found");
    assert.equal(label({ enabled: true, templateName: "new" }), "Waiting for WhatsApp's approval");
    assert.equal(label({ enabled: true, templateName: "bad" }), "Not sending: template rejected");
    assert.equal(label({ enabled: true, templateName: "ok" }), "On");
  });
});
