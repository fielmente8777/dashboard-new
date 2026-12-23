import { Check } from "lucide-react";

/**
 * The tick shown on a choice card or pill, so the picked option is plain to
 * see and not told only by its colour. Decoration only: the button around it
 * carries role="radio" / aria-checked or aria-pressed.
 *
 * type: "radio" - a round mark, for "pick one" choices
 *       "checkbox" - a square box, for "tick any" choices
 * size: "sm" (pills, 14px) or "md" (cards, 18px)
 */
const SIZES = {
  sm: { box: "size-3.5", tick: "size-2.5" },
  md: { box: "size-4.5", tick: "size-3" },
};

const ChoiceMark = ({ checked, type = "radio", size = "md", className = "" }) => {
  const s = SIZES[size] || SIZES.md;
  return (
    <span
      aria-hidden
      className={`inline-flex shrink-0 items-center justify-center border transition-colors ${s.box} ${
        type === "checkbox" ? "rounded" : "rounded-full"
      } ${
        checked
          ? "border-blue-600! bg-blue-600 text-white dark:border-blue-500! dark:bg-blue-500"
          : "border-app-text-faint/60! bg-app-surface"
      } ${className}`}
    >
      {checked && <Check className={s.tick} strokeWidth={3.5} />}
    </span>
  );
};

export default ChoiceMark;
