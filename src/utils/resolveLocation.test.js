// npm run test:session
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { resolveHid, swapLocation } from "./resolveLocation.js";

const base = "/dashboard/client";

describe("a page address of another location", () => {
  it("opens the same page and query for the selected location", () => {
    const url = new URL("https://dashboard.eazotel.com/dashboard/client/111/ai-credits?tab=wallet");
    assert.equal(swapLocation(url, "111", "222", base), "/dashboard/client/222/ai-credits?tab=wallet");
    assert.equal(swapLocation(new URL("https://d.com/dashboard/client/111"), "111", "222", base), "/dashboard/client/222");
  });

  it("an account's own location in the address is the one opened", () => {
    const hotels = { 111: {}, 222: {} };
    assert.equal(resolveHid({ hotels, authUser: { isAdmin: true }, storedHid: "222" }), "222");
    // another hotel's id is not this account's: the default one opens
    assert.equal(resolveHid({ hotels, authUser: { isAdmin: true }, storedHid: "999" }), "222");
  });
});
