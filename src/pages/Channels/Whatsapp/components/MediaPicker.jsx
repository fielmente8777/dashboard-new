import { Film, ImagePlus, X } from "lucide-react";
import { useEffect, useMemo } from "react";
import { useToast } from "../../../../context/ToastContext";
import Icon from "../../../../components/ui/Icon";
import { MEDIA_RULES, mediaProblem } from "./templateUtils";

// A local file needs an object URL to show; a string is already a URL.
const useMediaUrl = (file) => {
  const url = useMemo(
    () => (file instanceof File ? URL.createObjectURL(file) : file || null),
    [file],
  );
  useEffect(() => () => file instanceof File && URL.revokeObjectURL(url), [file, url]);
  return url;
};

// Picks one image or video for a template header or a carousel card, shows it,
// and refuses a file Meta would refuse (wrong type, too large) straight away.
// value: a File, a URL already uploaded, or null.
const MediaPicker = ({ mediaType = "IMAGE", value, onChange, compact = false, label }) => {
  const { showToast } = useToast();
  const url = useMediaUrl(value);
  const isVideo = mediaType === "VIDEO";
  const size = compact ? "h-32 w-full" : "h-40 max-w-xs";

  const pick = (e) => {
    const file = e.target.files?.[0] || null;
    e.target.value = ""; // the same file can be picked again after removing it
    if (!file) return;
    const problem = mediaProblem(mediaType, file, isVideo ? "The video" : "The image");
    if (problem) {
      showToast({ message: problem, type: "error" });
      return;
    }
    onChange(file);
  };

  if (url) {
    return (
      <div className={`relative ${compact ? "w-full" : "w-fit"}`}>
        {isVideo ? (
          <video src={url} controls muted playsInline className={`${size} rounded-lg border border-app-border! bg-black object-cover`} />
        ) : (
          <img src={url} alt={label || "Header"} className={`${size} rounded-lg border border-app-border! object-cover`} />
        )}
        <button
          type="button"
          aria-label={isVideo ? "Remove video" : "Remove image"}
          onClick={() => onChange(null)}
          className="absolute right-1.5 top-1.5 flex size-7 items-center justify-center rounded-full bg-black/60 text-white hover:bg-black/80"
        >
          <Icon icon={X} size="sm" />
        </button>
      </div>
    );
  }

  return (
    <label
      className={`flex cursor-pointer flex-col items-center justify-center gap-2 rounded-lg border-2 border-dashed border-app-border! text-center text-sm text-app-text-muted transition hover:border-blue-500! hover:text-blue-500 ${compact ? "h-32 p-3" : "p-6"}`}
    >
      <Icon icon={isVideo ? Film : ImagePlus} size={compact ? "xl" : "2xl"} />
      {isVideo ? "Click to upload a video" : "Click to upload an image"}
      <span className="text-xs">{MEDIA_RULES[mediaType]?.words}</span>
      <input hidden type="file" accept={MEDIA_RULES[mediaType]?.accept} onChange={pick} aria-label={label} />
    </label>
  );
};

export default MediaPicker;
