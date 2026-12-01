import { nightsBetween, parseDay } from "./constants.js";

// Bookings -> numbers and rows for the Reservation desk export (and its preview).
// Plain functions, no React, so they can be tested with `node --test`.
//
// Old bookings are not uniform: payment.Status is "PENDING", "Pending", "pending",
// "Paid", "SUCCESS", "ADVANCED", "CANCELLED" or missing; bookingDate is a Date or a
// string; price.Total is a number or null. Everything is read through these helpers.

const PAYMENT_GROUPS = {
  paid: { label: "Fully paid", values: ["SUCCESS", "PAID", "COMPLETED"] },
  advance: { label: "Advance paid", values: ["ADVANCED", "ADVANCE", "PARTIAL"] },
  payAtHotel: { label: "Pay at hotel", values: ["PAY_AT_HOTEL", "CONFIRMED"] },
  pending: { label: "Not paid yet", values: ["PENDING", ""] },
  refund: { label: "Refunded", values: ["REFUND", "REFUNDED"] },
  cancelled: { label: "Cancelled", values: ["CANCELLED", "CANCELED"] },
};

const MADE_VIA = {
  lead: "Lead conversion",
  reservation_desk: "Reservation desk",
};
const OTHER_VIA = "Booking engine / other";

const text = (value) => (value === undefined || value === null ? "" : String(value).trim());
const money = (value) => {
  const n = Number(value);
  return Number.isFinite(n) ? n : 0;
};
const round = (n) => Math.round(n * 100) / 100;
const pad = (n) => String(n).padStart(2, "0");

export class BookingReport {
  static PAYMENT_GROUPS = PAYMENT_GROUPS;

  // "SUCCESS" | "Paid" -> "paid"; anything unknown keeps its own key
  static paymentGroup(booking) {
    const raw = text(booking?.payment?.Status).toUpperCase().replace(/\s+/g, "_");
    const found = Object.entries(PAYMENT_GROUPS).find(([, group]) => group.values.includes(raw));
    return found ? found[0] : raw.toLowerCase();
  }

  static paymentLabel(booking) {
    const group = BookingReport.paymentGroup(booking);
    return PAYMENT_GROUPS[group]?.label || text(booking?.payment?.Status) || "Not paid yet";
  }

  static isCancelled(booking) {
    return BookingReport.paymentGroup(booking) === "cancelled";
  }

  static madeVia(booking) {
    return MADE_VIA[booking?.createdVia] || OTHER_VIA;
  }

  static bookedOn(booking) {
    const value = booking?.bookingDate?.$date ?? booking?.bookingDate;
    if (!value) return null;
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? null : date;
  }

  static nights(booking) {
    return nightsBetween(booking?.checkIn, booking?.checkOut) ?? 0;
  }

  static rooms(booking) {
    return (booking?.Bookings || []).reduce((sum, room) => sum + (Number(room?.Qty) || 0), 0);
  }

  static roomTypes(booking) {
    return (booking?.Bookings || []).map((room) => text(room?.RoomType)).filter(Boolean);
  }

  static total(booking) {
    return money(booking?.price?.Total);
  }

  // an email -> the team member's name when we know it
  static personName(email, names = {}) {
    const key = text(email).toLowerCase();
    return names[key] || text(email);
  }

  static convertedBy(booking, names) {
    return BookingReport.personName(booking?.convertedBy, names);
  }

  static bookedBy(booking, names) {
    const by = booking?.createdBy || {};
    return text(by.name) || BookingReport.personName(by.email, names);
  }

  static assignedTo(booking) {
    return text(booking?.lead?.assignee);
  }

  static leadSource(booking, sourceLabels = {}) {
    const source = text(booking?.lead?.source);
    return sourceLabels[source] || source;
  }

  // filters: { from, to ("YYYY-MM-DD"), dateBy: "booked" | "checkIn",
  //            payment: [group keys], via: [createdVia keys or "other"] }
  static filter(bookings, { from = "", to = "", dateBy = "booked", payment = [], via = [] } = {}) {
    const start = from ? parseDay(from) : null;
    const end = to ? parseDay(to) : null;
    if (end) end.setHours(23, 59, 59, 999);

    return (bookings || []).filter((booking) => {
      if (start || end) {
        const day = dateBy === "checkIn" ? parseDay(booking?.checkIn) : BookingReport.bookedOn(booking);
        if (!day) return false;
        if (start && day < start) return false;
        if (end && day > end) return false;
      }
      if (payment.length && !payment.includes(BookingReport.paymentGroup(booking))) return false;
      if (via.length) {
        const key = MADE_VIA[booking?.createdVia] ? booking.createdVia : "other";
        if (!via.includes(key)) return false;
      }
      return true;
    });
  }

