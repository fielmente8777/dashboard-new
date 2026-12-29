import assert from "node:assert/strict";
import { test } from "node:test";
import { aiRepliesSwitch } from "./aiRepliesSwitch.js";

const instagram = { name: "Instagram", value: "instagram" };
const snap = (state, connected = true) => ({ connected, status: { state } });

test("is off and locked until the agent was set up and published", () => {
  for (const state of [undefined, "uncreated", "draft"]) {
    const { on, locked } = aiRepliesSwitch(state && snap(state), instagram);
    assert.deepEqual([on, locked], [false, true]);
  }
});

test("a live agent can always be turned off, even when disconnected", () => {
  assert.deepEqual([snap("live"), snap("live", false)].map((s) => [aiRepliesSwitch(s, instagram).on, aiRepliesSwitch(s, instagram).locked]), [[true, false], [true, false]]);
});

test("a paused agent can be turned on only when connected", () => {
  assert.equal(aiRepliesSwitch(snap("paused"), instagram).locked, false);
  assert.equal(aiRepliesSwitch(snap("paused", false), instagram).locked, true);
});

test("WhatsApp says the older auto-replies are separate", () => {
  assert.match(aiRepliesSwitch(snap("paused"), { name: "WhatsApp", value: "whatsapp" }).hint, /own switch/);
});
