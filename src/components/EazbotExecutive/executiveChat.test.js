import assert from "node:assert/strict";
import { test } from "node:test";
import { endedText, lastVisitorSeq, mergeChat, unreadCount } from "./executiveChat.js";

const msg = (seq, from = "visitor") => ({ seq, from, text: `m${seq}`, at: seq, clientId: `c${seq}` });
const chat = (messages, more = {}) => ({ requestId: "r", visitor: { name: "A" }, messages, ended: false, ...more });

test("a slow, older answer never removes newer messages", () => {
  const merged = mergeChat(chat([msg(1), msg(2, "executive")]), chat([msg(1)]));
  assert.deepEqual(merged.messages.map((m) => m.seq), [1, 2]);
});

test("the same message is shown once, in order", () => {
  const merged = mergeChat(chat([msg(1), msg(3)]), chat([msg(2), msg(3)]));
  assert.deepEqual(merged.messages.map((m) => m.seq), [1, 2, 3]);
});

test("an ended chat stays ended, and keeps its visitor", () => {
  const merged = mergeChat(chat([], { ended: true, endedBy: "visitor" }), { requestId: "r", messages: [], ended: false });
  assert.equal(merged.ended, true);
  assert.equal(merged.visitor.name, "A");
  assert.equal(endedText(merged), "The visitor ended this chat.");
});

test("unread counts only the visitor's new messages", () => {
  const c = chat([msg(1), msg(2, "executive"), msg(3)]);
  assert.equal(unreadCount(c), 2);
  assert.equal(unreadCount(c, 1), 1);
  assert.equal(lastVisitorSeq(c), 3);
});