  // the headline numbers; cancelled bookings are counted but left out of value and nights
  static summary(bookings) {
    const all = bookings || [];
    const active = all.filter((b) => !BookingReport.isCancelled(b));
    const sumOf = (list, get) => list.reduce((sum, b) => sum + get(b), 0);
    const byGroup = (group) => active.filter((b) => BookingReport.paymentGroup(b) === group);

    const value = sumOf(active, BookingReport.total);
    const nights = sumOf(active, BookingReport.nights);
    const roomNights = sumOf(active, (b) => BookingReport.nights(b) * Math.max(1, BookingReport.rooms(b)));
    const leadTimes = active
      .map((b) => {
        const booked = BookingReport.bookedOn(b);
        const arrive = parseDay(b.checkIn);
        return booked && arrive ? Math.round((arrive - new Date(booked.toDateString())) / 86_400_000) : null;
      })
      .filter((days) => days !== null && days >= 0);

    return {
      bookings: all.length,
      active: active.length,
      cancelled: all.length - active.length,
      cancellationRate: all.length ? round(((all.length - active.length) / all.length) * 100) : 0,
      value: round(value),
      paidValue: round(sumOf(byGroup("paid"), BookingReport.total)),
      advanceValue: round(sumOf(byGroup("advance"), BookingReport.total)),
      unpaidValue: round(sumOf([...byGroup("pending"), ...byGroup("payAtHotel")], BookingReport.total)),
      withoutAmount: active.filter((b) => !BookingReport.total(b)).length,
      averageValue: active.length ? round(value / active.length) : 0,
      nights,
      roomNights,
      averageNights: active.length ? round(nights / active.length) : 0,
      averageRate: roomNights ? round(value / roomNights) : 0,
      averageLeadDays: leadTimes.length ? round(leadTimes.reduce((a, b) => a + b, 0) / leadTimes.length) : null,
      guests: sumOf(active, (b) => (Number(b.Adults) || 0) + (Number(b.Kids) || 0)),
      fromLeads: active.filter((b) => b.createdVia === "lead").length,
    };
  }

  // one row per group: bookings, cancelled, nights, value, paid value
  static groupBy(bookings, keyOf) {
    const groups = new Map();
    for (const booking of bookings || []) {
      const keys = [].concat(keyOf(booking)).map((k) => text(k) || "Not set");
      for (const key of keys) {
        const row = groups.get(key) || { name: key, bookings: 0, cancelled: 0, nights: 0, value: 0, paid: 0 };
        row.bookings += 1;
        if (BookingReport.isCancelled(booking)) row.cancelled += 1;
        else {
          row.nights += BookingReport.nights(booking);
          row.value = round(row.value + BookingReport.total(booking));
          if (BookingReport.paymentGroup(booking) === "paid") row.paid = round(row.paid + BookingReport.total(booking));
        }
        groups.set(key, row);
      }
    }
    return [...groups.values()].sort((a, b) => b.value - a.value || b.bookings - a.bookings);
  }

  static monthKey(booking, dateBy = "booked") {
    const day = dateBy === "checkIn" ? parseDay(booking?.checkIn) : BookingReport.bookedOn(booking);
    return day ? `${day.getFullYear()}-${pad(day.getMonth() + 1)}` : "No date";
  }

  // everything the export and its preview show
  static build(bookings, { names = {}, sourceLabels = {}, dateBy = "booked" } = {}) {
    const people = (b) => BookingReport.convertedBy(b, names) || BookingReport.bookedBy(b, names);
    return {
      summary: BookingReport.summary(bookings),
      byMonth: BookingReport.groupBy(bookings, (b) => BookingReport.monthKey(b, dateBy)).sort((a, b) =>
        a.name.localeCompare(b.name),
      ),
      byVia: BookingReport.groupBy(bookings, (b) => BookingReport.madeVia(b)),
      byLeadSource: BookingReport.groupBy(
        bookings.filter((b) => b.createdVia === "lead"),
        (b) => BookingReport.leadSource(b, sourceLabels),
      ),
      byConvertedBy: BookingReport.groupBy(
        bookings.filter((b) => b.createdVia),
        (b) => people(b),
      ),
      byAssignedTo: BookingReport.groupBy(
        bookings.filter((b) => b.createdVia === "lead"),
        (b) => BookingReport.assignedTo(b) || "Not assigned",
      ),
      byRoomType: BookingReport.groupBy(bookings, (b) => {
        const types = BookingReport.roomTypes(b);
        return types.length ? types : "No room";
      }),
      byPayment: BookingReport.groupBy(bookings, (b) => BookingReport.paymentLabel(b)),
    };
  }

  // the detailed sheet: one row per booking
  static rows(bookings, { names = {}, sourceLabels = {}, stayStatus = () => "" } = {}) {
    const day = (value) => {
      const date = parseDay(value);
      return date ? `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}` : text(value);
    };
    return (bookings || []).map((b) => {
      const guest = b.guestInfo || {};
      const booked = BookingReport.bookedOn(b);
      return {
        "Booking ID": text(b.bookingId),
        "Booked on": booked
          ? `${booked.getFullYear()}-${pad(booked.getMonth() + 1)}-${pad(booked.getDate())} ${pad(booked.getHours())}:${pad(booked.getMinutes())}`
          : "",
        "Guest name": text(guest.guestName),
        Phone: text(guest.Phone),
        Email: text(guest.EmailId),
        City: text(guest.City),
        Country: text(guest.Country?.label),
        Address: text(guest.address),
        "Check-in": day(b.checkIn),
        "Check-out": day(b.checkOut),
        Nights: BookingReport.nights(b),
        Adults: Number(b.Adults) || 0,
        Kids: Number(b.Kids) || 0,
        "Room type": BookingReport.roomTypes(b).join(", "),
        Rooms: BookingReport.rooms(b),
        "Room numbers": (b.roomNumbers || []).join(", "),
        "Stay status": stayStatus(b),
        "Payment status": BookingReport.paymentLabel(b),
        "Payment mode": text(b.payment?.Mode),
        "Payment provider": text(b.payment?.PaymentProvider),
        "Room charges": money(b.price?.Principal),
        Tax: money(b.price?.Tax),
        Discount: money(b.Promocode?.Discount),
        Total: BookingReport.total(b),
        "Amount payable": money(b.price?.amountPay),
        "Made via": BookingReport.madeVia(b),
        "Lead source": BookingReport.leadSource(b, sourceLabels),
        "Lead assigned to": BookingReport.assignedTo(b),
        "Converted by": BookingReport.convertedBy(b, names),
        "Booked by": BookingReport.bookedBy(b, names),
        "Special requests": text(b.packages?.specialRequest),
      };
    });
  }
}
