// npm run test:session
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  cookieLifetime,
  getSignedInToken,
  getToken,
  isSwitchedAccount,
  openClientSession,
  replaceSignedInToken,
  setAppSession,
} from "./session.js";

describe("Remember me", () => {
  it("ticked: signed in as long as the token lasts (15 days)", () => {
    assert.deepEqual(cookieLifetime(true), { days: 15 });
  });

  it("ticked, view-only login: until its token ends (12 hours)", () => {
    const in12h = new Date(Date.now() + 12 * 3600_000).toISOString();
    const { seconds } = cookieLifetime(true, in12h);
    assert.ok(seconds > 12 * 3600 - 5 && seconds <= 12 * 3600);
  });

  it("not ticked: until the browser closes", () => {
    assert.deepEqual(cookieLifetime(false), { session: true });
    assert.deepEqual(cookieLifetime(false, new Date(Date.now() + 3600_000).toISOString()), { session: true });
  });

  it("other sign-ins (staff opening a client account) keep 1 day", () => {
    assert.deepEqual(cookieLifetime(undefined), { days: 1 });
  });
});

describe("staff switched into a client account", () => {
  const store = new Map();
  globalThis.localStorage = {
    getItem: (k) => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => store.set(k, String(v)),
    removeItem: (k) => store.delete(k),
    clear: () => store.clear(),
  };
  globalThis.document = { cookie: "token=1" };

  it("keeps their own token, also when moving from client to client", () => {
    store.clear();
    localStorage.setItem("token", "staff");
    openClientSession("client-a", "a");
    openClientSession("client-b", "b");
    assert.equal(getSignedInToken(), "staff");
    assert.equal(getToken(), "client-b");
    assert.equal(localStorage.getItem("ndid"), "b");
  });

  it("a renewed sign-in never replaces the client's token", () => {
    replaceSignedInToken("staff-2");
    assert.equal(getSignedInToken(), "staff-2");
    assert.equal(getToken(), "client-b");
  });

  it("without a switch, the renewed token is the account's", () => {
    store.clear();
    localStorage.setItem("token", "old");
    replaceSignedInToken("new");
    assert.equal(getToken(), "new");
    assert.equal(isSwitchedAccount(), false);
  });

  it("a new sign-in ends the switch", () => {
    openClientSession("client-a", "a");
    setAppSession("someone", { remember: true });
    assert.equal(isSwitchedAccount(), false);
    assert.equal(getSignedInToken(), "someone");
  });
});
