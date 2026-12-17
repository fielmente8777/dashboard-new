import assert from "node:assert/strict";
import test from "node:test";
import { fromParts, stepHour, stepMinute, toParts, upcomingTime } from "./timeOfDay.js";

test("every minute of the day survives the 12-hour round trip", () => {
  for (let i = 0; i < 1440; i++) {
    const time = `${String(Math.floor(i / 60)).padStart(2, "0")}:${String(i % 60).padStart(2, "0")}`;
    assert.equal(fromParts(toParts(time)), time);
  }
  assert.deepEqual(toParts("00:00"), { hour: 12, minute: 0, period: "AM" });
  assert.deepEqual(toParts("12:00"), { hour: 12, minute: 0, period: "PM" });
});

test("hours wrap", () => {
  assert.equal(stepHour(12, 1), 1);
  assert.equal(stepHour(1, -1), 12);
  assert.equal(stepHour(11, 1), 12);
});

test("minutes snap to the step and wrap", () => {
  assert.equal(stepMinute(0, 1, 15), 15);
  assert.equal(stepMinute(7, 1, 15), 15);
  assert.equal(stepMinute(7, -1, 15), 0);
  assert.equal(stepMinute(45, 1, 15), 0);
  assert.equal(stepMinute(0, -1, 15), 45);
  assert.equal(stepMinute(50, -1, 15), 45);
});

test("starts from the coming mark", () => {
  assert.equal(upcomingTime(15, new Date(2026, 0, 1, 9, 2)), "09:15");
  assert.equal(upcomingTime(15, new Date(2026, 0, 1, 23, 50)), "00:00");
});
