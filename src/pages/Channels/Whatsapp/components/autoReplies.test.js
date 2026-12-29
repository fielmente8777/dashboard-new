import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { findThankYou, guestFacingName, startingName, thanksNobody, toConfigs, toSaved, withThankYou } from "./autoReplies.js";
import { thankYouFor } from "./templateLibraryData.js";

const thanks = {
  name: "thank_you_enquiry",
  status: "APPROVED",
  language: "en_US",
  components: [
    { type: "BODY", text: "Hi {{1}}", example: { body_text: [["Rohit"]] } },
    { type: "BUTTONS", buttons: [{ type: "QUICK_REPLY", text: "Yes, chat here" }] },
  ],
};

describe("the ready-made thank-you", () => {
  it("has the property's name written out, so a login name never reaches a guest", () => {
    const made = thankYouFor("Naad Wellness");
    assert.match(made.body, /^Hi \{\{1\}\}, thank you for your enquiry with Naad Wellness\./);
    assert.ok(!made.body.includes("{{2}}"));
    assert.deepEqual(made.bodyVariables, ["Rohit"]);
    assert.match(thankYouFor("").body, /enquiry with us\./);
    assert.match(thankYouFor("Cash $& Carry").body, /with Cash \$& Carry\./);
  });

  it("starts from a readable name", () => {
    assert.equal(guestFacingName("naad wellness"), "Naad Wellness");
    assert.equal(guestFacingName(" The  Rudraksh Retreat "), "The Rudraksh Retreat");
    assert.equal(guestFacingName("stayXP"), "stayXP");
    assert.equal(guestFacingName(null), "");
    assert.equal(startingName("aspaserviceapartments", "ASPA Service Apartments"), "ASPA Service Apartments");
    assert.equal(startingName("syahudaipur", "Syah Udaipur"), "Syah Udaipur");
    assert.equal(startingName("Midori Chennai", "midorionmahaballipuram"), "Midori Chennai");
    assert.equal(startingName("arkaya", ""), "Arkaya");
    assert.equal(startingName("", "Stay Inn"), "Stay Inn");
  });
});

describe("turning it on for every new lead", () => {
  it("is offered to a new client, and to one whose switches are on with nothing to send", () => {
    assert.equal(thanksNobody(undefined), true);
    // Aroha Palms, Dec 2026: every source on, each with a flow that can't be sent first
    assert.equal(thanksNobody({ metaLead: { enabled: true, type: "flow", flowId: "f1" } }), true);
    assert.equal(thanksNobody({ metaLead: { enabled: true, type: "template", templateName: "x" } }), false);
    assert.equal(thanksNobody({ whatsapp: { enabled: true, type: "text", message: "Hi" } }), true);
  });

  it("turns on every source, and leaves a client's own choices alone", () => {
    const before = {
      metaLead: { enabled: true, type: "template", templateName: "own", templateMeta: { name: "own" } },
      whatsapp: { enabled: true, type: "flow", flowId: "f1" },
    };
    const saved = toSaved(withThankYou(before, thanks), [thanks]);
    assert.equal(saved.googleLead.templateName, "thank_you_enquiry");
    assert.equal(saved.webform.enabled && saved.eazbot.enabled, true);
    assert.deepEqual(saved.googleLead.templateMeta.variables, ["Rohit"]);
    assert.equal(saved.metaLead.templateName, "own");
    assert.deepEqual(saved.metaLead.templateMeta, { name: "own" });
    assert.deepEqual([saved.whatsapp.type, saved.whatsapp.flowId], ["flow", "f1"]);
  });

  it("uses a thank-you the client already has, an approved one first", () => {
    assert.equal(findThankYou([{ name: "thanks_new", status: "PENDING" }, thanks]).name, "thank_you_enquiry");
    assert.equal(findThankYou([{ name: "thanks_new", status: "PENDING" }]).name, "thanks_new");
    assert.equal(findThankYou([{ name: "thank_you", status: "REJECTED" }, { name: "offer", status: "APPROVED" }]), null);
  });

  it("saves an off source as off", () => {
    assert.deepEqual(toSaved(toConfigs({}), []).metaLead, { enabled: false });
  });
});
