import { ChevronDown, ChevronRight, Wrench } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import Icon from "../../components/ui/Icon";
import { STATUS, addDays, conflictFor, daysBetween, isWeekend } from "./tapeChartModel";

export const ROOM_COLUMN = 148;
const ROW = 42;
const DRAG_THRESHOLD = 5;

const WEEKDAY = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const MONTH = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const dayNumber = (day) => Number(day.slice(8));
const monthOf = (day) => `${MONTH[Number(day.slice(5, 7)) - 1]} ${day.slice(0, 4)}`;
const weekdayOf = (day) => WEEKDAY[new Date(`${day}T00:00:00Z`).getUTCDay()];

const PAYMENT_DOT = { due: "bg-red-400", part: "bg-amber-300", refund: "bg-sky-300" };

const freeTone = (free, total) =>
  free === 0 ? "bg-red-500/15 text-red-600 dark:text-red-400" : free <= Math.max(1, Math.floor(total / 4)) ? "bg-amber-500/15 text-amber-700 dark:text-amber-300" : "text-app-text-muted";

// One bar: a stay or a room block.
const Bar = ({ bar, cellWidth, dimmed, highlighted, onPointerDown }) => {
  const color = STATUS[bar.status]?.color ?? "#2563eb";
  const isBlock = bar.kind === "block";
  const label = isBlock ? bar.block.Message || "Out of order" : bar.booking.guestInfo?.guestName || bar.booking.bookingId;
  const nights = `${bar.nights} night${bar.nights === 1 ? "" : "s"}`;
  const title = isBlock
    ? `Out of order: ${label} · ${bar.block.start} → ${bar.block.end}`
    : `${label} · ${STATUS[bar.status]?.label} · ${bar.booking.checkIn} → ${bar.booking.checkOut} (${nights}) · #${bar.booking.bookingId}`;

  return (
    <button
      type="button"
      title={title}
      onPointerDown={(e) => onPointerDown(e, bar)}
      className={`absolute top-1.5 z-10 flex h-[30px] cursor-grab items-center gap-1.5 overflow-hidden px-2 text-left text-xs font-medium text-white shadow-sm transition-[opacity,box-shadow] active:cursor-grabbing ${
        bar.cutLeft ? "rounded-l-none" : "rounded-l-md"
      } ${bar.cutRight ? "rounded-r-none" : "rounded-r-md"} ${dimmed ? "opacity-25" : ""} ${
        highlighted ? "ring-2 ring-offset-1 ring-yellow-400 ring-offset-app-surface" : ""
      }`}
      style={{
        left: bar.start * cellWidth + 1,
        width: bar.span * cellWidth - 2,
        background: isBlock ? `repeating-linear-gradient(135deg, ${color}, ${color} 6px, #92400e 6px, #92400e 12px)` : color,
        textDecoration: bar.status === "cancelled" ? "line-through" : undefined,
      }}
    >
      {isBlock && <Icon icon={Wrench} size="xs" />}
      {!isBlock && PAYMENT_DOT[bar.payment] && (
        <span className={`size-2 shrink-0 rounded-full ring-1 ring-white/70 ${PAYMENT_DOT[bar.payment]}`} title={`Payment: ${bar.payment}`} />
      )}
      <span className="truncate">{label}</span>
      {bar.span * cellWidth > 110 && <span className="ml-auto shrink-0 text-[10px] font-normal opacity-80">{nights}</span>}
    </button>
  );
};

