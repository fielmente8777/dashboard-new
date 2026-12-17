import { ArrowRightLeft, BedDouble, CalendarCheck, CalendarX, ChevronLeft, ChevronRight, DoorOpen, Hotel, LogIn, LogOut, Search, Wrench } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useSelector } from "react-redux";
import { Link } from "react-router-dom";
import Button from "../../components/ui/Button";
import DatePicker from "../../components/ui/DatePicker";
import Dialog from "../../components/ui/Dialog";
import Drawer from "../../components/ui/Drawer";
import { Field, Input, Select } from "../../components/ui/Field";
import Icon from "../../components/ui/Icon";
import PageShell from "../../components/ui/PageShell";
import Segmented from "../../components/ui/Segmented";
import { EmptyState, ErrorState, Skeleton } from "../../components/ui/States";
import Switch from "../../components/ui/Switch";
import { useConfirm } from "../../context/ConfirmContext";
import { useToast } from "../../context/ToastContext";
import { useApiAction } from "../../hooks/useApiAction";
import { useChangeStayMutation } from "../../redux/api/bookingApi";
import {
  useAddBlockMutation,
  useGetFrontDeskQuery,
  useMoveBlockMutation,
  useMoveStayRoomMutation,
  useRemoveBlockMutation,
} from "../../redux/api/frontDeskApi";
import { selectHid } from "../../redux/slice/UserSlice";
import { PAGES, dashboardPath } from "../../routes/paths";
import { formatPrice } from "../ReservationDesk/constants";
import TapeChart, { ROOM_COLUMN } from "./TapeChart";
import {
  STATUS,
  addDays,
  buildChart,
  daysBetween,
  occupiedBy,
  todayDay,
  todayStats,
} from "./tapeChartModel";
import CurrencySwitcher from "../../components/Currency/CurrencySwitcher";

const RANGES = [
  { value: 7, label: "7 nights" },
  { value: 14, label: "14 nights" },
  { value: 30, label: "30 nights" },
];
const MIN_CELL = 44;
const QUERY = { refetchOnMountOrArgChange: true };
const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
const day = (d) => new Date(`${d}T00:00:00Z`).toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" });

const Stat = ({ icon, label, value, tone }) => (
  <div className="flex items-center gap-3 rounded-xl border border-app-border! bg-app-surface px-4 py-3">
    <span className={`flex size-9 shrink-0 items-center justify-center rounded-lg ${tone}`}>
      <Icon icon={icon} />
    </span>
    <div className="min-w-0">
      <p className="text-xl font-semibold leading-tight tabular-nums text-app-text">{value}</p>
      <p className="truncate text-xs text-app-text-muted">{label}</p>
    </div>
  </div>
);

const Row = ({ label, children }) => (
  <div className="flex justify-between gap-4 border-b border-app-border! py-2 text-sm last:border-0">
    <span className="text-app-text-muted">{label}</span>
    <span className="text-right font-medium text-app-text">{children}</span>
  </div>
);

