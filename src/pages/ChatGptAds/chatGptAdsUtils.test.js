import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { chatGptAdsChecks, isAnySyncing, isSyncing, reportTarget } from "./chatGptAdsUtils.js";

const NOW = Date.parse("2026-12-30T10:00:00Z");
const ago = (minutes) => new Date(NOW - minutes * 60_000).toISOString();
const account = (over = {}) => ({
  accountId: "adacct_1",
  name: "Lake hotel",
  keyHint: "1234",
  status: "active",
  problem: null,
  lastSyncedAt: ago(60),
  lastSync: { status: "done", at: ago(60), error: null, warnings: [] },
  ...over,
});
const states = (over) => chatGptAdsChecks({ accounts: [account(over)] }, NOW).map((c) => `${c.id.split(" ")[0]}:${c.status}`);

describe("ChatGPT Ads: following a sync", () => {
  it("waits for a queued or running sync, but not for ever", () => {
    assert.equal(isSyncing(account({ lastSync: { status: "queued", at: ago(1) } }), NOW), true);
    assert.equal(isSyncing(account({ lastSync: { status: "running", at: ago(1) } }), NOW), true);
    assert.equal(isSyncing(account({ lastSync: { status: "queued", at: ago(16) } }), NOW), false);
    assert.equal(isSyncing(account(), NOW), false);
    assert.equal(isSyncing(account({ lastSync: null }), NOW), false);
    assert.equal(isAnySyncing(undefined, NOW), false);
  });
});

describe("ChatGPT Ads: connection health", () => {
  it("is good when the key works and the numbers are fresh", () => {
    assert.deepEqual(states(), ["key:ok", "sync:ok"]);
    assert.deepEqual(chatGptAdsChecks(undefined, NOW), []);
  });
  it("shows a refused key once, as the thing to fix", () => {
    const failed = { status: "failed", at: ago(5), error: "refused" };
    assert.deepEqual(states({ status: "broken", problem: "refused", lastSync: failed }), ["key:error"]);
  });
  it("warns about failed, missing and old syncs", () => {
    assert.deepEqual(states({ lastSync: { status: "failed", at: ago(5), error: "down" } }), ["key:ok", "sync:warn"]);
    assert.deepEqual(states({ lastSync: null, lastSyncedAt: null }), ["key:ok", "sync:warn"]);
    assert.deepEqual(states({ lastSyncedAt: ago(4 * 24 * 60) }), ["key:ok", "sync:warn"]);
  });
});

describe("ChatGPT Ads: what is shown", () => {
  it("is the deepest thing opened", () => {
    assert.deepEqual(reportTarget({}), { level: "account" });
    assert.deepEqual(reportTarget({ campaign: { id: "cmpn_1" } }), { level: "campaign", entityId: "cmpn_1" });
    assert.deepEqual(reportTarget({ campaign: { id: "cmpn_1" }, adGroup: { id: "adgrp_1" } }), { level: "adgroup", entityId: "adgrp_1" });
  });
});
