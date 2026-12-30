import assert from "node:assert/strict";
import test from "node:test";
import { chatName, chatNumber, HIDDEN_NUMBER, isLeadNumberHidden, isPhoneHidden, samePhone } from "./hiddenNumber.js";

const HIDDEN = "hidden:abcdefghijklmnopabcdefghijklmnop";

test("a hidden number is shown in words, never as the placeholder", () => {
  assert.equal(chatNumber({ phone: HIDDEN }), HIDDEN_NUMBER);
  assert.equal(chatName({ phone: HIDDEN }), HIDDEN_NUMBER);
  assert.equal(chatName({ phone: HIDDEN, waUsername: "asha.k" }), "@asha.k");
  assert.equal(chatName({ phone: HIDDEN, waUsername: "asha.k", name: "Asha" }), "Asha");
});

test("numbers stay as they were", () => {
  assert.equal(chatNumber({ phone: "+919811112222" }), "+919811112222");
  assert.equal(chatName({ phone: "+919811112222" }), "+919811112222");
  assert.equal(isPhoneHidden("+919811112222"), false);
  assert.equal(chatNumber(undefined), "");
});

test("a lead without a number is recognised", () => {
  assert.equal(isLeadNumberHidden({ Contact: HIDDEN_NUMBER }), true);
  assert.equal(isLeadNumberHidden({ Contact: "+919811112222" }), false);
  assert.equal(isLeadNumberHidden({}), false);
});

test("live messages find the chat of a guest without a number, and only that one", () => {
  assert.equal(samePhone(HIDDEN, HIDDEN), true);
  assert.equal(samePhone(HIDDEN, "hidden:ponmlkjihgfedcbaponmlkjihgfedcba"), false);
  assert.equal(samePhone(HIDDEN, "+919811112222"), false);
  assert.equal(samePhone("+91 98111 12222", "9811112222"), true);
  assert.equal(samePhone("", ""), false);
});
