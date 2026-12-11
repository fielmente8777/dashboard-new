import { ChevronDown, ChevronUp } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { fromParts, stepHour, stepMinute, toParts, upcomingTime } from "../../utils/timeOfDay";
import Button from "./Button";
import Segmented from "./Segmented";

const WHEEL_STEP = 60; // how much scrolling moves the number once

const PERIODS = [
  { value: "AM", label: "AM" },
  { value: "PM", label: "PM" },
];

const arrowClassName =
  "flex items-center justify-center rounded-md text-app-text-muted transition hover:bg-app-surface-secondary hover:text-app-text";

// One number with an arrow above and below. It can also be scrolled, typed, or
// moved with the arrow keys.
const NumberColumn = ({ label, value, min, max, sheet, onStep, onType, onEnter }) => {
  const columnRef = useRef(null);
  const scrolled = useRef(0);
  const [typed, setTyped] = useState(null); // what is being typed, else null
  const shown = String(value).padStart(2, "0");

  const step = (direction) => {
    setTyped(null);
    onStep(direction);
  };

  // React's onWheel can't stop the page from scrolling as well
  useEffect(() => {
    const column = columnRef.current;
    const onWheel = (e) => {
      e.preventDefault();
      scrolled.current += e.deltaMode === 0 ? e.deltaY : e.deltaY * WHEEL_STEP;
      if (Math.abs(scrolled.current) < WHEEL_STEP) return;
      const direction = scrolled.current > 0 ? 1 : -1;
      scrolled.current = 0;
      setTyped(null);
      onStep(direction);
    };
    column.addEventListener("wheel", onWheel, { passive: false });
    return () => column.removeEventListener("wheel", onWheel);
  }, [onStep]);

  return (
    <div ref={columnRef} className="flex flex-col items-center gap-0.5">
      <button type="button" tabIndex={-1} aria-label={`${label} up`} className={`${arrowClassName} ${sheet ? "h-10 w-16" : "h-5 w-11"}`} onClick={() => step(1)}>
        <ChevronUp className="size-4" aria-hidden="true" />
      </button>
      <input
        type="text"
        inputMode="numeric"
        role="spinbutton"
        aria-label={label}
        aria-valuenow={value}
        aria-valuemin={min}
        aria-valuemax={max}
        maxLength={2}
        value={typed ?? shown}
        onFocus={(e) => e.target.select()}
        onChange={(e) => {
          const text = e.target.value.replace(/\D/g, "");
          setTyped(text);
          if (text && Number(text) >= min && Number(text) <= max) onType(Number(text));
        }}
        onBlur={() => setTyped(null)}
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            e.preventDefault();
            onEnter();
          }
          const direction = { ArrowUp: 1, ArrowDown: -1 }[e.key];
          if (!direction) return;
          e.preventDefault();
          step(direction);
        }}
        className={`rounded-lg border border-app-border! bg-app-surface text-center font-semibold text-app-text tabular-nums outline-none focus:border-blue-500! focus:ring-1 focus:ring-blue-500 ${
          sheet ? "h-12 w-16 text-xl" : "h-8 w-11 text-sm"
        }`}
      />
      <button type="button" tabIndex={-1} aria-label={`${label} down`} className={`${arrowClassName} ${sheet ? "h-10 w-16" : "h-5 w-11"}`} onClick={() => step(-1)}>
        <ChevronDown className="size-4" aria-hidden="true" />
      </button>
    </div>
  );
};

// Hour, minute and AM / PM. Every change is passed on right away; Done closes
// it (and keeps the time shown when nothing was changed). `filterTime(date)`
// says which times of today may be picked. On a phone (`sheet`) the controls are
// big enough for a finger; on a computer it stays small beside its field.
const TimePanel = ({ value, step, filterTime, sheet, onChange, onDone }) => {
  const [time, setTime] = useState(() => value || upcomingTime(step));
  const parts = toParts(time);

  const isAllowed = (candidate) => {
    if (!filterTime) return true;
    const [hours, minutes] = candidate.split(":").map(Number);
    const date = new Date();
    date.setHours(hours, minutes, 0, 0);
    return filterTime(date);
  };
  const allowed = isAllowed(time);

  const set = (changes) => {
    const next = fromParts({ ...parts, ...changes });
    setTime(next);
    if (isAllowed(next)) onChange(next);
  };

  const done = () => {
    if (!allowed) return;
    onChange(time);
    onDone();
  };

  return (
    <div className="min-h-0 overflow-y-auto p-2.5">
      <div className="flex items-center justify-center gap-1.5">
        <NumberColumn
          label="Hour"
          value={parts.hour}
          min={1}
          max={12}
          sheet={sheet}
          onStep={(direction) => set({ hour: stepHour(parts.hour, direction) })}
          onType={(hour) => set({ hour })}
          onEnter={done}
        />
        <span className="text-sm font-semibold text-app-text-muted" aria-hidden="true">
          :
        </span>
        <NumberColumn
          label="Minute"
          value={parts.minute}
          min={0}
          max={59}
          sheet={sheet}
          onStep={(direction) => set({ minute: stepMinute(parts.minute, direction, step) })}
          onType={(minute) => set({ minute })}
          onEnter={done}
        />
        <Segmented
          label="AM or PM"
          options={PERIODS}
          value={parts.period}
          onChange={(period) => set({ period })}
          className="ml-1.5"
        />
      </div>

      {!allowed && (
        <p role="alert" className="mt-2 text-center text-xs text-app-danger">
          This time has already passed.
        </p>
      )}

      <Button size={sheet ? "md" : "sm"} className="mt-2 w-full" onClick={done} disabled={!allowed}>
        Done
      </Button>
    </div>
  );
};

export default TimePanel;
