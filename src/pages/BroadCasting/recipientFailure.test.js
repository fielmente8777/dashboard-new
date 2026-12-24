import { test } from "node:test";
import assert from "node:assert/strict";
import { canResend, metaHelpLink, recipientFailure } from "./recipientFailure.js";

test("a number not on WhatsApp is final: never sent again", () => {
  const r = recipientFailure({ errorCode: "131026", error: "Message undeliverable" });
  assert.equal(r.reason, "This number may not be on WhatsApp.");
  assert.equal(r.final, true);
});

test("an old row without a code is read from its words", () => {
  assert.equal(recipientFailure({ error: "Not on WhatsApp, or can't receive messages" }).final, true);
  assert.equal(recipientFailure({ error: "This person stopped marketing messages" }).final, true);
});

test("Meta's per-person limit says when it is tried again", () => {
  const r = recipientFailure({
    error: "This message was not delivered to maintain healthy ecosystem engagement.",
    autoRetryAt: "2026-12-24T10:00:00Z",
  });
  assert.equal(r.final, false);
  assert.match(r.reason, /many marketing messages/);
  assert.match(r.next, /^Tries again by itself on /);
});

test("after two tries it points to Resend", () => {
  const r = recipientFailure({ errorCode: "131049", autoRetries: 2 });
  assert.equal(r.next, "Tried again twice. Use Resend to try once more.");
});

test("Meta's experiment group is final", () => {
  assert.equal(recipientFailure({ error: "User's number is part of an experiment" }).final, true);
});

test("2026-12-23 Corbett The Grand: a payment problem can be sent again once fixed, with Meta's link", () => {
  const row = { status: "failed", errorCode: "131042", error: "Business eligibility payment issue" };
  assert.match(recipientFailure(row).reason, /payment/);
  assert.ok(recipientFailure(row).link);
  assert.equal(canResend(row), true);
  assert.match(metaHelpLink(row), /error-codes/);
  assert.equal(metaHelpLink({ ...row, errorLink: "https://developers.facebook.com/x" }), "https://developers.facebook.com/x");
});

test("a bad phone number and 'not on WhatsApp' get no tick box", () => {
  assert.equal(canResend({ status: "failed", errorCode: "bad_phone" }), false);
  assert.equal(canResend({ status: "failed", errorCode: "131026", error: "Message undeliverable" }), false);
  assert.equal(canResend({ status: "failed", error: "A template value is not valid." }), true);
  assert.equal(canResend({ status: "read" }), false);
});
