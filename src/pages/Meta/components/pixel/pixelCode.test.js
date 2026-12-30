import assert from "node:assert/strict";
import { test } from "node:test";
import { pixelIdFrom, pixelSnippet, stepCounts } from "./pixelCode.js";

test("a Pixel ID alone or from Meta's snippet, and our own snippet reads back", () => {
  assert.equal(pixelIdFrom(" 304923922224821 "), "304923922224821");
  assert.equal(pixelIdFrom(pixelSnippet("304923922224821")), "304923922224821");
  for (const bad of ["", "12", "G-ABC", null, "1234567890'); alert(1); ('"]) assert.equal(pixelIdFrom(bad), "");
});

test("no snippet without a real ID", () => {
  assert.equal(pixelSnippet("'); alert(1); ('"), "");
});

test("both kinds of leads add up in one row per step", () => {
  const rows = [
    { event: "Lead received", state: "sent", count: 10 },
    { event: "LeadSubmitted", state: "sent", count: 5 },
    { event: "Booked", state: "sent", count: 2 },
    { event: "Purchase", state: "refused", count: 1 },
    { event: "Purchase", state: "sending", count: 1 },
  ];
  const by = Object.fromEntries(stepCounts(rows).map((s) => [s.label, [s.sent, s.notSent]]));
  assert.deepEqual(by, { Enquiries: [15, 0], Contacted: [0, 0], Qualified: [0, 0], "Quotations sent": [0, 0], Bookings: [2, 1] });
  assert.equal(stepCounts().length, 5);
});
