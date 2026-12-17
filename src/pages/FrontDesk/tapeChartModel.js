// The Front Desk tape chart's logic: calendar days, bars, availability, conflicts, and the exact
// values nexon's /frontdesk endpoints expect. Pure (no imports): `npm run test:front-desk`.
//
// Dates are calendar days "YYYY-MM-DD" everywhere; nothing goes through time zones.
// - A booking occupies the nights checkIn … checkOut − 1 (the checkout day is free).
// - A room block (maintenance, nexon `inMaintanance`) covers start … end, both days included.
// nexon adds one day to every start it receives (it fixed a time-zone shift of the old calendar),
// so starts are sent one day early: see the *Request builders.

const DAY_MS = 86_400_000;

const toUtc = (day) => {
  const [y, m, d] = String(day).split("-").map(Number);
  return Date.UTC(y, m - 1, d);
};
const fromUtc = (ms) => new Date(ms).toISOString().slice(0, 10);

export const isDay = (value) => /^\d{4}-\d{2}-\d{2}$/.test(String(value ?? ""));
export const addDays = (day, n) => fromUtc(toUtc(day) + n * DAY_MS);
export const daysBetween = (from, to) => Math.round((toUtc(to) - toUtc(from)) / DAY_MS);
export const dayRange = (from, count) => Array.from({ length: count }, (_, i) => addDays(from, i));
/** 0 = Sunday … 6 = Saturday */
export const weekday = (day) => new Date(toUtc(day)).getUTCDay();
export const isWeekend = (day) => [0, 6].includes(weekday(day));