// Front Desk: the room × night tape chart (rooms down, nights across), like a PMS room diary.
// Data, blocks and room moves on gian-new (/api/v1/front-desk, nexon's Rooms and Bookings in
// their own shapes). Changing a stay's nights (drag, Extend or shorten) is gian-new's
// /front-desk/bookings/:id/stay, which re-prices the booking and moves the room stock.
const FrontDesk = () => {
  const hid = useSelector(selectHid);
  const { confirm } = useConfirm();
  const { showToast } = useToast();
  const run = useApiAction();
  const today = todayDay();

  const [from, setFrom] = useState(() => addDays(today, -1));
  const desk = useGetFrontDeskQuery({ hid, from }, { skip: !hid, ...QUERY });
  const [addBlock, adding] = useAddBlockMutation();
  const [moveBlockOnServer] = useMoveBlockMutation();
  const [removeBlockOnServer, deleting] = useRemoveBlockMutation();
  const [moveStayRoom] = useMoveStayRoomMutation();
  const [changeStay, changingStay] = useChangeStayMutation();
  const [newCheckOut, setNewCheckOut] = useState({}); // bookingId -> chosen check-out, in the details

  const [days, setDays] = useState(14);
  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState("all");
  const [showCancelled, setShowCancelled] = useState(false);
  const [collapsed, setCollapsed] = useState(() => new Set());
  const [open, setOpen] = useState(null); // a bar whose details are shown
  const [block, setBlock] = useState(null); // { room, first, last, reason } while blocking
  const [assignTo, setAssignTo] = useState({}); // bookingId -> room, in Unassigned / details

  const roomList = useMemo(() => desk.data?.rooms || [], [desk.data]);
  const bookingList = useMemo(() => desk.data?.bookings || [], [desk.data]);
  const shownRooms = useMemo(
    () => (typeFilter === "all" ? roomList : roomList.filter((r) => String(r.roomType) === typeFilter)),
    [roomList, typeFilter],
  );
  const chart = useMemo(
    () => buildChart(shownRooms, bookingList, { from, days, today, showCancelled }),
    [shownRooms, bookingList, from, days, today, showCancelled],
  );
  const stats = useMemo(() => todayStats(roomList, bookingList, today), [roomList, bookingList, today]);
  const unassigned = useMemo(() => buildChart(roomList, bookingList, { from, days, today }).unassigned, [roomList, bookingList, from, days, today]);

  // fit the nights to the space, never narrower than MIN_CELL (then it scrolls)
  const frame = useRef(null);
  const [width, setWidth] = useState(0);
  useEffect(() => {
    if (!frame.current) return undefined;
    const observer = new ResizeObserver(([entry]) => setWidth(Math.floor(entry.contentRect.width)));
    observer.observe(frame.current);
    return () => observer.disconnect();
  }, [roomList.length]);
  const cellWidth = Math.max(MIN_CELL, Math.floor((width - ROOM_COLUMN - 2) / days) || MIN_CELL);

  const toggleType = useCallback(
    (id) =>
      setCollapsed((current) => {
        const next = new Set(current);
        if (next.has(id)) next.delete(id);
        else next.add(id);
        return next;
      }),
    [],
  );

  const typeOfRoom = useMemo(() => {
    const map = new Map();
    roomList.forEach((r) => (r.roomNumbers || []).forEach((n) => map.set(String(n), r)));
    return map;
  }, [roomList]);
  const typeName = (room) => {
    const r = typeOfRoom.get(String(room));
    return r?.roomName || r?.roomTypeName || "";
  };
  const bookedTypes = (booking) => (booking.Bookings || []).filter((b) => Number(b.Qty) > 0).map((b) => String(b.RoomType));

  // rooms free for these nights; the booked room type first
  const freeRooms = (booking, ignore) => {
    const nights = daysBetween(booking.checkIn, booking.checkOut);
    const wanted = new Set(bookedTypes(booking));
    return roomList
      .flatMap((r) => (r.roomNumbers || []).map((n) => ({ room: String(n), type: String(r.roomType), name: r.roomName || r.roomTypeName })))
      .filter((x) => !occupiedBy(roomList, bookingList, x.room, booking.checkIn, addDays(booking.checkIn, nights), ignore))
      .sort((a, b) => Number(wanted.has(b.type)) - Number(wanted.has(a.type)));
  };

  // ── moves ─────────────────────────────────────────────────────────────
  const moveStay = async (booking, fromRoom, room, firstNight) => {
    const nights = daysBetween(booking.checkIn, booking.checkOut);
    const clash = occupiedBy(roomList, bookingList, room, firstNight, addDays(firstNight, nights), { bookingId: booking.bookingId });
    if (clash) return showToast({ message: `Room ${room} is not free: ${clash}.`, type: "error" });

    const guest = booking.guestInfo?.guestName || `booking ${booking.bookingId}`;
    const notes = [];
    const targetType = String(typeOfRoom.get(String(room))?.roomType ?? "");
    if (bookedTypes(booking).length && !bookedTypes(booking).includes(targetType)) {
      notes.push(`Room ${room} is a ${typeName(room)}, a different type than booked: the guest keeps the booked price.`);
    }
    if (firstNight !== booking.checkIn) notes.push("The dates change, so the price is worked out again for the new nights.");
    const toWhere = fromRoom ? `from room ${fromRoom} to room ${room}` : `to room ${room}`;
    const ok = await confirm(
      `Move ${guest} ${toWhere}, ${day(firstNight)} → ${day(addDays(firstNight, nights))} (${plural(nights, "night")})?${notes.length ? ` ${notes.join(" ")}` : ""}`,
      { title: fromRoom ? "Move this stay?" : "Assign this room?", confirmText: fromRoom ? "Yes, move" : "Yes, assign", cancelText: "Cancel" },
    );
    if (!ok) return;
    // same nights: a room change only (the price stays); new nights: re-priced, stock moved
    const request =
      firstNight === booking.checkIn
        ? moveStayRoom({ hid, bookingId: booking.bookingId, fromRoom: fromRoom ?? null, toRoom: String(room) })
        : changeStay({
            hid,
            bookingId: booking.bookingId,
            checkIn: firstNight,
            checkOut: addDays(firstNight, nights),
            ...(String(room) !== String(fromRoom ?? "") && { fromRoom: fromRoom == null ? null : String(fromRoom), toRoom: String(room) }),
          });
    const saved = await run(request, { success: `${guest} is now in room ${room}`, error: "Could not move the stay." });
    if (saved) {
      setOpen(null);
      if (firstNight !== booking.checkIn) desk.refetch();
    }
  };

  const moveBlock = async (b, room, first) => {
    const length = daysBetween(b.start, b.end) + 1;
    const clash = occupiedBy(roomList, bookingList, room, first, addDays(first, length), { block: b });
    if (clash) return showToast({ message: `Room ${room} is not free: ${clash}.`, type: "error" });
    const ok = await confirm(`Move the block “${b.Message}” to room ${room}, ${day(first)} → ${day(addDays(first, length - 1))}?`, {
      title: "Move this block?",
      confirmText: "Yes, move",
      cancelText: "Cancel",
    });
    if (!ok) return;
    await run(
      moveBlockOnServer({ hid, block: { roomNumber: b.roomNumber, reason: b.Message, start: b.start, end: b.end }, toRoom: String(room), first }),
      { success: "Block moved", error: "Could not move the block." },
    );
  };

  const handleMoveBar = useCallback(
    (bar, room, first) => {
      if (bar.kind === "block") {
        if (room === bar.room && first === bar.first) return;
        return moveBlock(bar.block, room, first);
      }
      const { booking } = bar;
      if (["cancelled", "checkedOut"].includes(bar.status)) {
        return showToast({ message: `A ${STATUS[bar.status].label.toLowerCase()} stay can't be moved.`, type: "error" });
      }
      // a guest already in the house keeps their dates: only the room can change
      const inHouse = ["inHouse", "departing"].includes(bar.status);
      const firstNight = inHouse ? booking.checkIn : first;
      if (room === bar.room && firstNight === booking.checkIn) {
        if (inHouse && first !== booking.checkIn) showToast({ message: "An in-house guest's dates can't be dragged; change them in Reservation Desk.", type: "info" });
        return;
      }
      return moveStay(booking, bar.room, room, firstNight);
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [roomList, bookingList, hid],
  );

  // ── extending or shortening a stay (its check-out) ──
  const saveCheckOut = async (booking, checkOut) => {
    if (!checkOut || checkOut === booking.checkOut) return;
    if (checkOut <= booking.checkIn) return showToast({ message: "The check-out must be after the check-in.", type: "error" });
    // the extra nights must be free in every room of the stay
    if (checkOut > booking.checkOut) {
      for (const r of booking.roomNumbers || []) {
        const clash = occupiedBy(roomList, bookingList, r, booking.checkOut, checkOut, { bookingId: booking.bookingId });
        if (clash) return showToast({ message: `Room ${r} is not free for the extra nights: ${clash}.`, type: "error" });
      }
    }
    const guest = booking.guestInfo?.guestName || `booking ${booking.bookingId}`;
    const longer = checkOut > booking.checkOut;
    const ok = await confirm(
      `${longer ? "Extend" : "Shorten"} ${guest}'s stay to check out on ${day(checkOut)} (${plural(daysBetween(booking.checkIn, checkOut), "night")})? The price is worked out again for the new nights, the rooms on the booking engine follow, and the guest's request-app login (GRM) ends on the new check-out.`,
      { title: longer ? "Extend this stay?" : "Shorten this stay?", confirmText: longer ? "Yes, extend" : "Yes, shorten", cancelText: "Cancel" },
    );
    if (!ok) return;
    const saved = await run(changeStay({ hid, bookingId: booking.bookingId, checkIn: booking.checkIn, checkOut }), {
      success: `${guest} now checks out on ${day(checkOut)}`,
      error: "Could not change the stay.",
    });
    if (saved) {
      setNewCheckOut((m) => ({ ...m, [booking.bookingId]: undefined }));
      setOpen(null);
      desk.refetch();
    }
  };

  // ── blocking a room ───────────────────────────────────────────────────
  const blockClash = block && block.first && block.last && block.first <= block.last
    ? occupiedBy(roomList, bookingList, block.room, block.first, addDays(block.last, 1))
    : null;
  const saveBlock = async (e) => {
    e.preventDefault();
    if (!block.reason.trim() || blockClash || block.first > block.last) return;
    const nights = daysBetween(block.first, block.last) + 1;
    const ok = await confirm(
      `Take room ${block.room} out of order from ${day(block.first)} to ${day(block.last)} (${plural(nights, "night")}) for “${block.reason.trim()}”? It can't be sold on those nights.`,
      { title: "Block this room?", confirmText: "Yes, block", cancelText: "Re-check" },
    );
    if (!ok) return;
    const saved = await run(addBlock({ hid, roomNumber: String(block.room), first: block.first, last: block.last, reason: block.reason.trim() }), {
      success: `Room ${block.room} blocked`,
      error: "Could not block the room.",
    });
    if (saved) setBlock(null);
  };

  const removeBlock = async (b) => {
    const ok = await confirm(`Do you really want to remove the block “${b.Message}” from room ${b.roomNumber}? The room becomes sellable on those nights again.`, {
      title: "Remove this block?",
      confirmText: "Yes, remove",
    });
    if (!ok) return;
    const saved = await run(
      removeBlockOnServer({ hid, block: { roomNumber: b.roomNumber, reason: b.Message, start: b.start, end: b.end } }),
      { success: "Block removed", error: "Could not remove the block." },
    );
    if (saved) setOpen(null);
  };

  // ── navigation ────────────────────────────────────────────────────────
  const goToday = () => setFrom(addDays(today, -1));
  const step = (n) => setFrom((f) => addDays(f, n));
  const typeOptions = [{ value: "all", label: "All room types" }, ...roomList.map((r) => ({ value: String(r.roomType), label: r.roomName || r.roomTypeName }))];
  const loading = desk.isLoading || desk.isUninitialized;
  const matches = search.trim()
    ? chart.bars.filter(
        (b) =>
          b.kind === "booking" &&
          [b.booking.guestInfo?.guestName, b.booking.bookingId, b.booking.guestInfo?.Phone].some((v) => String(v ?? "").toLowerCase().includes(search.trim().toLowerCase())),
      ).length
    : 0;

  const openBooking = open?.kind === "booking" ? open.booking : null;
  const openBlock = open?.kind === "block" ? open.block : null;

  return (
    <PageShell
      title="Front Desk"
      description="Every room and night at a glance. Drag across empty nights to block a room, drag a stay to move it, click a stay for its details."
      actions={<CurrencySwitcher />}
    >
      {loading && <Skeleton className="h-[32rem] rounded-xl" />}
      {desk.isError && <ErrorState message="Could not load the front desk." onRetry={desk.refetch} />}
      {!loading && !desk.isError && roomList.length === 0 && (
        <EmptyState icon={BedDouble} title="No rooms yet" description="Add rooms in Booking Engine › Rooms Setup to see them here." />
      )}

      {!loading && roomList.length > 0 && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-5">
            <Stat icon={LogIn} label="Arrivals today" value={stats.arrivals} tone="bg-amber-500/15 text-amber-600" />
            <Stat icon={LogOut} label="Departures today" value={stats.departures} tone="bg-violet-500/15 text-violet-600" />
            <Stat icon={Hotel} label="In house" value={stats.inHouse} tone="bg-emerald-500/15 text-emerald-600" />
            <Stat icon={DoorOpen} label={`Free tonight (of ${stats.total})`} value={stats.available} tone="bg-blue-500/10 text-blue-500" />
            <Stat icon={Wrench} label="Out of order today" value={stats.outOfOrder} tone="bg-orange-900/15 text-orange-800 dark:text-orange-300" />
          </div>

          {/* toolbar */}
          <div className="flex flex-wrap items-center gap-2 rounded-xl border border-app-border! bg-app-surface p-2">
            <Button variant="secondary" size="sm" onClick={goToday}>
              Today
            </Button>
            <Button variant="ghost" size="sm" icon={ChevronLeft} onClick={() => step(-Math.max(1, Math.floor(days / 2)))} aria-label="Earlier" />
            <Button variant="ghost" size="sm" icon={ChevronRight} onClick={() => step(Math.max(1, Math.floor(days / 2)))} aria-label="Later" />
            <div className="w-40">
              <DatePicker value={from} onChange={(v) => v && setFrom(v)} placeholder="Jump to date" />
            </div>
            <Segmented options={RANGES} value={days} onChange={setDays} label="Nights shown" />
            <div className="flex min-w-[12rem] flex-1 items-center gap-2 rounded-lg border border-app-border! bg-app-surface px-2">
              <Icon icon={Search} size="sm" className="text-app-text-faint" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Find a guest, booking id or phone"
                className="h-8 w-full bg-transparent text-sm text-app-text outline-none placeholder:text-app-text-faint"
              />
              {search.trim() && <span className="shrink-0 text-xs text-app-text-muted">{matches} found</span>}
            </div>
            <div className="w-48">
              <Select value={typeFilter} onChange={(e) => setTypeFilter(e.target.value)} options={typeOptions} aria-label="Room type" />
            </div>
            <label className="flex items-center gap-2 px-1 text-xs text-app-text-muted">
              <Switch checked={showCancelled} onChange={setShowCancelled} label="Show cancelled stays" />
              Cancelled
            </label>
          </div>

          {/* legend */}
          <ul className="flex flex-wrap gap-x-4 gap-y-1.5 px-1">
            {Object.entries(STATUS)
              .filter(([key]) => showCancelled || key !== "cancelled")
              .map(([key, s]) => (
                <li key={key} className="flex items-center gap-1.5 text-xs text-app-text-muted">
                  <span className="size-2.5 rounded-sm" style={{ background: s.color }} />
                  {s.label}
                </li>
              ))}
            <li className="flex items-center gap-1.5 text-xs text-app-text-muted">
              <span className="size-2 rounded-full bg-red-400" /> payment due
            </li>
            <li className="flex items-center gap-1.5 text-xs text-app-text-muted">
              <span className="size-2 rounded-full bg-amber-300" /> part paid
            </li>
            <li className="text-xs text-app-text-faint">Numbers on a room type = rooms still free that night.</li>
          </ul>

          {unassigned.length > 0 && (
            <div className="rounded-xl border border-amber-500/40! bg-amber-500/5 p-3">
              <p className="mb-2 flex items-center gap-2 text-sm font-semibold text-app-text">
                <Icon icon={CalendarCheck} size="sm" className="text-amber-600" />
                {plural(unassigned.length, "booking")} without a room in these nights
              </p>
              <ul className="grid grid-cols-1 gap-2 md:grid-cols-2 xl:grid-cols-3">
                {unassigned.map((b) => {
                  const options = freeRooms(b);
                  const chosen = assignTo[b.bookingId] ?? options[0]?.room ?? "";
                  return (
                    <li key={b.bookingId} className="flex flex-wrap items-center gap-2 rounded-lg border border-app-border! bg-app-surface p-2 text-sm">
                      <div className="min-w-0 flex-1">
                        <p className="truncate font-medium text-app-text">{b.guestInfo?.guestName || `#${b.bookingId}`}</p>
                        <p className="text-xs text-app-text-muted">
                          {day(b.checkIn)} → {day(b.checkOut)} · #{b.bookingId}
                        </p>
                      </div>
                      {options.length ? (
                        <>
                          <select
                            value={chosen}
                            onChange={(e) => setAssignTo((m) => ({ ...m, [b.bookingId]: e.target.value }))}
                            className="h-8 rounded-md border border-app-border! bg-app-surface px-2 text-xs text-app-text"
                            aria-label="Room"
                          >
                            {options.map((o) => (
                              <option key={o.room} value={o.room}>
                                {o.room} · {o.name}
                              </option>
                            ))}
                          </select>
                          <Button size="sm" onClick={() => moveStay(b, null, chosen, b.checkIn)}>
                            Assign
                          </Button>
                        </>
                      ) : (
                        <span className="text-xs text-red-500">No room free for these nights</span>
                      )}
                    </li>
                  );
                })}
              </ul>
            </div>
          )}

          <div ref={frame} className="min-w-0">
            <TapeChart
              chart={chart}
              from={from}
              today={today}
              cellWidth={cellWidth}
              collapsed={collapsed}
              onToggleType={toggleType}
              search={search}
              onSelectRange={(room, first, last) => setBlock({ room, first, last, reason: "" })}
              onMoveBar={handleMoveBar}
              onOpenBar={setOpen}
            />
          </div>
        </div>
      )}

      {/* a stay's details */}
      <Drawer
        open={Boolean(openBooking)}
        title={openBooking ? openBooking.guestInfo?.guestName || `Booking ${openBooking.bookingId}` : ""}
        description={openBooking ? `${STATUS[open.status]?.label} · room ${open.room} · #${openBooking.bookingId}` : ""}
        onClose={() => setOpen(null)}
      >
        {openBooking && (
          <div className="space-y-5">
            <div className="rounded-xl border border-app-border! bg-app-surface p-4">
              <Row label="Check-in">{day(openBooking.checkIn)}</Row>
              <Row label="Check-out">{day(openBooking.checkOut)}</Row>
              <Row label="Nights">{daysBetween(openBooking.checkIn, openBooking.checkOut)}</Row>
              <Row label="Room">
                {(openBooking.roomNumbers || []).join(", ")} · {typeName(open.room)}
              </Row>
              <Row label="Guests">
                {plural(Number(openBooking.Adults) || 0, "adult")}
                {Number(openBooking.Kids) > 0 && `, ${plural(Number(openBooking.Kids), "child", "children")}`}
              </Row>
              <Row label="Phone">{openBooking.guestInfo?.Phone || "—"}</Row>
              <Row label="Email">{openBooking.guestInfo?.EmailId || "—"}</Row>
              <Row label="Total">{formatPrice(openBooking.price?.Total)}</Row>
              <Row label="Paid">{formatPrice(openBooking.price?.amountPay)}</Row>
              <Row label="Payment">{openBooking.payment?.Status || "—"}</Row>
              {openBooking.createdVia && <Row label="Booked via">{openBooking.createdVia}</Row>}
            </div>

            {!["cancelled", "checkedOut"].includes(open.status) && (
              <div className="space-y-2 rounded-xl border border-app-border! bg-app-surface p-4">
                <p className="flex items-center gap-2 text-sm font-semibold text-app-text">
                  <Icon icon={CalendarCheck} size="sm" /> Extend or shorten the stay
                </p>
                <p className="text-xs text-app-text-muted">
                  Pick the new check-out day. The price is worked out again and the guest&apos;s request-app login follows it.
                </p>
                <div className="flex gap-2">
                  <div className="flex-1">
                    <DatePicker
                      aria-label="New check-out"
                      min={addDays(openBooking.checkIn > today ? openBooking.checkIn : today, 1)}
                      value={newCheckOut[openBooking.bookingId] ?? openBooking.checkOut}
                      onChange={(d) => setNewCheckOut((m) => ({ ...m, [openBooking.bookingId]: d }))}
                    />
                  </div>
                  <Button
                    loading={changingStay.isLoading}
                    disabled={!newCheckOut[openBooking.bookingId] || newCheckOut[openBooking.bookingId] === openBooking.checkOut}
                    onClick={() => saveCheckOut(openBooking, newCheckOut[openBooking.bookingId])}
                  >
                    Save
                  </Button>
                </div>
              </div>
            )}

            {!["cancelled", "checkedOut"].includes(open.status) && (
              <div className="space-y-2 rounded-xl border border-app-border! bg-app-surface p-4">
                <p className="flex items-center gap-2 text-sm font-semibold text-app-text">
                  <Icon icon={ArrowRightLeft} size="sm" /> Move to another room
                </p>
                <p className="text-xs text-app-text-muted">Same nights. Only rooms free for the whole stay are listed; the booked room type first.</p>
                {(() => {
                  const options = freeRooms(openBooking, { bookingId: openBooking.bookingId }).filter((o) => o.room !== open.room);
                  const chosen = assignTo[openBooking.bookingId] ?? options[0]?.room ?? "";
                  return options.length ? (
                    <div className="flex gap-2">
                      <select
                        value={chosen}
                        onChange={(e) => setAssignTo((m) => ({ ...m, [openBooking.bookingId]: e.target.value }))}
                        className="h-9 flex-1 rounded-md border border-app-border! bg-app-surface px-2 text-sm text-app-text"
                        aria-label="New room"
                      >
                        {options.map((o) => (
                          <option key={o.room} value={o.room}>
                            {o.room} · {o.name}
                          </option>
                        ))}
                      </select>
                      <Button onClick={() => moveStay(openBooking, open.room, chosen, openBooking.checkIn)}>Move</Button>
                    </div>
                  ) : (
                    <p className="text-xs text-red-500">No other room is free for these nights.</p>
                  );
                })()}
              </div>
            )}

            <Link
              to={dashboardPath(PAGES.RESERVATION_DESK)}
              className="block rounded-lg border border-app-border! px-4 py-2 text-center text-sm font-medium text-blue-500 hover:bg-app-surface-secondary"
            >
              Open Reservation Desk (check-in, check-out, payments)
            </Link>
          </div>
        )}
      </Drawer>

      {/* a block's details */}
      <Drawer
        open={Boolean(openBlock)}
        title={openBlock ? `Room ${openBlock.roomNumber} out of order` : ""}
        description={openBlock ? openBlock.Message : ""}
        onClose={() => setOpen(null)}
      >
        {openBlock && (
          <div className="space-y-4">
            <div className="rounded-xl border border-app-border! bg-app-surface p-4">
              <Row label="Reason">{openBlock.Message || "—"}</Row>
              <Row label="From">{day(openBlock.start)}</Row>
              <Row label="To (last night)">{day(openBlock.end)}</Row>
              <Row label="Nights">{daysBetween(openBlock.start, openBlock.end) + 1}</Row>
            </div>
            <p className="text-xs text-app-text-muted">Drag the block on the chart to move it to another room or nights.</p>
            <Button variant="danger" icon={CalendarX} loading={deleting.isLoading} onClick={() => removeBlock(openBlock)} className="w-full">
              Remove block
            </Button>
          </div>
        )}
      </Drawer>

      {/* block a room */}
      <Dialog
        open={Boolean(block)}
        onClose={() => setBlock(null)}
        title={block ? `Block room ${block.room}` : ""}
        description="Out of order: the room can't be sold on these nights."
      >
        {block && (
          <form onSubmit={saveBlock} className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <Field label="First night">
                <DatePicker value={block.first} onChange={(v) => v && setBlock({ ...block, first: v })} />
              </Field>
              <Field label="Last night">
                <DatePicker value={block.last} min={block.first} onChange={(v) => v && setBlock({ ...block, last: v })} />
              </Field>
            </div>
            <Field label="Reason">
              <Input autoFocus value={block.reason} onChange={(e) => setBlock({ ...block, reason: e.target.value })} placeholder="e.g. AC repair, deep cleaning" maxLength={120} />
            </Field>
            {blockClash && <p className="rounded-lg bg-red-500/10 px-3 py-2 text-xs text-red-600">Not free on these nights: {blockClash}.</p>}
            <div className="flex justify-end gap-2">
              <Button variant="secondary" onClick={() => setBlock(null)}>
                Cancel
              </Button>
              <Button type="submit" icon={Wrench} loading={adding.isLoading} disabled={!block.reason.trim() || Boolean(blockClash) || block.first > block.last}>
                Block room
              </Button>
            </div>
          </form>
        )}
      </Dialog>
    </PageShell>
  );
};

export default FrontDesk;
