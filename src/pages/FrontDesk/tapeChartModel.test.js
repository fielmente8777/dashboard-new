// npm run test:front-desk
import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  addBlockRequest,
  addDays,
  bookingStatus,
  buildChart,
  conflictFor,
  daysBetween,
  deleteBlockRequest,
  moveBlockRequest,
  moveBookingRequest,
  occupiedBy,
  todayStats,
} from "./tapeChartModel.js";

const TODAY = "2026-12-07";
const rooms = [
  { roomType: "1", roomName: "Deluxe", noOfRooms: "2", roomNumbers: ["101", "102"], inMaintanance: [] },
  {
    roomType: "3",
    roomName: "Suite",
    noOfRooms: "1",
    roomNumbers: ["301"],
    // stored as nexon stores it: both days included
    inMaintanance: [{ roomNumber: "301", Message: "AC repair", start: "2026-12-08", end: "2026-12-09" }],
  },
];
const stay = (over) => ({
  bookingId: "B1",
  checkIn: "2026-12-07",
  checkOut: "2026-12-10",
  roomNumbers: ["101"],
  guestInfo: { guestName: "Asha" },
  payment: { Status: "SUCCESS" },
  ...over,
});

describe("tape chart: days", () => {
  it("adds days across months and years without time zones", () => {
    assert.equal(addDays("2026-12-31", 1), "2027-01-01");
    assert.equal(addDays("2026-03-01", -1), "2026-02-28");
    assert.equal(daysBetween("2026-12-07", "2026-12-10"), 3);
  });
});

describe("tape chart: bars", () => {
  const chart = buildChart(rooms, [stay(), stay({ bookingId: "B2", roomNumbers: [], checkIn: "2026-12-08", checkOut: "2026-12-09" })], {
    from: "2026-12-06",
    days: 7,
    today: TODAY,
  });

  it("a stay covers its nights; the checkout day stays free", () => {
    const bar = chart.bars.find((b) => b.key === "b-B1-101");
    assert.deepEqual({ start: bar.start, span: bar.span, nights: bar.nights }, { start: 1, span: 3, nights: 3 });
  });

  it("a room block covers both its first and its last day (the old calendar drew it a day short)", () => {
    const block = chart.bars.find((b) => b.kind === "block");
    assert.deepEqual({ room: block.room, start: block.start, span: block.span }, { room: "301", start: 2, span: 2 });
  });

  it("a booking without a room goes to Unassigned", () => {
    assert.deepEqual(chart.unassigned.map((b) => b.bookingId), ["B2"]);
  });

  it("rooms free per type and day, and occupancy", () => {
    // Deluxe: 101 taken on the 7th, 8th, 9th
    assert.deepEqual(chart.free[0], [2, 1, 1, 1, 2, 2, 2]);
    // Suite: blocked on the 8th and 9th
    assert.deepEqual(chart.free[1], [1, 1, 0, 0, 1, 1, 1]);
    assert.equal(chart.occupancy[2], 67);
  });

  it("clips bars to the window and marks the cut", () => {
    const narrow = buildChart(rooms, [stay()], { from: "2026-12-08", days: 1, today: TODAY });
    const bar = narrow.bars.find((b) => b.kind === "booking");
    assert.deepEqual({ start: bar.start, span: bar.span, cutLeft: bar.cutLeft, cutRight: bar.cutRight }, { start: 0, span: 1, cutLeft: true, cutRight: true });
  });

  it("cancelled stays are hidden unless asked for, and never take a room", () => {
    const list = [stay({ payment: { Status: "CANCELLED" } })];
    assert.equal(buildChart(rooms, list, { from: "2026-12-06", days: 7, today: TODAY }).bars.filter((b) => b.kind === "booking").length, 0);
    const shown = buildChart(rooms, list, { from: "2026-12-06", days: 7, today: TODAY, showCancelled: true });
    assert.equal(shown.bars.filter((b) => b.kind === "booking").length, 1);
    assert.deepEqual(shown.free[0], [2, 2, 2, 2, 2, 2, 2]);
  });

  it("finds a clash, ignoring the bar being moved", () => {
    assert.equal(conflictFor(chart, "301", "2026-12-09", "2026-12-11", null, "2026-12-06")?.kind, "block");
    assert.equal(conflictFor(chart, "102", "2026-12-07", "2026-12-10", null, "2026-12-06"), null);
    assert.equal(conflictFor(chart, "101", "2026-12-07", "2026-12-10", "b-B1-101", "2026-12-06"), null);
  });
});

