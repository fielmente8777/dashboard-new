import { ChevronDown } from "lucide-react";
import { useCallback, useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import Icon from "../ui/Icon";

/** Message actions, opened as described in useMessageActions.js. */
const itemClass = "block w-full text-left transition-colors hover:bg-app-surface-secondary";

const MessageActions = ({ mode, setMode, items }) => {
  const ref = useRef(null);
  const close = useCallback(() => setMode(null), [setMode]);
  const shown = items.filter(Boolean);

  // the small menu closes on a click anywhere else or Escape
  useEffect(() => {
    if (!mode) return undefined;
    const outside = (e) => {
      if (mode === "menu" && !ref.current?.contains(e.target)) close();
    };
    const esc = (e) => e.key === "Escape" && close();
    document.addEventListener("mousedown", outside);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("mousedown", outside);
      document.removeEventListener("keydown", esc);
    };
  }, [mode, close]);

  const run = (item) => {
    close();
    item.onClick();
  };

  return (
    <>
      {/* Computer only: touch screens never show the arrow, so it can't cover the message. */}
      <div ref={ref} className="absolute right-1 top-1 z-10 hidden pointer-fine:block">
        <button
          type="button"
          aria-label="Message options"
          aria-expanded={mode === "menu"}
          onClick={() => setMode(mode === "menu" ? null : "menu")}
          className={`flex size-6 items-center justify-center rounded-full bg-app-surface/90 text-app-text-muted shadow-sm transition-opacity hover:text-app-text focus-visible:opacity-100 ${
            mode === "menu" ? "opacity-100" : "opacity-0 group-hover:opacity-100"
          }`}
        >
          <Icon icon={ChevronDown} />
        </button>

        {mode === "menu" && (
          <div role="menu" className="anim-menu absolute right-0 mt-1 w-36 overflow-hidden rounded-lg border border-app-border! bg-app-surface shadow-lg">
            {shown.map((item) => (
              <button
                key={item.label}
                type="button"
                role="menuitem"
                className={`${itemClass} px-3 py-2 text-sm ${item.danger ? "text-red-500" : "text-app-text"}`}
                onClick={() => run(item)}
              >
                {item.label}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Touch: WhatsApp-style action sheet from the bottom of the screen. */}
      {mode === "sheet" &&
        createPortal(
          <div className="fixed inset-0 z-10000 flex items-end" role="dialog" aria-label="Message options">
            <button type="button" aria-label="Close" className="anim-fade absolute inset-0 bg-black/40" onClick={close} />
            <div className="anim-sheet relative w-full rounded-t-2xl bg-app-surface pb-[max(0.5rem,env(safe-area-inset-bottom))] shadow-2xl">
              <div className="mx-auto mb-1 mt-2.5 h-1 w-10 rounded-full bg-app-border" />
              {shown.map((item) => (
                <button
                  key={item.label}
                  type="button"
                  className={`${itemClass} px-5 py-3.5 text-base ${item.danger ? "text-red-500" : "text-app-text"}`}
                  onClick={() => run(item)}
                >
                  {item.label}
                </button>
              ))}
              <button type="button" className={`${itemClass} border-t border-app-border! px-5 py-3.5 text-base font-medium text-app-text-muted`} onClick={close}>
                Cancel
              </button>
            </div>
          </div>,
          document.body,
        )}
    </>
  );
};

export default MessageActions;
