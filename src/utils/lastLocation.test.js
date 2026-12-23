// npm run test:session
import assert from "node:assert/strict";
import { beforeEach, describe, it } from "node:test";
import { getLastLocation, rememberLocation } from "./lastLocation.js";
import { resolveHid } from "./resolveLocation.js";
import { clearSession } from "./session.js";

const store = new Map();
globalThis.localStorage = {
  getItem: (k) => (store.has(k) ? store.get(k) : null),
  setItem: (k, v) => store.set(k, String(v)),
  removeItem: (k) => store.delete(k),
  clear: () => store.clear(),
};
globalThis.document = { cookie: "" };

describe("the location last open", () => {
  beforeEach(() => store.clear());

  it("comes back after signing out and in again", () => {
    rememberLocation("me", "100");
    localStorage.setItem("hid", "100");
    clearSession();
    assert.equal(localStorage.getItem("hid"), null);
    const hotels = { 100: {}, 200: {} };
    const open = (storedHid) => resolveHid({ hotels, authUser: { isAdmin: true }, storedHid });
    assert.equal(open(getLastLocation("me")), "100");
    // a removed location falls back to the default one
    rememberLocation("me", "999");
    assert.equal(open(getLastLocation("me")), "200");
  });

  it("is kept per account, the latest choice winning", () => {
    rememberLocation("me", "100");
    rememberLocation("client", "300");
    rememberLocation("me", "200");
    assert.equal(getLastLocation("me"), "200");
    assert.equal(getLastLocation("client"), "300");
    assert.equal(getLastLocation("nobody"), null);
  });

  it("damaged storage is ignored", () => {
    store.set("eazotel_last_locations", "{bad");
    assert.equal(getLastLocation("me"), null);
    rememberLocation("me", "100");
    assert.equal(getLastLocation("me"), "100");
  });
});
