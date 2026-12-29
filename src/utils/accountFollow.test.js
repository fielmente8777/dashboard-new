import assert from "node:assert/strict";
import { test } from "node:test";
import { nextPageView, openedElsewhere } from "./accountFollow.js";

const start = { account: null, key: 0 };
const A = { ndid: "client-a", hid: "1" };
const B = { ndid: "client-b", hid: "9" };

test("loading the first account does not draw the page twice", () => {
  assert.equal(nextPageView(start, { ndid: "client-a", hid: null }), start);
  assert.equal(nextPageView(start, A).key, 0);
});

test("the page starts fresh for another client, and for another property of the same client", () => {
  const onA = nextPageView(start, A);
  assert.equal(nextPageView(onA, B).key, 1);
  assert.equal(nextPageView(onA, { ...A, hid: "2" }).key, 1);
});

test("nothing happens while the same account stays open or is briefly unknown", () => {
  const onA = nextPageView(start, A);
  assert.equal(nextPageView(onA, A), onA);
  assert.equal(nextPageView(onA, { ndid: "client-a", hid: null }), onA);
});

test("going back to the first client also starts fresh", () => {
  const back = nextPageView(nextPageView(nextPageView(start, A), B), A);
  assert.equal(back.key, 2);
});

test("a tab follows only when another tab opened a different client", () => {
  assert.equal(openedElsewhere({ key: "ndid", newValue: "client-b" }, "client-a"), true);
  assert.equal(openedElsewhere({ key: "ndid", newValue: "client-a" }, "client-a"), false, "same client");
  assert.equal(openedElsewhere({ key: "ndid", newValue: null }, "client-a"), false, "signed out");
  assert.equal(openedElsewhere({ key: "hid", newValue: "9" }, "client-a"), false, "another property");
  assert.equal(openedElsewhere({ key: null, newValue: null }, "client-a"), false, "storage emptied");
  assert.equal(openedElsewhere({ key: "ndid", newValue: "client-b" }, null), false, "nothing open yet");
});
