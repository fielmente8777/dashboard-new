// npm run test:session
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { cookieLifetime } from "./session.js";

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