/** today in the browser's own time zone, as a day */
export const todayDay = (now = new Date()) =>
  `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;

// ── booking status (the same words as Reservation Desk) ─────────────────────

const payment = (booking) => String(booking?.payment?.Status || "").toUpperCase();
export const isCancelled = (booking) => ["CANCELLED", "CANCELED"].includes(payment(booking));
const checkedIn = (b) => Boolean(b?.isCheckedIn ?? b?.checked_in);
const checkedOut = (b) => Boolean(b?.isCheckedOut ?? b?.checked_out);

/** What each bar colour means (also the legend). */
export const STATUS = {
  arriving: { label: "Arriving today", color: "#d97706" },
  confirmed: { label: "Confirmed", color: "#2563eb" },
  inHouse: { label: "In house", color: "#059669" },
  departing: { label: "Departing today", color: "#7c3aed" },
  checkedOut: { label: "Checked out", color: "#64748b" },
  noShow: { label: "Not arrived", color: "#dc2626" },
  cancelled: { label: "Cancelled", color: "#9ca3af" },
  blocked: { label: "Out of order", color: "#78350f" },
};

export const bookingStatus = (booking, today) => {
  if (isCancelled(booking)) return "cancelled";
  if (checkedOut(booking)) return "checkedOut";
  if (checkedIn(booking)) return booking.checkOut === today ? "departing" : "inHouse";
  if (booking.checkIn === today) return "arriving";
  if (isDay(booking.checkIn) && booking.checkIn < today) return "noShow";
  return "confirmed";
};

const PAID = ["SUCCESS", "PAID", "COMPLETED"];
const PART = ["ADVANCED", "ADVANCE", "PARTIAL"];
/** "paid" | "part" | "due" | "refund" | "cancelled" */
export const paymentState = (booking) => {
  const status = payment(booking);
  if (PAID.includes(status)) return "paid";
  if (PART.includes(status)) return "part";
  if (status.startsWith("REFUND")) return "refund";
  if (isCancelled(booking)) return "cancelled";
  return "due";
};

// ── the chart ───────────────────────────────────────────────────────────────

/**
 * Rows, bars and stats for `days` days from `from`.
 * rooms: nexon rooms ({ roomType, roomName, roomTypeName, roomNumbers[], noOfRooms, inMaintanance[] })
 * bookings: nexon bookings ({ bookingId, checkIn, checkOut, roomNumbers[], guestInfo, Bookings[], … })
 */
export const buildChart = (rooms, bookings, { from, days, today, showCancelled = false }) => {
  const dates = dayRange(from, days);
  const to = addDays(from, days); // exclusive
  const typeOfRoom = new Map();
  const groups = rooms.map((room, index) => {
    const numbers = (room.roomNumbers || []).map(String);
    numbers.forEach((n) => typeOfRoom.set(n, index));
    return {
      id: String(room.roomType ?? index),
      index,
      name: room.roomName || room.roomTypeName || `Room type ${room.roomType}`,
      roomType: String(room.roomType ?? ""),
      numbers,
      units: Number(room.noOfRooms) || numbers.length,
    };
  });

  // a bar per room it sits on, clipped to the window
  const place = (first, lastExclusive) => {
    if (!isDay(first) || !isDay(lastExclusive) || lastExclusive <= from || first >= to) return null;
    const start = Math.max(0, daysBetween(from, first));
    const end = Math.min(days, daysBetween(from, lastExclusive));
    return end > start ? { start, span: end - start, cutLeft: first < from, cutRight: lastExclusive > to } : null;
  };

  const bars = [];
  const unassigned = [];
  for (const booking of bookings) {
    if (!showCancelled && isCancelled(booking)) continue;
    if (!isDay(booking.checkIn) || !isDay(booking.checkOut)) continue;
    const numbers = (booking.roomNumbers || []).map(String).filter((n) => typeOfRoom.has(n));
    const overlaps = booking.checkOut > from && booking.checkIn < to;
    if (numbers.length === 0) {
      if (overlaps && !isCancelled(booking)) unassigned.push(booking);
      continue;
    }
    for (const room of numbers) {
      const placed = place(booking.checkIn, booking.checkOut);
      if (!placed) continue;
      bars.push({
        key: `b-${booking.bookingId}-${room}`,
        kind: "booking",
        room,
        first: booking.checkIn,
        booking,
        status: bookingStatus(booking, today),
        payment: paymentState(booking),
        nights: daysBetween(booking.checkIn, booking.checkOut),
        ...placed,
      });
    }
  }
  for (const room of rooms) {
    for (const block of room.inMaintanance || []) {
      const number = String(block.roomNumber);
      if (!typeOfRoom.has(number) || !isDay(block.start) || !isDay(block.end)) continue;
      const placed = place(block.start, addDays(block.end, 1));
      if (!placed) continue;
      bars.push({
        key: `m-${number}-${block.start}-${block.end}-${block.Message}`,
        kind: "block",
        room: number,
        first: block.start,
        block: { roomNumber: number, Message: String(block.Message ?? ""), start: block.start, end: block.end },
        status: "blocked",
        nights: daysBetween(block.start, block.end) + 1,
        ...placed,
      });
    }
  }

  // nights each room is taken (cancelled stays never take a room)
  const taken = new Map(); // room -> Set(day index)
  for (const bar of bars) {
    if (bar.kind === "booking" && isCancelled(bar.booking)) continue;
    const set = taken.get(bar.room) ?? new Set();
    for (let i = bar.start; i < bar.start + bar.span; i++) set.add(i);
    taken.set(bar.room, set);
  }

  // per room type and day: rooms still free
  const free = groups.map((g) => dates.map((_, i) => g.numbers.filter((n) => !taken.get(n)?.has(i)).length));
  const totalRooms = groups.reduce((n, g) => n + g.numbers.length, 0);
  const occupancy = dates.map((_, i) => {
    const used = groups.reduce((n, g, gi) => n + (g.numbers.length - free[gi][i]), 0);
    return totalRooms ? Math.round((used / totalRooms) * 100) : 0;
  });

  return { dates, groups, bars, unassigned, free, occupancy, totalRooms };
};

/** Today's front-desk numbers (cancelled bookings never count). */
export const todayStats = (rooms, bookings, today) => {
  const live = bookings.filter((b) => !isCancelled(b) && isDay(b.checkIn) && isDay(b.checkOut));
  const roomCount = (b) => Math.max(1, (b.roomNumbers || []).length);
  const sum = (list) => list.reduce((n, b) => n + roomCount(b), 0);
  const arrivals = live.filter((b) => b.checkIn === today && !checkedIn(b));
  const departures = live.filter((b) => b.checkOut === today && !checkedOut(b));
  const inHouse = live.filter((b) => checkedIn(b) && !checkedOut(b));
  const tonight = live.filter((b) => b.checkIn <= today && b.checkOut > today);
  const blocked = rooms.flatMap((r) => (r.inMaintanance || []).filter((m) => isDay(m.start) && m.start <= today && m.end >= today));
  const total = rooms.reduce((n, r) => n + (r.roomNumbers || []).length, 0);
  return {
    arrivals: sum(arrivals),
    departures: sum(departures),
    inHouse: sum(inHouse),
    outOfOrder: blocked.length,
    available: Math.max(0, total - sum(tonight) - blocked.length),
    total,
  };
};

/**
 * Whether `room` is free for the days first … lastExclusive − 1, ignoring the bar being moved.
 * Returns the bar in the way, or null.
 */
export const conflictFor = (chart, room, first, lastExclusive, ignoreKey, from) => {
  const start = daysBetween(from, first);
  const end = daysBetween(from, lastExclusive);
  return (
    chart.bars.find(
      (bar) =>
        bar.room === room &&
        bar.key !== ignoreKey &&
        !(bar.kind === "booking" && isCancelled(bar.booking)) &&
        bar.start < end &&
        bar.start + bar.span > start,
    ) ?? null
  );
};

// ── what nexon's /frontdesk endpoints expect ────────────────────────────────

/** add-maintenance: block `room` from `first` to `last` (both included) */
export const addBlockRequest = (room, first, last, reason) => ({
  roomNumber: String(room),
  Message: reason,
  start: addDays(first, -1),
  end: last,
});

/** delete-maintenance: the block exactly as stored */
export const deleteBlockRequest = (block) => ({
  roomNumber: block.roomNumber,
  Message: block.Message,
  start: block.start,
  end: block.end,
});

/** update-maintenance: move a block to `room`, starting `first` (same length) */
export const moveBlockRequest = (block, room, first) => {
  const length = daysBetween(block.start, block.end);
  return {
    Message: block.Message,
    oldroomNumber: block.roomNumber,
    oldstart: addDays(block.start, -1),
    oldend: block.end,
    newroomNumber: String(room),
    newstart: addDays(first, -1),
    newend: addDays(first, length),
  };
};

/** update-booking: move one room of a booking to `room`, arriving `checkIn` (same nights) */
export const moveBookingRequest = (booking, fromRoom, room, checkIn) => {
  const nights = daysBetween(booking.checkIn, booking.checkOut);
  return {
    bookingId: String(booking.bookingId),
    oldroomNumber: fromRoom == null ? "" : String(fromRoom),
    oldstart: addDays(booking.checkIn, -1),
    oldend: booking.checkOut,
    newroomNumber: String(room),
    newstart: addDays(checkIn, -1),
    newend: addDays(checkIn, nights),
  };
};

/**
 * Whether `room` is free for the nights first … lastExclusive − 1, over ALL bookings and blocks
 * (not only the visible days). `ignore` = { bookingId } or { block } being moved. Returns a short
 * description of what is in the way, or null.
 */
export const occupiedBy = (rooms, bookings, room, first, lastExclusive, ignore = {}) => {
  const target = String(room);
  for (const b of bookings) {
    if (isCancelled(b) || !isDay(b.checkIn) || !isDay(b.checkOut)) continue;
    if (ignore.bookingId != null && String(b.bookingId) === String(ignore.bookingId)) continue;
    if (!(b.roomNumbers || []).map(String).includes(target)) continue;
    if (b.checkIn < lastExclusive && b.checkOut > first) {
      return `${b.guestInfo?.guestName || `booking ${b.bookingId}`} (${b.checkIn} → ${b.checkOut})`;
    }
  }
  for (const r of rooms) {
    for (const m of r.inMaintanance || []) {
      if (String(m.roomNumber) !== target || !isDay(m.start) || !isDay(m.end)) continue;
      const same = ignore.block && ignore.block.start === m.start && ignore.block.end === m.end && ignore.block.Message === String(m.Message ?? "") && ignore.block.roomNumber === target;
      if (same) continue;
      if (m.start < lastExclusive && m.end >= first) return `out of order: ${m.Message || "blocked"} (${m.start} → ${m.end})`;
    }
  }
  return null;
};
