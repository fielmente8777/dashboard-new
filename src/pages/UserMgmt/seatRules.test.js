// npm run test:team-members
import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { roomFor, seatLine } from "./seatRules.js";

const seats = (full, frontDesk, enforced = true) => ({
  enforced,
  planName: "Pro",
  full: { allowed: full[0], used: full[1] },
  frontDesk: { allowed: frontDesk[0], used: frontDesk[1] },
  extraUserPrice: 499,
  frontDeskUserPrice: 149,
});

describe("seatRules", () => {
  it("says how many places are used", () => {
    assert.equal(seatLine(seats([3, 2], [2, 0]), "full"), "2 of 3 used");
    assert.equal(seatLine(seats([-1, 9], [2, 0]), "full"), "Unlimited");
    assert.equal(seatLine(seats([3, 2], [2, 0], false), "full"), "");
  });

  it("a full user needs a free full-user place", () => {
    assert.equal(roomFor(seats([3, 2], [0, 0]), "full").ok, true);
    assert.equal(roomFor(seats([3, 3], [5, 0]), "full").ok, false);
  });

  it("a front-desk user may take a free full-user place", () => {
    assert.equal(roomFor(seats([3, 2], [0, 0]), "front_desk").ok, true);
    const full = roomFor(seats([3, 3], [0, 0]), "front_desk");
    assert.equal(full.ok, false);
    assert.match(full.message, /no front-desk users/);
  });

  it("editing someone frees their own place; staying the same kind is always fine", () => {
    assert.equal(roomFor(seats([3, 3], [1, 1]), "full", "full").ok, true);
    // a full user made front desk while front desk is full: their full place is freed and taken
    assert.equal(roomFor(seats([3, 3], [1, 1]), "front_desk", "full").ok, true);
    assert.equal(roomFor(seats([3, 3], [1, 1]), "full", "front_desk").ok, false);
  });

  it("nothing is limited when the plan doesn't count users", () => {
    assert.equal(roomFor(seats([3, 9], [0, 9], false), "full").ok, true);
  });
});
