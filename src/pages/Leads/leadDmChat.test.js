import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { dmChannelIdOf, dmChatLine, findLeadConversation } from "./leadDmChat.js";

describe("a lead from a DM", () => {
  it("is known by its source", () => {
    assert.equal(dmChannelIdOf({ created_from: "instagram" }), "instagram");
    assert.equal(dmChannelIdOf({ created_from: "Messenger" }), "messenger");
    assert.equal(dmChannelIdOf({ created_from: "whatsapp" }), null);
    // Meta lead-form ads are not DMs
    assert.equal(dmChannelIdOf({ created_from: "facebook" }), null);
    assert.equal(dmChannelIdOf(null), null);
  });

  it("finds its own chat, by the chat's id first, then by the lead's", () => {
    const chats = [{ _id: "c1", leadId: "l9" }, { _id: "c2", leadId: "l1" }];
    assert.equal(findLeadConversation(chats, { _id: "l1", conversationId: "c1" })._id, "c1");
    assert.equal(findLeadConversation(chats, { _id: "l1" })._id, "c2");
    assert.equal(findLeadConversation(chats, { _id: "l1", conversationId: "gone" })._id, "c2");
  });

  it("never shows another guest's chat", () => {
    assert.equal(findLeadConversation([{ _id: "c1" }, { _id: "c2", leadId: null }], { _id: "l1" }), null);
    assert.equal(findLeadConversation([{ _id: "undefined" }], { _id: "l1" }), null);
    assert.equal(findLeadConversation(undefined, { _id: "l1", conversationId: "c1" }), null);
  });

  it("says when the team may write", () => {
    assert.match(dmChatLine(true, "Instagram"), /reply freely/);
    assert.match(dmChatLine(false, "Instagram"), /^The guest's last message.*Instagram lets you/);
  });
});
