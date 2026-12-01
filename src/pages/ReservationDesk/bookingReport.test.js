// npm run test:bookings  (node --test src/pages/ReservationDesk/bookingReport.test.js)
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { BookingReport } from "./bookingReport.js";

// shaped like the real Bookings documents: old booking-engine ones and new dashboard ones
const engineOld = {
  bookingId: "B1",
  bookingDate: "2026-10-05T10:00:00", // string, as older bookings have
  checkIn: "2026-10-20",
  checkOut: "2026-10-23",
  Adults: 2,
  Kids: 1,
  guestInfo: { guestName: "Asha", Phone: "+919800000001", EmailId: "asha@x.com", Country: { label: "India" } },
  Bookings: [{ RoomType: "Deluxe", Qty: 1 }],
  payment: { Status: "Paid", Mode: "UPI" }, // old spelling of paid
  price: { Principal: 10000, Tax: 1200, Total: 11200, amountPay: 11200 },
};
const engineCancelled = {
  bookingId: "B2",
  bookingDate: new Date("2026-10-06T09:00:00"),
  checkIn: "2026-10-25",
  checkOut: "2026-10-26",
  Adults: 1,
  Bookings: [{ RoomType: "Suite", Qty: 1 }],
  payment: { Status: "CANCELLED" },
  price: { Total: 9000 },
};
const leadBooking = {
  bookingId: "B3",
  bookingDate: { $date: "2026-11-02T08:30:00" }, // nexon's JSON shape
  checkIn: "2026-11-10",
  checkOut: "2026-11-12",
  Adults: 2,
  Bookings: [{ RoomType: "Deluxe", Qty: 2 }],
  payment: { Status: "ADVANCED", Mode: "Cash" },
  price: { Principal: 8000, Tax: 960, Total: 8960 },
  Promocode: { Discount: 2000 },
  createdVia: "lead",
  createdBy: { email: "aman@hotel.com", name: "Aman" },
  convertedBy: "riya@hotel.com",
  lead: { id: "x", source: "facebook", assignee: "Riya" },
};
const deskNoRoomNoAmount = {
  bookingId: "B4",
  bookingDate: "2026-11-15T12:00:00",
  checkIn: "2026-12-01",
  checkOut: "2026-12-02",
  Adults: 1,
  Bookings: [],
  payment: { Status: "pending" }, // lowercase, also seen in the data
  price: { Principal: 0, Tax: null, Total: null },
  createdVia: "reservation_desk",
  createdBy: { email: "owner@hotel.com", name: "" },
};
const noStatus = { bookingId: "B5", bookingDate: "2026-11-20", checkIn: "2026-11-21", checkOut: "2026-11-22", price: {} };

const all = [engineOld, engineCancelled, leadBooking, deskNoRoomNoAmount, noStatus];
const names = { "riya@hotel.com": "Riya Sharma", "owner@hotel.com": "Owner" };

describe("payment status", () => {
  it("groups every spelling found in the data", () => {
    const status = (s) => BookingReport.paymentGroup({ payment: { Status: s } });
    assert.equal(status("SUCCESS"), "paid");
    assert.equal(status("Paid"), "paid");
    assert.equal(status("ADVANCED"), "advance");
    assert.equal(status("PENDING"), "pending");
    assert.equal(status("Pending"), "pending");
    assert.equal(status("pending"), "pending");
    assert.equal(status(null), "pending");
    assert.equal(status("PAY_AT_HOTEL"), "payAtHotel");
    assert.equal(status("Confirmed"), "payAtHotel");
    assert.equal(status("CANCELLED"), "cancelled");
    assert.equal(BookingReport.paymentGroup({}), "pending");
  });
});

describe("summary", () => {
  const s = BookingReport.summary(all);

  it("counts cancelled bookings but leaves them out of value and nights", () => {
    assert.equal(s.bookings, 5);
    assert.equal(s.cancelled, 1);
    assert.equal(s.active, 4);
    assert.equal(s.cancellationRate, 20);
    assert.equal(s.value, 11200 + 8960);
    assert.equal(s.nights, 3 + 2 + 1 + 1);
  });

  it("splits the value by payment", () => {
    assert.equal(s.paidValue, 11200);
    assert.equal(s.advanceValue, 8960);
    assert.equal(s.unpaidValue, 0);
    assert.equal(s.withoutAmount, 2);
  });

  it("room nights count every room of a booking", () => {
    // 3 nights x 1 room + 2 nights x 2 rooms + 1 x 1 (no room = 1) + 1 x 1
    assert.equal(s.roomNights, 3 + 4 + 1 + 1);
    assert.equal(s.averageRate, Math.round(((11200 + 8960) / 9) * 100) / 100);
  });

  it("an empty list is all zeros, not NaN", () => {
    const e = BookingReport.summary([]);
    assert.equal(e.bookings, 0);
    assert.equal(e.averageValue, 0);
    assert.equal(e.averageRate, 0);
    assert.equal(e.averageLeadDays, null);
  });
});

