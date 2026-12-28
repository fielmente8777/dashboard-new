// node --test src/utils/datePresets.test.js
import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { isPresetKey, lastDaysOf, presetRange } from "./datePresets.js";

describe("date presets", () => {
  it("the long presets work like the others", () => {
    assert.ok(isPresetKey("last365"));
    assert.equal(presetRange("last180").label, "Last 6 months");
    assert.equal(isPresetKey("nope"), false);
  });

  it("lastDaysOf keeps a short range and cuts a long one to its last days", () => {
    assert.deepEqual(lastDaysOf({ start: "2026-12-01", end: "2026-12-24" }, 92), {
      start: "2026-12-01",
      end: "2026-12-24",
      clipped: false,
    });
    assert.deepEqual(lastDaysOf({ start: "2026-01-01", end: "2026-12-24" }, 92), {
      start: "2026-09-24",
      end: "2026-12-24",
      clipped: true,
    });
  });
});
