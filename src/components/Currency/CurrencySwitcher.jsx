import { Check, ChevronDown, Coins } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useCurrency } from "../../hooks/useCurrency";
import { CURRENCIES } from "../../utils/currency/CurrencyConverter.js";

// "Show prices in": the currency every price in the dashboard is shown in.
// One choice for the whole dashboard (kept on this browser): the button in the top
// bar and the small one on pages with prices change the same setting.
//
//   variant="bar"   the top bar: icon + code
//   variant="page"  next to a page's buttons: "₹ INR ▾" with a border
export default function CurrencySwitcher({ variant = "page", className = "" }) {
  const { code, info, setCode, rateLine } = useCurrency();
  const [open, setOpen] = useState(false);
  const wrapRef = useRef(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e) => {
      if (!wrapRef.current?.contains(e.target)) setOpen(false);
    };
    const onKey = (e) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const pick = (next) => {
    setCode(next);
    setOpen(false);
  };

  const button =
    variant === "bar"
      ? "flex h-9 items-center gap-1 rounded-lg px-2 text-sm font-medium text-app-text-muted transition-colors hover:bg-app-surface-secondary hover:text-app-text"
      : "flex h-9 items-center gap-1.5 rounded-lg border border-app-border! bg-app-surface px-2.5 text-sm font-medium text-app-text transition hover:bg-app-surface-secondary";

  return (
    <div ref={wrapRef} className={`relative ${className}`}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={`Prices shown in ${info.name}. Change currency`}
        title="Show prices in another currency"
        className={button}
      >
        {variant === "bar" ? <Coins className="size-4" aria-hidden /> : <span aria-hidden>{info.symbol}</span>}
        <span>{code}</span>
        <ChevronDown className="size-3.5 opacity-70" aria-hidden />
      </button>

      {open && (
        <div className="absolute right-0 z-50 mt-1.5 w-64 overflow-hidden rounded-xl border border-app-border! bg-app-surface shadow-lg">
          <div className="border-b border-app-border! px-3 py-2">
            <p className="text-xs font-semibold uppercase tracking-wide text-app-text-muted">Show prices in</p>
            <p className="mt-0.5 text-xs text-app-text-muted">
              Prices are saved in rupees and converted at today&apos;s rate. What guests pay does not change.
            </p>
          </div>
          <ul role="listbox" aria-label="Currency" className="max-h-72 overflow-y-auto py-1">
            {CURRENCIES.map((c) => (
              <li key={c.code}>
                <button
                  type="button"
                  role="option"
                  aria-selected={c.code === code}
                  onClick={() => pick(c.code)}
                  className="flex w-full items-center gap-2 px-3 py-1.5 text-left text-sm text-app-text hover:bg-app-surface-secondary"
                >
                  <span className="w-9 shrink-0 font-medium">{c.code}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate">{c.name}</span>
                    {c.code !== "INR" && <span className="block text-xs text-app-text-muted">{rateLine(c.code)}</span>}
                  </span>
                  {c.code === code && <Check className="size-4 shrink-0 text-primary" aria-hidden />}
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
