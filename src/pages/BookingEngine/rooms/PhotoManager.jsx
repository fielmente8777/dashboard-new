import { AlertCircle, ArrowLeft, ArrowRight, ImageOff, ImagePlus, Loader2, Star, Trash2, X } from "lucide-react";
import { useRef, useState } from "react";
import Icon from "../../../components/ui/Icon";
import { useUploadRoomPhotoMutation } from "../../../redux/api/roomsApi";
import { getApiErrorMessage } from "../../../redux/api/baseApi";
import { ACCEPTED_PHOTO_TYPES, compressPhoto } from "../../../utils/imageCompress";
import { MAX_PHOTOS, newPhotoKey } from "./photoItems";


const iconButton =
  "flex size-7 items-center justify-center rounded-md bg-black/55 text-white transition-colors hover:bg-black/75 disabled:opacity-40";

// The room's photos: add several at once (shrunk in the browser, then uploaded to gian-new one by
// one), see each upload, set the cover (the first photo), move them, remove them.
// `items` / onChange(items) are owned by the editor so Save knows when uploads are done.
// onView(i): open the i-th saved photo large (PhotoViewer)
const PhotoManager = ({ hid, items, onChange, onView }) => {
  const inputRef = useRef(null);
  const [dragging, setDragging] = useState(false);
  const [uploadPhoto] = useUploadRoomPhotoMutation();

  const update = (key, patch) => onChange((list) => list.map((p) => (p.key === key ? { ...p, ...patch } : p)));

  const addFiles = async (fileList) => {
    const room = MAX_PHOTOS - items.length;
    const files = Array.from(fileList || []).slice(0, Math.max(0, room));
    if (files.length === 0) return;
    const added = files.map((file) => ({ key: newPhotoKey(), url: URL.createObjectURL(file), status: "uploading", file }));
    onChange((list) => [...list, ...added]);

    for (const item of added) {
      try {
        const small = await compressPhoto(item.file);
        const uploaded = await uploadPhoto({ hid, file: small }).unwrap();
        URL.revokeObjectURL(item.url);
        update(item.key, { url: uploaded.url, status: "ready", file: undefined, error: undefined });
      } catch (error) {
        update(item.key, { status: "error", error: error?.message || getApiErrorMessage(error, "Upload failed") });
      }
    }
  };

  const move = (index, by) =>
    onChange((list) => {
      const next = [...list];
      const [item] = next.splice(index, 1);
      next.splice(Math.max(0, Math.min(next.length, index + by)), 0, item);
      return next;
    });

  const remove = (key) =>
    onChange((list) => {
      const item = list.find((p) => p.key === key);
      if (item?.url?.startsWith("blob:")) URL.revokeObjectURL(item.url);
      return list.filter((p) => p.key !== key);
    });

  // saved links that no longer load (e.g. their S3 file was deleted): marked, and removable in one go
  const markBroken = (key) => update(key, { broken: true });
  const brokenCount = items.filter((p) => p.broken).length;
  const removeBroken = () => onChange((list) => list.filter((p) => !p.broken));

  return (
    <div className="space-y-3">
      {brokenCount > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-red-500/40! bg-red-500/10 px-3 py-2 text-sm">
          <span className="inline-flex items-center gap-2 text-app-text">
            <Icon icon={ImageOff} size="sm" className="text-red-500" />
            {brokenCount} photo{brokenCount === 1 ? "" : "s"} no longer load{brokenCount === 1 ? "s" : ""} (the file was removed). Remove {brokenCount === 1 ? "it" : "them"} and upload new ones.
          </span>
          <button
            type="button"
            onClick={removeBroken}
            className="inline-flex items-center gap-1.5 rounded-md bg-red-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-red-500"
          >
            <Icon icon={Trash2} size="sm" />
            Remove broken photos
          </button>
        </div>
      )}

      {items.length > 0 && (
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {items.map((photo, index) => (
            <li
              key={photo.key}
              className={`group relative aspect-[4/3] overflow-hidden rounded-lg border bg-app-surface-secondary ${
                index === 0 ? "border-ternary! ring-2 ring-ternary/40" : "border-app-border!"
              }`}
            >
              {photo.status === "ready" && onView ? (
                <button
                  type="button"
                  className="block size-full cursor-zoom-in"
                  onClick={() => onView(items.slice(0, index).filter((p) => p.status === "ready").length)}
                  aria-label="View photo"
                >
                  <img src={photo.url} alt="" className="size-full object-cover" onError={() => markBroken(photo.key)} />
                </button>
              ) : (
                <img
                  src={photo.url}
                  alt=""
                  className="size-full object-cover"
                  onError={() => photo.status === "ready" && markBroken(photo.key)}
                />
              )}

              {photo.broken && (
                <span className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center gap-1 bg-red-950/75 p-2 text-center text-xs font-medium text-white">
                  <Icon icon={ImageOff} />
                  Link broken
                </span>
              )}

              {photo.status === "uploading" && (
                <span className="absolute inset-0 flex items-center justify-center bg-black/45 text-white">
                  <Icon icon={Loader2} className="animate-spin" />
                </span>
              )}
              {photo.status === "error" && (
                <span className="absolute inset-0 flex flex-col items-center justify-center gap-1 bg-red-950/70 p-2 text-center text-xs text-white">
                  <Icon icon={AlertCircle} />
                  {photo.error || "Upload failed"}
                </span>
              )}

              {index === 0 && photo.status === "ready" && (
                <span className="absolute left-1.5 top-1.5 inline-flex items-center gap-1 rounded-md bg-ternary px-1.5 py-0.5 text-[11px] font-semibold text-white">
                  <Icon icon={Star} size="sm" /> Cover
                </span>
              )}

              <div className="absolute right-1.5 top-1.5 flex gap-1">
                <button type="button" className={iconButton} onClick={() => remove(photo.key)} aria-label="Remove photo">
                  <Icon icon={X} size="sm" />
                </button>
              </div>

              {photo.status === "ready" && (
                <div className="absolute inset-x-1.5 bottom-1.5 flex justify-between gap-1 opacity-0 transition-opacity group-hover:opacity-100 focus-within:opacity-100">
                  <button type="button" className={iconButton} onClick={() => move(index, -1)} disabled={index === 0} aria-label="Move left">
                    <Icon icon={ArrowLeft} size="sm" />
                  </button>
                  {index !== 0 && (
                    <button
                      type="button"
                      className="rounded-md bg-black/55 px-2 text-[11px] font-medium text-white hover:bg-black/75"
                      onClick={() => move(index, -index)}
                    >
                      Make cover
                    </button>
                  )}
                  <button
                    type="button"
                    className={iconButton}
                    onClick={() => move(index, 1)}
                    disabled={index === items.length - 1}
                    aria-label="Move right"
                  >
                    <Icon icon={ArrowRight} size="sm" />
                  </button>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}

      {items.length < MAX_PHOTOS && (
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          onDragOver={(e) => {
            e.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragging(false);
            addFiles(e.dataTransfer.files);
          }}
          className={`flex w-full flex-col items-center justify-center gap-1.5 rounded-xl border-2 border-dashed px-4 py-6 text-center transition-colors ${
            dragging ? "border-blue-500! bg-blue-500/5" : "border-app-border! hover:border-blue-500!"
          }`}
        >
          <Icon icon={ImagePlus} size="xl" className="text-app-text-faint" />
          <span className="text-sm font-medium text-app-text">Add photos</span>
          <span className="text-xs text-app-text-muted">
            Drop or choose JPEG, PNG or WebP · up to {MAX_PHOTOS} · the first one is the cover
          </span>
        </button>
      )}
      <input
        ref={inputRef}
        type="file"
        accept={ACCEPTED_PHOTO_TYPES.join(",")}
        multiple
        hidden
        onChange={(e) => {
          addFiles(e.target.files);
          e.target.value = "";
        }}
      />
    </div>
  );
};

export default PhotoManager;
