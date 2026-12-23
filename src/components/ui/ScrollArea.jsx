import { ChevronLeft, ChevronRight } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import Icon from "./Icon";

const EDGE = 2; // px of slack so rounding never leaves a fade on

// A row that scrolls sideways, with its own scroller instead of the browser's
// (phones and webviews hide theirs until you swipe, so nobody knew there was
// more): soft fades on the side that has more, optional ‹ › buttons, and an
// optional thin track with a thumb you can drag or click. Nothing shows when
// everything fits.
//   arrows: ‹ › buttons at the sides (good for a row of tabs or chips)
//   track:  a slim bar underneath (good for wide tables)
//   fadeClassName: the colour the fades blend into, e.g. "from-app-surface"
//   rounded: the scroller has rounded-xl corners (the fades follow them)
const ScrollArea = ({
  children,
  className = "",
  innerClassName = "",
  arrows = false,
  track = false,
  fadeClassName = "from-app-surface",
  label = "More",
  rounded = false,
}) => {
  const scrollerRef = useRef(null);
  const railRef = useRef(null);
  const drag = useRef(null);
  const [view, setView] = useState({ left: false, right: false, size: 1, at: 0 });

  const measure = useCallback(() => {
    const el = scrollerRef.current;
    if (!el) return;
    const max = el.scrollWidth - el.clientWidth;
    const next = {
      left: el.scrollLeft > EDGE,
      right: el.scrollLeft < max - EDGE,
      size: el.scrollWidth ? el.clientWidth / el.scrollWidth : 1,
      at: max > 0 ? el.scrollLeft / max : 0,
    };
    setView((old) =>
      old.left === next.left && old.right === next.right && old.size === next.size && old.at === next.at
        ? old
        : next,
    );
  }, []);

  useEffect(() => {
    const el = scrollerRef.current;
    if (!el) return undefined;
    measure();
    el.addEventListener("scroll", measure, { passive: true });
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    // the content, and its items: a row of tabs keeps its own width when a
    // late web font makes the tabs inside it wider
    const content = el.firstElementChild;
    if (content) {
      observer.observe(content);
      for (const item of content.children) observer.observe(item);
    }
    return () => {
      el.removeEventListener("scroll", measure);
      observer.disconnect();
    };
  }, [measure]);

  // content that changes width without resizing (rows loaded, tabs renamed)
  useEffect(measure);

  const step = (direction) => {
    const el = scrollerRef.current;
    el?.scrollBy({ left: direction * Math.max(120, el.clientWidth * 0.7), behavior: "smooth" });
  };

  // the track: drag the thumb, or click the rail to jump there
  const moveTo = (clientX) => {
    const el = scrollerRef.current;
    const rail = railRef.current?.getBoundingClientRect();
    if (!el || !rail) return;
    const thumb = rail.width * view.size;
    const ratio = (clientX - rail.left - (drag.current?.grab ?? thumb / 2)) / (rail.width - thumb || 1);
    el.scrollLeft = Math.min(1, Math.max(0, ratio)) * (el.scrollWidth - el.clientWidth);
  };
  const onRailDown = (e) => {
    const rail = railRef.current?.getBoundingClientRect();
    if (!rail) return;
    const thumbLeft = rail.left + view.at * rail.width * (1 - view.size);
    const thumbWidth = rail.width * view.size;
    const onThumb = e.clientX >= thumbLeft && e.clientX <= thumbLeft + thumbWidth;
    drag.current = { grab: onThumb ? e.clientX - thumbLeft : thumbWidth / 2 };
    e.currentTarget.setPointerCapture(e.pointerId);
    moveTo(e.clientX);
  };
  const onRailMove = (e) => drag.current && moveTo(e.clientX);
  const onRailUp = () => {
    drag.current = null;
  };

  const overflows = view.left || view.right;
  const fade = `pointer-events-none absolute inset-y-0 z-10 w-8 to-transparent transition-opacity ${fadeClassName}`;
  const button =
    "absolute top-1/2 z-20 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-full border border-app-border! bg-app-surface text-app-text-muted shadow-sm transition hover:text-app-text focus-visible:outline-2 focus-visible:outline-app-focus";

  return (
    <div className={`relative min-w-0 ${className}`}>
      <div className="relative">
        <div ref={scrollerRef} className={`scrollbar-hidden overflow-x-auto overscroll-x-contain ${arrows ? "scroll-px-10" : ""} ${innerClassName}`}>
          {children}
        </div>

        <div aria-hidden className={`${fade} left-0 bg-linear-to-r ${rounded ? "inset-y-px left-px rounded-l-xl" : ""} ${view.left ? "opacity-100" : "opacity-0"}`} />
        <div aria-hidden className={`${fade} right-0 bg-linear-to-l ${rounded ? "inset-y-px right-px rounded-r-xl" : ""} ${view.right ? "opacity-100" : "opacity-0"}`} />

        {arrows && view.left && (
          <button type="button" aria-label={`${label}: scroll left`} onClick={() => step(-1)} className={`${button} left-0`}>
            <Icon icon={ChevronLeft} size="sm" />
          </button>
        )}
        {arrows && view.right && (
          <button type="button" aria-label={`${label}: scroll right`} onClick={() => step(1)} className={`${button} right-0`}>
            <Icon icon={ChevronRight} size="sm" />
          </button>
        )}
      </div>

      {track && overflows && (
        <div
          ref={railRef}
          aria-hidden
          onPointerDown={onRailDown}
          onPointerMove={onRailMove}
          onPointerUp={onRailUp}
          onPointerCancel={onRailUp}
          className="group mx-1 mt-2 flex h-3 cursor-pointer touch-none items-center"
        >
          <div className="relative h-1.5 w-full rounded-full bg-app-text-faint/20 transition-[height] group-hover:h-2">
            <div
              className="absolute inset-y-0 rounded-full bg-app-text-faint/70 transition-colors group-hover:bg-app-text-muted"
              style={{
                width: `${view.size * 100}%`,
                left: `${view.at * (1 - view.size) * 100}%`,
              }}
            />
          </div>
        </div>
      )}
    </div>
  );
};

export default ScrollArea;
