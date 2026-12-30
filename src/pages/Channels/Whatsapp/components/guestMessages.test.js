import assert from "node:assert/strict";
import test from "node:test";
import { approvalOf, problemsOf, resultOf, toForm } from "./guestMessages.js";

test("the form starts from what is saved, all off when nothing is", () => {
  assert.deepEqual(toForm(null), { on: { confirmed: false, arrival: false, thanks: false }, reviewLink: "", checkInTime: "" });
  const form = toForm({ reviewLink: "https://g.page/r/x", checkInTime: "14:00", messages: [{ kind: "arrival", on: true }] });
  assert.deepEqual(form, { on: { confirmed: false, arrival: true, thanks: false }, reviewLink: "https://g.page/r/x", checkInTime: "14:00" });
});

test("a check-in time is needed only for the message before arrival", () => {
  const form = toForm(null);
  assert.deepEqual(problemsOf(form), {});
  assert.ok(problemsOf({ ...form, on: { ...form.on, arrival: true } }).checkInTime);
  assert.deepEqual(problemsOf({ ...form, on: { ...form.on, arrival: true }, checkInTime: "2 pm" }), {});
});

test("the review link must be a web address, or empty", () => {
  const link = (reviewLink) => problemsOf({ ...toForm(null), reviewLink }).reviewLink;
  for (const ok of ["", "https://g.page/r/x/review", "g.page/r/x/review"]) assert.equal(link(ok), undefined, ok);
  for (const bad of ["http://g.page/x", "review", "javascript:alert(1)", "https://a b.com"]) assert.ok(link(bad), bad);
});

test("Meta's review in plain words", () => {
  assert.equal(approvalOf({ status: "APPROVED" }).label, "Approved");
  assert.equal(approvalOf(null).label, "Goes to Meta for approval");
  assert.equal(approvalOf({ status: "PENDING" }).label, "Meta is checking it");
  assert.equal(approvalOf({ status: "REJECTED", reason: "INVALID_FORMAT" }).hint, "INVALID_FORMAT");
  assert.equal(resultOf({ kind: "thanks", status: "no_number" }).label, "No valid number");
});
