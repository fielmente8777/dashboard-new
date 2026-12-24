import { useEffect, useState } from "react";

/**
 * A hotel's logo, or its first letter when it has none (or the image doesn't load).
 * The logo comes from the session (each property's website footer logo, `logoUrl`).
 * Logos are often wide wordmarks, so they sit on white (dark for a "logo-on-dark" file) and are fitted, not cropped.
 *
 * className sizes and shapes it (e.g. "size-9 rounded-md"); letterClassName colours the letter tile.
 */
const HotelAvatar = ({ name, logoUrl, className = "size-9 rounded-md", letterClassName = "bg-ternary text-white", alt }) => {
  const [broken, setBroken] = useState(false);
  // a new logo (another property) gets a fresh try
  useEffect(() => setBroken(false), [logoUrl]);

  const initial = String(name || "?").trim().charAt(0).toUpperCase() || "?";
  if (logoUrl && !broken) {
    // gian-new names a white logo made for dark websites "logo-on-dark-…": it would vanish on white
    const tile = /\/logo-on-dark-[^/]*$/.test(logoUrl) ? "bg-slate-800 ring-white/10" : "bg-white ring-black/5";
    return (
      <span className={`flex shrink-0 items-center justify-center overflow-hidden p-0.5 ring-1 ${tile} ${className}`}>
        <img
          src={logoUrl}
          alt={alt ?? (name ? `${name} logo` : "Logo")}
          className="max-h-full max-w-full object-contain"
          loading="lazy"
          referrerPolicy="no-referrer"
          onError={() => setBroken(true)}
        />
      </span>
    );
  }
  return (
    <span aria-hidden className={`flex shrink-0 items-center justify-center font-semibold ${letterClassName} ${className}`}>
      {initial}
    </span>
  );
};

export default HotelAvatar;
