import { useCallback, useEffect, useRef, useState } from "react";

// How long a finger rests on a message before its actions open (WhatsApp is about this).
const HOLD_MS = 450;
// A finger that moves more than this is scrolling, not holding.
const MOVE_PX = 10;

/**
 * The actions of one chat message (Copy, Delete, React…), opened like WhatsApp:
 *
 * - Phone / tablet (touch): nothing sits on the bubble. Press and hold the message, and an
 *   action sheet slides up from the bottom of the screen; tap outside or Cancel to close.
 * - Computer (mouse): a small arrow appears in the bubble's corner only while hovering, and
 *   right-click opens the same menu. Both show a small menu under the arrow.
 *
 * Use: const actions = useMessageActions();  spread `actions.bindBubble` on the bubble
 * (it must have the `group relative` classes), and put <MessageActions {...actions} items=[…] />
 * inside it. `actions.open` is true while the menu is shown (to highlight the bubble).
 */
export default function useMessageActions({ disabled = false } = {}) {
  // null = closed; "menu" = little menu under the arrow; "sheet" = bottom sheet (touch)
  const [mode, setMode] = useState(null);
  const hold = useRef({ timer: null, x: 0, y: 0, fired: false });

  const cancelHold = useCallback(() => {
    clearTimeout(hold.current.timer);
    hold.current.timer = null;
  }, []);

  useEffect(() => cancelHold, [cancelHold]);

  const bindBubble = disabled
    ? {}
    : {
        onTouchStart: (e) => {
          const t = e.touches[0];
          hold.current = { timer: null, x: t.clientX, y: t.clientY, fired: false };
          hold.current.timer = setTimeout(() => {
            hold.current.fired = true;
            navigator.vibrate?.(15);
            setMode("sheet");
          }, HOLD_MS);
        },
        onTouchMove: (e) => {
          const t = e.touches[0];
          if (Math.abs(t.clientX - hold.current.x) > MOVE_PX || Math.abs(t.clientY - hold.current.y) > MOVE_PX) cancelHold();
        },
        onTouchEnd: (e) => {
          cancelHold();
          // the hold opened the sheet: don't also follow a link or open a photo under the finger
          if (hold.current.fired) e.preventDefault();
        },
        onTouchCancel: cancelHold,
        onContextMenu: (e) => {
          e.preventDefault();
          // a touch hold also fires contextmenu on some phones: the sheet is already open
          if (!hold.current.fired) setMode((m) => m ?? "menu");
        },
      };

  return { mode, setMode, open: mode !== null, bindBubble };
}
