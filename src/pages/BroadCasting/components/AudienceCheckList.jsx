import { Check, Minus } from "lucide-react";
import { formatNumber } from "../broadcastUtils";

/** A square tick box: on, off, or "some" (a dash, for "some of the list"). */
export const TickBox = ({ state }) => (
  <span
    aria-hidden
    className={`flex size-4 shrink-0 items-center justify-center rounded border transition ${
      state === "off" ? "border-app-border! bg-app-surface" : "border-emerald-600! bg-emerald-600 text-white"
    }`}
  >
    {state === "on" && <Check className="size-3" strokeWidth={3} />}
    {state === "some" && <Minus className="size-3" strokeWidth={3} />}
  </span>
);

/**
 * The options of one audience as a list of tick boxes, so it is plain what goes and what not.
 * An "All …" row on top ticks or clears every option; each option has its own box and count.
 *
 * `emptyMeansAll`: the saved selection is empty when every option is ticked (lead sources and
 * trade categories: "all", also the ones that come later). Unticking the last option then calls
 * `onNone` (the whole audience is switched off) instead of saving an empty list, which would
 * mean "all" again. Without it (groups) the selection is just the ticked options.
 */
export function AudienceCheckList({ allLabel, items, selected, onChange, emptyMeansAll = false, onNone }) {
  const values = items.map((item) => item.value);
  const isOn = (value) => (emptyMeansAll && !selected.length) || selected.includes(value);
  const onCount = values.filter(isOn).length;
  const allState = onCount === values.length && values.length ? "on" : onCount ? "some" : "off";

  const save = (next) => {
    if (emptyMeansAll && next.length === values.length) return onChange([]);
    if (emptyMeansAll && !next.length) return onNone?.();
    onChange(next);
  };
  const toggle = (value) => {
    const now = values.filter(isOn);
    save(now.includes(value) ? now.filter((v) => v !== value) : [...now, value]);
  };
  const toggleAll = () => (allState === "on" ? save([]) : save(values));

  return (
    <div className="space-y-2">
      <button
        type="button"
        role="checkbox"
        aria-checked={allState === "on" ? true : allState === "some" ? "mixed" : false}
        onClick={toggleAll}
        className="flex w-full items-center gap-2.5 rounded-lg px-2 py-1.5 text-left text-sm hover:bg-app-surface-secondary"
      >
        <TickBox state={allState} />
        <span className="flex-1 font-medium text-app-text">{allLabel}</span>
        <span className="text-xs text-app-text-muted">
          {onCount} of {values.length} ticked
        </span>
      </button>
      <div className="grid gap-1.5 sm:grid-cols-2">
        {items.map((item) => {
          const on = isOn(item.value);
          const ItemIcon = item.icon;
          return (
            <button
              key={item.value}
              type="button"
              role="checkbox"
              aria-checked={on}
              onClick={() => toggle(item.value)}
              className={`flex items-center gap-2.5 rounded-lg border px-2.5 py-2 text-left text-sm transition ${
                on
                  ? "border-emerald-500/50! bg-emerald-500/[0.06]"
                  : "border-app-border! bg-app-surface hover:bg-app-surface-secondary"
              }`}
            >
              <TickBox state={on ? "on" : "off"} />
              {ItemIcon && (
                <ItemIcon className="size-4 shrink-0" style={{ color: item.color }} aria-hidden />
              )}
              <span className={`min-w-0 flex-1 truncate ${on ? "font-medium text-app-text" : "text-app-text-muted"}`}>
                {item.label}
              </span>
              {item.count != null && (
                <span className="shrink-0 text-xs tabular-nums text-app-text-muted">{formatNumber(item.count)}</span>
              )}
            </button>
          );
        })}
      </div>
      {onCount > 0 && onCount < values.length && (
        <p className="px-2 text-xs text-app-text-muted">
          Only the ticked ones get the message.
        </p>
      )}
    </div>
  );
}

/** One line per chosen audience, in words: "Guests & leads from Eazbot, WhatsApp". */
export function AudienceRecap({ lines }) {
  if (!lines.length) return null;
  return (
    <div className="rounded-xl border border-dashed border-app-border! px-3 py-2.5">
      <p className="mb-1 text-[11px] font-medium uppercase tracking-wide text-app-text-muted">Sending to</p>
      <ul className="space-y-0.5 text-sm text-app-text">
        {lines.map((line) => (
          <li key={line.key} className="flex items-baseline gap-2">
            <Check className="size-3.5 shrink-0 translate-y-0.5 text-emerald-600" aria-hidden />
            <span className="min-w-0 flex-1">
              <span className="font-medium">{line.title}</span>
              {line.detail && <span className="text-app-text-muted"> · {line.detail}</span>}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
