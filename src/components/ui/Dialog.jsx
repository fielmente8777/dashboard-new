import { X } from "lucide-react";
import { useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { useIsPhone, useLockBodyScroll } from "../../hooks/useIsPhone";
import IconButton from "./IconButton";

// the dialogs open right now, newest last
const openDialogs = [];

const SIZES = { md: "max-w-md", lg: "max-w-3xl", wide: "max-w-5xl", xl: "max-w-6xl" };

// `sheetOnPhone` opens it from the bottom edge on a phone instead of centred.
const Dialog = ({
  open,
  title,
  // optional picture before the title (a brand mark, an icon in a circle)
  icon = null,
  description,
  onClose,
  footer,
  size = "md",
  sheetOnPhone = false,
  // keep the footer in view under the scrolling body (long forms), instead of at its end
  stickyFooter = false,
  children,
}) => {
  const isPhone = useIsPhone();
  const sheet = open && sheetOnPhone && isPhone;

  useLockBodyScroll(sheet);

  // the latest onClose, so a parent's re-render doesn't move this dialog in the stack
  const closeRef = useRef(onClose);
  useEffect(() => {
    closeRef.current = onClose;
  });

  useEffect(() => {
    if (!open) return;

    // a dialog opened over another (Send test over a new campaign): Esc closes only the top one
    const entry = {};
    openDialogs.push(entry);
    const onKeyDown = (e) => {
      if (e.key === "Escape" && openDialogs.at(-1) === entry) closeRef.current();
    };
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      openDialogs.splice(openDialogs.indexOf(entry), 1);
    };
  }, [open]);

  if (!open) return null;

  return createPortal(
    <div
      onMouseDown={onClose}
      className={`anim-fade fixed inset-0 z-[9995] flex justify-center bg-black/50 ${
        sheet ? "items-end" : "items-center p-4"
      }`}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        onMouseDown={(e) => e.stopPropagation()}
        className={`flex w-full flex-col overflow-hidden border border-app-border! bg-app-surface text-app-text shadow-xl ${
          sheet
            ? "anim-sheet max-h-[92dvh] rounded-t-2xl border-b-0"
            : `anim-pop max-h-full rounded-xl ${SIZES[size]}`
        }`}
      >
        {/* the title stays in view; only the content below it scrolls */}
        <div className="flex shrink-0 items-start justify-between gap-3 border-b border-app-border! px-5 pb-4 pt-5">
          {icon && <div className="shrink-0">{icon}</div>}
          <div className="min-w-0 flex-1">
            <h2 className="text-base font-semibold">{title}</h2>
            {description && (
              <p className="mt-1 text-sm text-app-text-muted">{description}</p>
            )}
          </div>
          <IconButton icon={X} label="Close" onClick={onClose} />
        </div>

        <div
          className={`min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 pt-4 ${
            sheet ? "pb-[max(1.25rem,env(safe-area-inset-bottom))]" : "pb-5"
          }`}
        >
          {children}

          {footer && !stickyFooter && <div className="mt-5 flex justify-end gap-2">{footer}</div>}
        </div>

        {footer && stickyFooter && (
          <div
            className={`flex shrink-0 items-center justify-end gap-2 border-t border-app-border! bg-app-surface px-5 pt-3 ${
              sheet ? "pb-[max(0.75rem,env(safe-area-inset-bottom))]" : "pb-3"
            }`}
          >
            {footer}
          </div>
        )}
      </div>
    </div>,
    document.body,
  );
};

export default Dialog;