// The room × night grid. Drag across empty nights of a room to block it (onSelectRange), drag a
// bar to move it (onMoveBar), click a bar for its details (onOpenBar).
const TapeChart = ({ chart, from, today, cellWidth, collapsed, onToggleType, search, onSelectRange, onMoveBar, onOpenBar }) => {
  const { dates, groups, bars, free, occupancy } = chart;
  const gridWidth = ROOM_COLUMN + dates.length * cellWidth;
  const barsByRoom = new Map();
  for (const bar of bars) barsByRoom.set(bar.room, [...(barsByRoom.get(bar.room) ?? []), bar]);
  const needle = search.trim().toLowerCase();
  const matches = (bar) => {
    if (!needle || bar.kind !== "booking") return false;
    const b = bar.booking;
    return [b.guestInfo?.guestName, b.bookingId, b.guestInfo?.Phone, b.guestInfo?.EmailId].some((v) => String(v ?? "").toLowerCase().includes(needle));
  };

  // ── drag across empty nights: a block ───────────────────────────────────
  const [selection, setSelection] = useState(null); // { room, a, b }
  const indexAt = (e, row) => Math.max(0, Math.min(dates.length - 1, Math.floor((e.clientX - row.getBoundingClientRect().left) / cellWidth)));

  // ── drag a bar: a move ──────────────────────────────────────────────────
  const drag = useRef(null); // { bar, grab, x, y, moved }
  const [ghost, setGhost] = useState(null); // { room, start, span, ok }

  const targetAt = useCallback(
    (x, y) => {
      const row = document.elementFromPoint(x, y)?.closest?.("[data-room]");
      if (!row) return null;
      const index = Math.floor((x - row.getBoundingClientRect().left) / cellWidth);
      return { room: row.dataset.room, index };
    },
    [cellWidth],
  );

  useEffect(() => {
    const move = (e) => {
      const d = drag.current;
      if (!d) return;
      if (!d.moved && Math.hypot(e.clientX - d.x, e.clientY - d.y) < DRAG_THRESHOLD) return;
      d.moved = true;
      const target = targetAt(e.clientX, e.clientY);
      if (!target) return setGhost(null);
      // the bar's real first night (it may start before the visible days) and its full length
      const start = target.index - d.grab;
      const first = addDays(from, start);
      const clash = conflictFor(chart, target.room, first, addDays(first, d.bar.nights), d.bar.key, from);
      setGhost({ room: target.room, start: Math.max(0, start), span: Math.min(d.bar.nights + Math.min(0, start), dates.length - Math.max(0, start)), ok: !clash });
    };
    const up = (e) => {
      const d = drag.current;
      drag.current = null;
      setGhost(null);
      if (!d) return;
      if (!d.moved) return onOpenBar(d.bar);
      const target = targetAt(e.clientX, e.clientY);
      if (target) onMoveBar(d.bar, target.room, addDays(from, target.index - d.grab));
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
    return () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
    };
  }, [chart, from, dates.length, targetAt, onMoveBar, onOpenBar]);

  const startBarDrag = (e, bar) => {
    if (e.button !== 0) return;
    e.stopPropagation();
    e.preventDefault();
    const row = e.currentTarget.closest("[data-room]");
    // nights between the bar's real first night and where it was grabbed
    const grab = row ? indexAt(e, row) - daysBetween(from, bar.first) : 0;
    drag.current = { bar, grab, x: e.clientX, y: e.clientY, moved: false };
  };

  // ── header: months ──────────────────────────────────────────────────────
  const months = [];
  dates.forEach((day, i) => {
    const label = monthOf(day);
    if (months.at(-1)?.label === label) months.at(-1).span += 1;
    else months.push({ label, start: i, span: 1 });
  });

  return (
    <div className="relative max-h-[72vh] overflow-auto rounded-xl border border-app-border! bg-app-surface select-none">
      <div style={{ width: gridWidth }}>
        {/* header */}
        <div className="sticky top-0 z-30 bg-app-surface">
          <div className="flex border-b border-app-border!">
            <div className="sticky left-0 z-10 shrink-0 bg-app-surface" style={{ width: ROOM_COLUMN }} />
            {months.map((m) => (
              <div key={m.label} className="truncate border-l border-app-border! px-2 py-1 text-xs font-semibold text-app-text" style={{ width: m.span * cellWidth }}>
                {m.label}
              </div>
            ))}
          </div>
          <div className="flex border-b border-app-border!">
            <div className="sticky left-0 z-10 flex shrink-0 items-end bg-app-surface px-3 pb-1 text-[11px] font-medium uppercase tracking-wide text-app-text-faint" style={{ width: ROOM_COLUMN }}>
              Rooms · occupancy
            </div>
            {dates.map((day, i) => {
              const isToday = day === today;
              return (
                <div
                  key={day}
                  className={`flex shrink-0 flex-col items-center border-l border-app-border! py-1 text-center ${isWeekend(day) ? "bg-app-surface-secondary/70" : ""} ${isToday ? "bg-blue-500/10" : ""}`}
                  style={{ width: cellWidth }}
                >
                  <span className={`text-[10px] uppercase ${isToday ? "font-bold text-blue-500" : "text-app-text-faint"}`}>{weekdayOf(day)}</span>
                  <span className={`text-sm font-semibold leading-tight ${isToday ? "flex size-6 items-center justify-center rounded-full bg-blue-500 text-white" : "text-app-text"}`}>
                    {dayNumber(day)}
                  </span>
                  <span className={`text-[10px] ${occupancy[i] >= 90 ? "font-semibold text-red-500" : "text-app-text-faint"}`}>{occupancy[i]}%</span>
                </div>
              );
            })}
          </div>
        </div>

        {/* room types and rooms */}
        {groups.map((group, gi) => {
          const isCollapsed = collapsed.has(group.id);
          return (
            <div key={group.id}>
              <div className="flex border-b border-app-border! bg-app-surface-secondary/60">
                <button
                  type="button"
                  onClick={() => onToggleType(group.id)}
                  className="sticky left-0 z-20 flex shrink-0 items-center gap-1.5 bg-app-surface-secondary px-2 py-1.5 text-left text-xs font-semibold text-app-text"
                  style={{ width: ROOM_COLUMN }}
                  aria-expanded={!isCollapsed}
                >
                  <Icon icon={isCollapsed ? ChevronRight : ChevronDown} size="sm" />
                  <span className="truncate">{group.name}</span>
                  <span className="ml-auto shrink-0 font-normal text-app-text-faint">{group.numbers.length}</span>
                </button>
                {free[gi].map((n, i) => (
                  <div key={dates[i]} className="flex shrink-0 items-center justify-center border-l border-app-border! py-1" style={{ width: cellWidth }} title={`${n} of ${group.numbers.length} free`}>
                    <span className={`rounded px-1.5 text-[11px] font-semibold tabular-nums ${freeTone(n, group.numbers.length)}`}>{n}</span>
                  </div>
                ))}
              </div>

              {!isCollapsed &&
                group.numbers.map((room) => (
                  <div key={room} className="flex border-b border-app-border!" style={{ height: ROW }}>
                    <div className="sticky left-0 z-20 flex shrink-0 items-center gap-2 bg-app-surface px-3 text-sm font-medium text-app-text" style={{ width: ROOM_COLUMN }}>
                      {room}
                    </div>
                    <div
                      data-room={room}
                      className="relative shrink-0"
                      style={{ width: dates.length * cellWidth, height: ROW }}
                      onPointerDown={(e) => {
                        if (e.button !== 0) return;
                        const i = indexAt(e, e.currentTarget);
                        setSelection({ room, a: i, b: i });
                      }}
                      onPointerMove={(e) => {
                        if (selection?.room !== room) return;
                        const i = indexAt(e, e.currentTarget);
                        if (i !== selection.b) setSelection({ ...selection, b: i });
                      }}
                      onPointerUp={() => {
                        if (selection?.room !== room) return;
                        const first = Math.min(selection.a, selection.b);
                        const last = Math.max(selection.a, selection.b);
                        setSelection(null);
                        onSelectRange(room, dates[first], dates[last]);
                      }}
                      onPointerLeave={() => selection?.room === room && setSelection(null)}
                    >
                      {/* night cells */}
                      <div className="absolute inset-0 flex">
                        {dates.map((day) => (
                          <div
                            key={day}
                            className={`h-full shrink-0 border-l border-app-border! ${isWeekend(day) ? "bg-app-surface-secondary/40" : ""} ${day === today ? "bg-blue-500/5" : ""}`}
                            style={{ width: cellWidth }}
                          />
                        ))}
                      </div>
                      {/* today line */}
                      {today >= dates[0] && today <= dates.at(-1) && (
                        <div className="pointer-events-none absolute inset-y-0 z-0 w-0.5 bg-blue-500/60" style={{ left: dates.indexOf(today) * cellWidth }} />
                      )}
                      {/* selection while blocking */}
                      {selection?.room === room && (
                        <div
                          className="pointer-events-none absolute inset-y-1 z-20 rounded-md border-2 border-dashed border-amber-600 bg-amber-500/20"
                          style={{ left: Math.min(selection.a, selection.b) * cellWidth, width: (Math.abs(selection.b - selection.a) + 1) * cellWidth }}
                        />
                      )}
                      {/* where a dragged bar would land */}
                      {ghost?.room === room && (
                        <div
                          className={`pointer-events-none absolute inset-y-1 z-20 rounded-md border-2 border-dashed ${ghost.ok ? "border-emerald-500 bg-emerald-500/15" : "border-red-500 bg-red-500/15"}`}
                          style={{ left: ghost.start * cellWidth, width: ghost.span * cellWidth }}
                        />
                      )}
                      {(barsByRoom.get(room) ?? []).map((bar) => (
                        <Bar
                          key={bar.key}
                          bar={bar}
                          cellWidth={cellWidth}
                          highlighted={matches(bar)}
                          dimmed={Boolean(needle) && !matches(bar)}
                          onPointerDown={startBarDrag}
                        />
                      ))}
                    </div>
                  </div>
                ))}
            </div>
          );
        })}
      </div>
    </div>
  );
};

export default TapeChart;