describe("who made it", () => {
  it("names the converter and the lead's assignee", () => {
    assert.equal(BookingReport.convertedBy(leadBooking, names), "Riya Sharma");
    assert.equal(BookingReport.assignedTo(leadBooking), "Riya");
    assert.equal(BookingReport.bookedBy(leadBooking, names), "Aman");
    assert.equal(BookingReport.madeVia(leadBooking), "Lead conversion");
  });

  it("falls back to the email, then nothing, for older bookings", () => {
    assert.equal(BookingReport.bookedBy(deskNoRoomNoAmount, names), "Owner");
    assert.equal(BookingReport.bookedBy({ createdBy: { email: "x@y.com" } }, {}), "x@y.com");
    assert.equal(BookingReport.convertedBy(engineOld, names), "");
    assert.equal(BookingReport.madeVia(engineOld), "Booking engine / other");
  });
});

describe("filters", () => {
  it("by booking date, whatever type the date is stored as", () => {
    const oct = BookingReport.filter(all, { from: "2026-10-01", to: "2026-10-31" });
    assert.deepEqual(oct.map((b) => b.bookingId), ["B1", "B2"]);
    const nov = BookingReport.filter(all, { from: "2026-11-01", to: "2026-11-30" });
    assert.deepEqual(nov.map((b) => b.bookingId), ["B3", "B4", "B5"]);
  });

  it("by check-in date, including the last day", () => {
    const r = BookingReport.filter(all, { from: "2026-12-01", to: "2026-12-01", dateBy: "checkIn" });
    assert.deepEqual(r.map((b) => b.bookingId), ["B4"]);
  });

  it("by payment and by where it was made", () => {
    assert.deepEqual(BookingReport.filter(all, { payment: ["paid", "advance"] }).map((b) => b.bookingId), ["B1", "B3"]);
    assert.deepEqual(BookingReport.filter(all, { via: ["lead"] }).map((b) => b.bookingId), ["B3"]);
    assert.deepEqual(BookingReport.filter(all, { via: ["other"] }).map((b) => b.bookingId), ["B1", "B2", "B5"]);
  });
});

describe("breakdowns and rows", () => {
  const report = BookingReport.build(all, { names, sourceLabels: { facebook: "Facebook" } });

  it("by team member and by assignee only use dashboard bookings", () => {
    assert.deepEqual(report.byConvertedBy.map((r) => r.name).sort(), ["Owner", "Riya Sharma"]);
    assert.deepEqual(report.byAssignedTo.map((r) => r.name), ["Riya"]);
    assert.deepEqual(report.byLeadSource.map((r) => r.name), ["Facebook"]);
  });

  it("by month is in date order", () => {
    assert.deepEqual(report.byMonth.map((r) => r.name), ["2026-10", "2026-11"]);
    assert.equal(report.byMonth[0].cancelled, 1);
  });

  it("a booking without a room shows as 'No room'", () => {
    assert.ok(report.byRoomType.some((r) => r.name === "No room"));
  });

  it("one detailed row per booking, numbers as numbers", () => {
    const rows = BookingReport.rows(all, { names, sourceLabels: { facebook: "Facebook" } });
    assert.equal(rows.length, 5);
    const r = rows[2];
    assert.equal(r["Booking ID"], "B3");
    assert.equal(r["Converted by"], "Riya Sharma");
    assert.equal(r["Lead assigned to"], "Riya");
    assert.equal(r["Lead source"], "Facebook");
    assert.equal(r.Total, 8960);
    assert.equal(r.Discount, 2000);
    assert.equal(r.Rooms, 2);
    assert.equal(rows[3].Total, 0);
    assert.equal(rows[0]["Booked on"], "2026-10-05 10:00");
  });
});
