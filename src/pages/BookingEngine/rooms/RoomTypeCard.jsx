import { BedDouble, Clock, Expand, ImagePlus, Images, Pencil, Trash2, Users } from "lucide-react";
import { useState } from "react";
import Button from "../../../components/ui/Button";
import Icon from "../../../components/ui/Icon";
import { roomTypeLabel } from "../constants";
import { formatMoney } from "../../../utils/currency/CurrencyConverter.js";

const money = (n) => formatMoney(Number(n || 0));
const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
// "18 Jul 2025, 1:06 pm" in the browser's time
const when = (iso) =>
  iso
    ? new Date(iso).toLocaleString("en-IN", { day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit" })
    : "";

// One room type in "All rooms". The cover opens the photo viewer (onViewPhotos); a room without
// photos, or whose cover link no longer loads, offers to add photos (onEdit).
const RoomTypeCard = ({ room, onEdit, onDelete, onViewPhotos }) => {
  const [broken, setBroken] = useState(false);
  const cover = !broken ? room.photos[0] : null;
  const shown = room.amenities.slice(0, 5);
  const more = room.amenities.length - shown.length;

  return (
    <article className="anim-lift group flex flex-col overflow-hidden rounded-2xl border border-app-border! bg-app-surface shadow-sm">
      <div className="relative aspect-16/10 overflow-hidden bg-app-surface-secondary">
        {cover ? (
          <button type="button" onClick={() => onViewPhotos(room, 0)} className="block size-full cursor-zoom-in" aria-label={`See photos of ${room.name}`}>
            <img
              src={cover}
              alt={room.name}
              loading="lazy"
              onError={() => setBroken(true)}
              className="size-full object-cover transition-transform duration-500 group-hover:scale-[1.04]"
            />
            <span className="pointer-events-none absolute inset-x-0 bottom-0 h-2/3 bg-gradient-to-t from-black/75 via-black/25 to-transparent" />
          </button>
        ) : (
          <button
            type="button"
            onClick={() => onEdit(room)}
            className="flex size-full flex-col items-center justify-center gap-1.5 bg-gradient-to-br from-app-surface-secondary to-app-surface text-app-text-faint transition-colors hover:text-blue-500"
          >
            <Icon icon={ImagePlus} size="2xl" />
            <span className="text-xs font-medium">{broken ? "Photo not loading: edit to replace it" : "No photos yet: add photos"}</span>
          </button>
        )}

        <span className="pointer-events-none absolute left-3 top-3 rounded-md bg-black/55 px-2 py-0.5 text-xs font-medium text-white backdrop-blur">
          {roomTypeLabel(room)}
        </span>
        {cover && (
          <span className="pointer-events-none absolute right-3 top-3 inline-flex items-center gap-1 rounded-md bg-black/55 px-2 py-0.5 text-xs font-medium text-white backdrop-blur">
            <Icon icon={room.photos.length > 1 ? Images : Expand} size="sm" />
            {room.photos.length}
          </span>
        )}
        {cover && (
          <div className="pointer-events-none absolute inset-x-0 bottom-0 p-4 text-white">
            <h3 className="truncate text-lg font-semibold drop-shadow">{room.name}</h3>
            {room.subheading && <p className="line-clamp-1 text-sm text-white/85">{room.subheading}</p>}
          </div>
        )}
      </div>

      <div className="flex flex-1 flex-col gap-3 p-4">
        {!cover && (
          <div className="min-w-0">
            <h3 className="truncate text-lg font-semibold text-app-text">{room.name}</h3>
            {room.subheading && <p className="line-clamp-1 text-sm text-app-text-muted">{room.subheading}</p>}
          </div>
        )}

        <div className="flex flex-wrap gap-2 text-xs">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-app-surface-secondary px-2.5 py-1 text-app-text-muted">
            <Icon icon={Users} size="sm" />
            {plural(room.adults, "adult")}
            {room.children > 0 && ` · ${plural(room.children, "child", "children")}`}
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-app-surface-secondary px-2.5 py-1 text-app-text-muted">
            <Icon icon={BedDouble} size="sm" />
            {plural(room.units, "room")}
          </span>
        </div>

        {shown.length > 0 ? (
          <p className="line-clamp-2 text-xs leading-relaxed text-app-text-muted">
            {shown.join(" · ")}
            {more > 0 && <span className="text-app-text-faint"> · +{more} more</span>}
          </p>
        ) : (
          <p className="text-xs text-app-text-faint">No amenities added yet</p>
        )}

        <p
          className="inline-flex items-center gap-1.5 text-[11px] text-app-text-faint"
          title={[room.createdBy && `Added by ${room.createdBy}`, room.updatedBy && `Last changed by ${room.updatedBy}`].filter(Boolean).join(" · ")}
        >
          <Icon icon={Clock} size="xs" />
          Added {when(room.createdAt)}
          {room.updatedAt && ` · changed ${when(room.updatedAt)}`}
        </p>

        <div className="mt-auto flex items-center justify-between gap-2 border-t border-app-border! pt-3">
          <p className="text-xl font-bold text-app-text">
            {money(room.price)}
            <span className="text-xs font-normal text-app-text-muted"> / night</span>
          </p>
          <div className="flex gap-1.5">
            <Button variant="ghost" size="sm" icon={Trash2} onClick={() => onDelete(room)} aria-label={`Delete ${room.name}`} />
            <Button variant="secondary" size="sm" icon={Pencil} onClick={() => onEdit(room)}>
              Edit
            </Button>
          </div>
        </div>
      </div>
    </article>
  );
};

export default RoomTypeCard;
