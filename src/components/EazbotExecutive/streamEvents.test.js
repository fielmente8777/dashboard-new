import assert from "node:assert/strict";
import { test } from "node:test";
import { splitEvents } from "./streamEvents.js";

test("an event cut in two pieces is read once it is complete", () => {
  const first = splitEvents(': ping\n\nevent: ring\ndata: {"hid":"1","requ');
  assert.deepEqual(first.events, []);
  const second = splitEvents(`${first.rest}estId":"r"}\n\nevent: closed\ndata: {"requestId":"r"}\n\n`);
  assert.deepEqual(second.events, [
    { name: "ring", data: { hid: "1", requestId: "r" } },
    { name: "closed", data: { requestId: "r" } },
  ]);
  assert.equal(second.rest, "");
});
