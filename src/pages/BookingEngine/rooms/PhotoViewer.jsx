import { ChevronLeft, ChevronRight, X } from "lucide-react";
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import Icon from "../../../components/ui/Icon";
import CopyUrl from "../../KnowledgeBase/components/CopyUrl";

// Full-screen photo viewer: arrows (or ← →) between photos, thumbnails, Esc or a click outside
// closes. `photos` are links; `start` is the photo to open on.
const PhotoViewer = ({ photos = [], start = 0, title, onClose }) => {
  const [index, setIndex] = useState(start);
  const count = photos.length;
  const go = (by) => setIndex((i) => (i + by + count) % count);

  useEffect(() => setIndex(start), [start]);
  useEffect(() => {
    const onKey = (e) => {
      if (e.key === "Escape") onClose();
      if (e.key === "ArrowRight") setIndex((i) => (i + 1) % count);
      if (e.key === "ArrowLeft") setIndex((i) => (i - 1 + count) % count);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [count, onClose]);

  if (count === 0) return null;
  const arrow =
    "absolute top-1/2 flex size-11 -translate-y-1/2 items-center justify-center rounded-full bg-white/10 text-white backdrop-blur transition-colors hover:bg-white/25";

  return createPortal(
    <div className="anim-fade fixed inset-0 z-[10000] flex flex-col bg-black/90" onMouseDown={onClose} role="dialog" aria-modal="true" aria-label={title || "Photos"}>
      <div className="flex shrink-0 items-center justify-between gap-3 px-4 py-3 text-white" onMouseDown={(e) => e.stopPropagation()}>
        <div className="flex min-w-0 flex-1 items-center gap-4">
          <p className="shrink-0 text-sm font-medium">
            {title && <span>{title} · </span>}
            <span className="text-white/70">
              {index + 1} / {count}
            </span>
          </p>
          {/* the photo's link, to paste on the website or anywhere */}
          <CopyUrl url={photos[index]} tone="dark" className="max-w-md flex-1" />
        </div>
        <button type="button" onClick={onClose} className="flex size-9 items-center justify-center rounded-full hover:bg-white/15" aria-label="Close">
          <Icon icon={X} />
        </button>
      </div>

      <div className="relative flex min-h-0 flex-1 items-center justify-center px-4 sm:px-16">
        <img
          src={photos[index]}
          alt={`${title || "Photo"} ${index + 1}`}
          onMouseDown={(e) => e.stopPropagation()}
          className="max-h-full max-w-full rounded-lg object-contain shadow-2xl"
        />
        {count > 1 && (
          <>
            <button type="button" className={`${arrow} left-3 sm:left-6`} onMouseDown={(e) => e.stopPropagation()} onClick={() => go(-1)} aria-label="Previous photo">
              <Icon icon={ChevronLeft} size="lg" />
            </button>
            <button type="button" className={`${arrow} right-3 sm:right-6`} onMouseDown={(e) => e.stopPropagation()} onClick={() => go(1)} aria-label="Next photo">
              <Icon icon={ChevronRight} size="lg" />
            </button>
          </>
        )}
      </div>

      {count > 1 && (
        <div className="scrollbar-hidden flex shrink-0 justify-center gap-2 overflow-x-auto px-4 py-3" onMouseDown={(e) => e.stopPropagation()}>
          {photos.map((url, i) => (
            <button
              key={`${url}-${i}`}
              type="button"
              onClick={() => setIndex(i)}
              className={`h-14 w-20 shrink-0 overflow-hidden rounded-md ring-2 transition ${i === index ? "ring-white" : "opacity-60 ring-transparent hover:opacity-100"}`}
              aria-label={`Photo ${i + 1}`}
            >
              <img src={url} alt="" className="size-full object-cover" />
            </button>
          ))}
        </div>
      )}
    </div>,
    document.body,
  );
};

export default PhotoViewer;