describe("tape chart: status", () => {
  it("arriving, in house, departing, not arrived, checked out, cancelled", () => {
    assert.equal(bookingStatus(stay(), TODAY), "arriving");
    assert.equal(bookingStatus(stay({ isCheckedIn: true }), TODAY), "inHouse");
    assert.equal(bookingStatus(stay({ isCheckedIn: true, checkOut: TODAY }), TODAY), "departing");
    assert.equal(bookingStatus(stay({ checkIn: "2026-12-05" }), TODAY), "noShow");
    assert.equal(bookingStatus(stay({ checked_out: true }), TODAY), "checkedOut");
    assert.equal(bookingStatus(stay({ checkIn: "2026-12-20", checkOut: "2026-12-22" }), TODAY), "confirmed");
    assert.equal(bookingStatus(stay({ payment: { Status: "CANCELLED" } }), TODAY), "cancelled");
  });

  it("today's numbers", () => {
    const stats = todayStats(rooms, [stay(), stay({ bookingId: "B3", roomNumbers: ["102"], isCheckedIn: true, checkIn: "2026-12-05", checkOut: TODAY })], TODAY);
    assert.deepEqual(stats, { arrivals: 1, departures: 1, inHouse: 1, outOfOrder: 0, available: 2, total: 3 });
  });
});

describe("tape chart: what nexon receives", () => {
  it("add a block: the start one day early (nexon adds one), the end as is", () => {
    assert.deepEqual(addBlockRequest("301", "2026-12-08", "2026-12-09", "AC repair"), {
      roomNumber: "301",
      Message: "AC repair",
      start: "2026-12-07",
      end: "2026-12-09",
    });
  });

  it("delete a block: exactly as stored, so nexon's $pull matches it", () => {
    assert.deepEqual(deleteBlockRequest({ roomNumber: "301", Message: "AC repair", start: "2026-12-08", end: "2026-12-09" }), {
      roomNumber: "301",
      Message: "AC repair",
      start: "2026-12-08",
      end: "2026-12-09",
    });
  });

  it("move a block: the old one matches what is stored, the new keeps its length", () => {
    const move = moveBlockRequest({ roomNumber: "301", Message: "AC repair", start: "2026-12-08", end: "2026-12-09" }, "101", "2026-12-12");
    assert.deepEqual(move, {
      Message: "AC repair",
      oldroomNumber: "301",
      oldstart: "2026-12-07",
      oldend: "2026-12-09",
      newroomNumber: "101",
      newstart: "2026-12-11",
      newend: "2026-12-13",
    });
    // nexon then stores start = newstart + 1 = 12th and end = 13th: two days, as before
    assert.equal(addDays(move.newstart, 1), "2026-12-12");
  });

  it("move a booking: same nights; the checkout is the day after the last night", () => {
    assert.deepEqual(moveBookingRequest(stay(), "101", "102", "2026-12-08"), {
      bookingId: "B1",
      oldroomNumber: "101",
      oldstart: "2026-12-06",
      oldend: "2026-12-10",
      newroomNumber: "102",
      newstart: "2026-12-07",
      newend: "2026-12-11",
    });
  });

  it("assign an unassigned booking: no old room", () => {
    assert.equal(moveBookingRequest(stay({ roomNumbers: [] }), null, "102", "2026-12-07").oldroomNumber, "");
  });
});

describe("tape chart: is a room free (all data, not only the visible days)", () => {
  const bookings = [stay()];
  it("a stay or a block in the way is named; the checkout day is free", () => {
    assert.match(occupiedBy(rooms, bookings, "101", "2026-12-09", "2026-12-11"), /Asha/);
    assert.equal(occupiedBy(rooms, bookings, "101", "2026-12-10", "2026-12-12"), null);
    assert.match(occupiedBy(rooms, bookings, "301", "2026-12-09", "2026-12-10"), /out of order/);
    assert.equal(occupiedBy(rooms, bookings, "301", "2026-12-10", "2026-12-12"), null);
  });
  it("ignores the stay or block being moved, and cancelled stays", () => {
    assert.equal(occupiedBy(rooms, bookings, "101", "2026-12-08", "2026-12-11", { bookingId: "B1" }), null);
    assert.equal(occupiedBy(rooms, [stay({ payment: { Status: "CANCELLED" } })], "101", "2026-12-08", "2026-12-09"), null);
    const block = { roomNumber: "301", Message: "AC repair", start: "2026-12-08", end: "2026-12-09" };
    assert.equal(occupiedBy(rooms, [], "301", "2026-12-09", "2026-12-11", { block }), null);
  });
});
