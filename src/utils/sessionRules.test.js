// npm run test:session
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { endedLoginPath, isClientClosed, isSignInOver } from "./sessionRules.js";

describe("a sign-in that ran out", () => {
  it("only a clear no from gian-new signs the person out", () => {
    for (const status of [401, 403]) assert.equal(isSignInOver(status), true);
    for (const status of [409, 429, 500, 502, 503]) assert.equal(isSignInOver(status), false);
  });

  it("staff in a client account: refused for good, not a busy server", () => {
    for (const status of [401, 403, 404, 409]) assert.equal(isClientClosed(status), true);
    for (const status of [429, 500, 503]) assert.equal(isClientClosed(status), false);
  });

  it("the login page is told to explain", () => {
    assert.equal(endedLoginPath("/login"), "/login?ended=1");
  });
});
