import { ChevronLeft, ChevronRight, Download, ExternalLink, FileText, X } from "lucide-react";
import { useEffect, useMemo } from "react";
import { createPortal } from "react-dom";
import Button from "../../../../components/ui/Button";
import Icon from "../../../../components/ui/Icon";
import IconButton from "../../../../components/ui/IconButton";

const isPdf = (item) =>
  item.mimeType === "application/pdf" || /\.pdf(\?|$)/i.test(item.name || item.url || "");

// A link the browser can open: the saved URL, or a local one for a file not uploaded yet.
const useSource = (item) => {
  const file = item?.file;
  const local = useMemo(() => (file ? URL.createObjectURL(file) : null), [file]);
  useEffect(() => () => local && URL.revokeObjectURL(local), [local]);
  return local || item?.url || "";
};

// Full-size view of quick reply attachments: photos, videos and documents.
// items: [{ id, kind: "image" | "video" | "document", name, url?, file?, mimeType? }]
// It sits above any open dialog, and Escape closes only this view.
const MediaViewer = ({ items, index, onIndex, onClose }) => {
  const item = items[index];
  const src = useSource(item);
  const many = items.length > 1;

  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key === "Escape") onClose();
      else if (e.key === "ArrowLeft" && many) onIndex((index - 1 + items.length) % items.length);
      else if (e.key === "ArrowRight" && many) onIndex((index + 1) % items.length);
      else return;
      // keep the dialog underneath open
      e.stopImmediatePropagation();
      e.preventDefault();
    };
    window.addEventListener("keydown", onKeyDown, true);
    return () => window.removeEventListener("keydown", onKeyDown, true);
  }, [index, items.length, many, onClose, onIndex]);

  if (!item) return null;

  const step = (by) => onIndex((index + by + items.length) % items.length);

  return createPortal(
    <div
      onMouseDown={onClose}
      className="anim-fade fixed inset-0 z-[9998] flex flex-col bg-black/85 p-3 sm:p-6"
    >
      <div
        className="mx-auto flex w-full max-w-5xl items-center gap-3 pb-3 text-white"
        onMouseDown={(e) => e.stopPropagation()}
      >
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-medium">{item.name}</p>
          <p className="text-xs text-white/60">
            {many ? `${index + 1} of ${items.length} Ã‚Â· ` : ""}
            {item.file ? "Not saved yet" : "Uploaded"}
          </p>
        </div>
        {src && (
          <a
            href={src}
            target="_blank"
            rel="noreferrer"
            download={item.file ? item.name : undefined}
            className="flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm text-white/90 hover:bg-white/10"
          >
            <Icon icon={item.file ? Download : ExternalLink} size="sm" />
            <span className="hidden sm:inline">{item.file ? "Download" : "Open in new tab"}</span>
          </a>
        )}
        <IconButton icon={X} label="Close" onClick={onClose} className="text-white! hover:bg-white/10!" />
      </div>

      <div className="relative flex min-h-0 flex-1 items-center justify-center">
        {many && (
          <button
            type="button"
            aria-label="Previous"
            onMouseDown={(e) => e.stopPropagation()}
            onClick={() => step(-1)}
            className="absolute left-0 z-10 flex size-10 items-center justify-center rounded-full bg-white/10 text-white hover:bg-white/20 sm:left-2"
          >
            <Icon icon={ChevronLeft} />
          </button>
        )}

        <div className="flex max-h-full max-w-full items-center justify-center" onMouseDown={(e) => e.stopPropagation()}>
          {item.kind === "image" && (
            <img src={src} alt={item.name} className="max-h-[80dvh] max-w-full rounded-lg object-contain" />
          )}
          {item.kind === "video" && (
            <video key={src} src={src} controls autoPlay className="max-h-[80dvh] max-w-full rounded-lg bg-black" />
          )}
          {item.kind === "document" &&
            (isPdf(item) ? (
              <iframe
                key={src}
                src={src}
                title={item.name}
                className="h-[80dvh] w-[min(56rem,90vw)] rounded-lg bg-white"
              />
            ) : (
              <div className="flex flex-col items-center gap-3 rounded-xl bg-app-surface px-8 py-10 text-center text-app-text">
                <Icon icon={FileText} size={40} tone="faint" />
                <p className="max-w-72 break-words text-sm font-medium">{item.name}</p>
                <p className="text-xs text-app-text-muted">This file type canÃ¢â‚¬â„¢t be shown here. Open it to check it.</p>
                {src && (
                  <a href={src} target="_blank" rel="noreferrer" download={item.file ? item.name : undefined}>
                    <Button size="sm" icon={item.file ? Download : ExternalLink}>
                      {item.file ? "Download" : "Open file"}
                    </Button>
                  </a>
                )}
              </div>
            ))}
        </div>

        {many && (
          <button
            type="button"
            aria-label="Next"
            onMouseDown={(e) => e.stopPropagation()}
            onClick={() => step(1)}
            className="absolute right-0 z-10 flex size-10 items-center justify-center rounded-full bg-white/10 text-white hover:bg-white/20 sm:right-2"
          >
            <Icon icon={ChevronRight} />
          </button>
        )}
      </div>
    </div>,
    document.body,
  );
};

export default MediaViewer;
