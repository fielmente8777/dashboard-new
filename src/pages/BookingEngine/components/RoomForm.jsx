import { BedDouble, Check, ImageIcon, Minus, Plus, Save, Users } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import Button from "../../../components/ui/Button";
import Card from "../../../components/ui/Card";
import { Field, Input, Select, Textarea } from "../../../components/ui/Field";
import Icon from "../../../components/ui/Icon";
import { useConfirm } from "../../../context/ConfirmContext";
import { useApiAction } from "../../../hooks/useApiAction";
import { useCreateRoomTypeMutation, useUpdateRoomTypeMutation } from "../../../redux/api/roomsApi";
import { OTHER_ROOM_TYPE, ROOM_TYPES, getRoomTypeId, getRoomTypeName } from "../constants";
import PhotoManager from "../rooms/PhotoManager";
import PhotoViewer from "../rooms/PhotoViewer";
import { MAX_PHOTOS, isUploadingPhotos, readyPhotoUrls, toPhotoItems } from "../rooms/photoItems";
import AmenityPicker from "./AmenityPicker";
import { formatMoney } from "../../../utils/currency/CurrencyConverter.js";

const PREVIEW_AMENITIES = 6;

const EMPTY_FORM = {
  roomName: "",
  roomSubheading: "",
  roomDescription: "",
  child: "0",
  adult: "2",
  noOfRooms: "1",
  price: "",
};

// a gian-new room -> this form's fields (the same names the form always had)
const formOf = (room) =>
  room
    ? {
        roomName: room.name,
        roomSubheading: room.subheading,
        roomDescription: room.description,
        child: String(room.children),
        adult: String(room.adults),
        noOfRooms: String(room.units),
        price: room.price ? String(room.price) : "",
      }
    : EMPTY_FORM;

const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

// −  2  +  for small counts; the value stays a string like the other fields.
const Stepper = ({ label, value, onChange, min = 0, max = 99 }) => {
  const number = Number(value) || 0;
  const set = (next) => onChange(String(Math.min(max, Math.max(min, next))));
  const buttonClassName =
    "flex size-9 shrink-0 items-center justify-center rounded-md text-app-text-muted transition-colors hover:bg-app-surface-secondary hover:text-app-text disabled:opacity-40 disabled:hover:bg-transparent";

  return (
    <Field label={label} as="div">
      <div className="flex items-center rounded-lg border border-app-border! bg-app-surface p-0.5">
        <button type="button" aria-label={`Fewer ${label.toLowerCase()}`} disabled={number <= min} onClick={() => set(number - 1)} className={buttonClassName}>
          <Icon icon={Minus} size="sm" />
        </button>
        <input
          type="number"
          inputMode="numeric"
          aria-label={label}
          min={min}
          max={max}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          onBlur={() => set(number)}
          className="w-full min-w-0 bg-transparent text-center text-sm font-semibold tabular-nums text-app-text outline-none [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
        />
        <button type="button" aria-label={`More ${label.toLowerCase()}`} disabled={number >= max} onClick={() => set(number + 1)} className={buttonClassName}>
          <Icon icon={Plus} size="sm" />
        </button>
      </div>
    </Field>
  );
};

// What the guest will see, filled in as the form is typed.
const RoomPreview = ({ form, roomType, amenities, coverUrl, imageCount }) => {
  const price = Number(form.price) || 0;
  const adults = Number(form.adult) || 0;
  const children = Number(form.child) || 0;
  const rooms = Number(form.noOfRooms) || 0;

  return (
    <div className="overflow-hidden rounded-xl border border-app-border! bg-app-surface">
      <div className="relative aspect-16/10 bg-app-surface-secondary">
        {coverUrl ? (
          <img src={coverUrl} alt="" className="h-full w-full object-cover" />
        ) : (
          <div className="flex h-full flex-col items-center justify-center gap-1 text-app-text-faint">
            <Icon icon={ImageIcon} size="2xl" />
            <span className="text-xs">Cover photo</span>
          </div>
        )}
        <span className="absolute left-2 top-2 rounded-md bg-black/60 px-2 py-0.5 text-[11px] font-medium text-white">{roomType}</span>
        {imageCount > 1 && (
          <span className="absolute bottom-2 right-2 rounded-md bg-black/60 px-2 py-0.5 text-[11px] text-white">+{imageCount - 1} photos</span>
        )}
      </div>

      <div className="space-y-3 p-4">
        <div className="min-w-0">
          <p className={`truncate font-semibold ${form.roomName ? "text-app-text" : "text-app-text-faint"}`}>{form.roomName || "Room name"}</p>
          {form.roomSubheading && <p className="mt-0.5 line-clamp-2 text-xs text-app-text-muted">{form.roomSubheading}</p>}
        </div>

        <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-app-text-muted">
          <span className="flex items-center gap-1">
            <Icon icon={Users} size="xs" />
            {adults} adult{adults === 1 ? "" : "s"}
            {children > 0 && ` · ${children} child${children === 1 ? "" : "ren"}`}
          </span>
          <span className="flex items-center gap-1">
            <Icon icon={BedDouble} size="xs" />
            {rooms} room{rooms === 1 ? "" : "s"}
          </span>
        </div>

        {amenities.length > 0 && (
          <ul className="flex flex-wrap gap-1">
            {amenities.slice(0, PREVIEW_AMENITIES).map((name) => (
              <li key={name} className="rounded-md bg-app-surface-secondary px-2 py-0.5 text-[11px] text-app-text-muted">
                {name}
              </li>
            ))}
            {amenities.length > PREVIEW_AMENITIES && (
              <li className="px-1 py-0.5 text-[11px] text-app-text-faint">+{amenities.length - PREVIEW_AMENITIES} more</li>
            )}
          </ul>
        )}

        <p className="border-t border-app-border! pt-3 text-lg font-semibold text-app-text">
          {formatMoney(price)}
          <span className="text-xs font-normal text-app-text-muted"> / night</span>
        </p>
      </div>
    </div>
  );
};

const ChecklistItem = ({ done, children }) => (
  <li className={`flex items-center gap-2 text-xs ${done ? "text-app-text" : "text-app-text-muted"}`}>
    <span className={`flex size-4 items-center justify-center rounded-full ${done ? "bg-emerald-500 text-white" : "border border-app-text-faint!"}`}>
      {done && <Icon icon={Check} size="xs" />}
    </span>
    {children}
  </li>
);

// Adds a room (`room` null) or changes one, on gian-new: it is saved straight into the live
// booking engine's rooms. `takenSlots` are the room types the hotel's other rooms use (one room
// per type). `onDone` runs once it is saved, `onCancel` when the user leaves the form.
const RoomForm = ({ hid, room = null, takenSlots = [], onDone, onCancel }) => {
  const isEdit = Boolean(room);
  const run = useApiAction();
  const { confirm } = useConfirm();
  const [createRoom, creating] = useCreateRoomTypeMutation();
  const [updateRoom, updating] = useUpdateRoomTypeMutation();

  // the room's own type stays offered while editing it
  const freeTypes = useMemo(
    () =>
      ROOM_TYPES.filter((type) => {
        const slot = String(getRoomTypeId(type));
        return slot === room?.slot || !takenSlots.includes(slot);
      }),
    [takenSlots, room?.slot],
  );
  // "Other": the hotel types its own room type name (it still uses one of the free types underneath)
  const typeOptions = useMemo(
    () => [
      ...freeTypes.map((type) => ({ value: type, label: type })),
      ...(freeTypes.length ? [{ value: OTHER_ROOM_TYPE, label: "Other (type your own)" }] : []),
    ],
    [freeTypes],
  );

  const startType = (r) => (r ? (r.typeName ? OTHER_ROOM_TYPE : getRoomTypeName(r.slot)) : typeOptions[0]?.value || "");
  const [roomType, setRoomType] = useState(() => startType(room));
  const [ownType, setOwnType] = useState(room?.typeName ?? "");
  const [form, setForm] = useState(() => formOf(room));
  const [facilities, setFacilities] = useState(room?.amenities ?? []);
  const [photos, setPhotos] = useState(() => toPhotoItems(room?.photos));
  const [viewing, setViewing] = useState(null);

  // another room opened for editing: start from its values
  useEffect(() => {
    setRoomType(startType(room));
    setOwnType(room?.typeName ?? "");
    setForm(formOf(room));
    setFacilities(room?.amenities ?? []);
    setPhotos(toPhotoItems(room?.photos));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [room?.id]);

  // a room type added meanwhile (another tab) is no longer offered
  useEffect(() => {
    if (!typeOptions.some((option) => option.value === roomType)) setRoomType(typeOptions[0]?.value || "");
  }, [typeOptions, roomType]);

  const setValue = (name) => (value) => setForm((current) => ({ ...current, [name]: value }));
  const setField = (name) => (e) => setValue(name)(e.target.value);

  const photoUrls = readyPhotoUrls(photos);
  const uploading = isUploadingPhotos(photos);
  const isOther = roomType === OTHER_ROOM_TYPE;
  // "Other" keeps the room's own slot when editing, else takes the first free one
  const slot = isOther
    ? room?.slot ?? String(getRoomTypeId(freeTypes[0]))
    : String(getRoomTypeId(roomType));
  const typeShown = isOther ? ownType.trim() || "Your room type" : roomType;

  const checklist = [
    { label: "Room type", done: Boolean(roomType) && (!isOther || Boolean(ownType.trim())) },
    { label: "Name", done: Boolean(form.roomName.trim()) },
    { label: "Price per night", done: Number(form.price) > 0 },
    { label: "Description", done: Boolean(form.roomDescription.trim()) },
    { label: "Amenities", done: facilities.length > 0, optional: true },
    { label: "Photos", done: photoUrls.length > 0, optional: true },
  ];
  const isReady = checklist.every((item) => item.optional || item.done);

  const body = {
    slot,
    typeName: isOther ? ownType.trim() : null,
    name: form.roomName.trim(),
    subheading: form.roomSubheading.trim(),
    description: form.roomDescription.trim(),
    adults: Number(form.adult) || 1,
    children: Number(form.child) || 0,
    units: Number(form.noOfRooms) || 1,
    price: Math.round(Number(form.price) || 0),
    amenities: facilities,
    photos: photoUrls,
  };
  const before = room && {
    slot: room.slot,
    typeName: room.typeName ?? null,
    name: room.name,
    subheading: room.subheading,
    description: room.description,
    adults: room.adults,
    children: room.children,
    units: room.units,
    price: room.price,
    amenities: room.amenities,
    photos: room.photos,
  };
  const changes = before ? Object.fromEntries(Object.entries(body).filter(([key, value]) => !same(value, before[key]))) : body;
  const dirty = Object.keys(changes).length > 0 || photos.some((p) => p.status !== "ready");

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!isReady || uploading) return;
    if (isEdit && Object.keys(changes).length === 0) return onDone?.();

    // a new room is bookable at once: let the user re-check it first
    if (!isEdit) {
      const summary =
        `“${body.name}” (${typeShown}) · ₹${body.price.toLocaleString("en-IN")} per night · ` +
        `${body.units} room${body.units === 1 ? "" : "s"} · ${body.adults} adult${body.adults === 1 ? "" : "s"}` +
        `${body.children ? `, ${body.children} ${body.children === 1 ? "child" : "children"}` : ""} · ` +
        `${body.photos.length} photo${body.photos.length === 1 ? "" : "s"} · ${body.amenities.length} amenit${body.amenities.length === 1 ? "y" : "ies"}.`;
      const ok = await confirm(`${summary} Guests can book it on your booking engine as soon as it is added.`, {
        title: "Add this room?",
        confirmText: "Yes, add room",
        cancelText: "Re-check",
      });
      if (!ok) return;
    }

    const saved = isEdit
      ? await run(updateRoom({ id: room.id, hid, ...changes }), { success: "Room saved", error: "Could not save the room." })
      : await run(createRoom({ hid, ...body }), {
          success: "Room added",
          error: "Could not add the room. A room of this type may already exist.",
        });
    if (saved) onDone?.();
  };

  const cancel = async () => {
    if (dirty && !(await confirm("Your changes to this room are not saved.", { title: "Leave without saving?", confirmText: "Leave" }))) return;
    onCancel?.();
  };

  if (!isEdit && typeOptions.length === 0) {
    return (
      <Card>
        <p className="py-8 text-center text-sm text-app-text-muted">
          Every room type already has a room. Delete one under All rooms to add it again.
        </p>
      </Card>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="grid grid-cols-1 items-start gap-5 lg:grid-cols-[minmax(0,1fr)_20rem]">
      <div className="min-w-0 space-y-5">
        <Card title="Basics" description="How the room is named and described to guests.">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Field label="Room type" hint={isEdit ? "Only types your other rooms don't use are listed." : "Types you already added are not listed. Pick “Other” to name your own."}>
              <Select value={roomType} onChange={(e) => setRoomType(e.target.value)} options={typeOptions} />
            </Field>
            {isOther && (
              <Field label="Your room type" hint="e.g. Cottage, Villa, Treehouse, Dorm bed" className="sm:order-none">
                <Input required value={ownType} onChange={(e) => setOwnType(e.target.value)} maxLength={40} placeholder="e.g. Luxury Tent" autoFocus />
              </Field>
            )}
            <Field label="Room name">
              <Input required value={form.roomName} onChange={setField("roomName")} placeholder="e.g. Sea View Deluxe" maxLength={120} />
            </Field>
            <Field label="Subheading" hint="Optional. A short line under the name." className="sm:col-span-2">
              <Input value={form.roomSubheading} onChange={setField("roomSubheading")} placeholder="e.g. King bed · 32 m² · Balcony" maxLength={200} />
            </Field>
            <Field label="Description" hint={`${form.roomDescription.length} characters`} className="sm:col-span-2">
              <Textarea
                required
                rows={4}
                value={form.roomDescription}
                onChange={setField("roomDescription")}
                placeholder="What makes this room special: bed, size, view, what guests get"
                maxLength={5000}
              />
            </Field>
          </div>
        </Card>

        <Card title="Price & guests" description={isEdit ? "Day-by-day prices and stock are set in Rooms & Inventory." : undefined}>
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            <Field label="Price per night" className="col-span-2 lg:col-span-1">
              <div className="relative">
                <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-app-text-muted">₹</span>
                <Input required type="number" inputMode="decimal" min="1" value={form.price} onChange={setField("price")} placeholder="0" className="pl-7" />
              </div>
            </Field>
            <Stepper label="Adults" value={form.adult} onChange={setValue("adult")} min={1} max={20} />
            <Stepper label="Children" value={form.child} onChange={setValue("child")} max={20} />
            <Stepper label="Rooms" value={form.noOfRooms} onChange={setValue("noOfRooms")} min={1} max={500} />
          </div>
          {room?.weekendPricing?.enabled && (
            <p className="mt-3 rounded-lg bg-amber-500/10 px-3 py-2 text-xs text-app-text-muted">
              Weekend pricing is on for this room in the calendar: weekdays {formatMoney(Number(room.weekendPricing.weekday ?? 0))},
              weekends {formatMoney(Number(room.weekendPricing.weekend ?? 0))}. Those are what guests pay.
            </p>
          )}
        </Card>

        <Card title="Amenities" description="What guests get with this room. Search, pick a category, or add your own.">
          <AmenityPicker value={facilities} onChange={setFacilities} />
        </Card>

        <Card title="Photos" description={`The first photo is the cover. Up to ${MAX_PHOTOS}. Click a photo to see it large.`}>
          <PhotoManager hid={hid} items={photos} onChange={setPhotos} onView={(index) => setViewing(index)} />
        </Card>
      </div>

      {/* Preview and save: beside the form on desktop, after it on phones */}
      <aside className="min-w-0 space-y-4 lg:sticky lg:top-4">
        <p className="text-xs font-semibold uppercase tracking-wide text-app-text-muted">Guest preview</p>
        <RoomPreview form={form} roomType={typeShown} amenities={facilities} coverUrl={photoUrls[0]} imageCount={photoUrls.length} />

        <div className="space-y-3 rounded-xl border border-app-border! bg-app-surface p-4">
          <ul className="space-y-1.5">
            {checklist.map((item) => (
              <ChecklistItem key={item.label} done={item.done}>
                {item.label}
                {item.optional && <span className="text-app-text-faint"> (optional)</span>}
              </ChecklistItem>
            ))}
          </ul>
          {uploading && <p className="text-xs text-app-text-muted">Uploading photos…</p>}
          <Button
            type="submit"
            icon={isEdit ? Save : Plus}
            loading={creating.isLoading || updating.isLoading}
            disabled={!isReady || uploading}
            className="w-full"
          >
            {isEdit ? "Save changes" : "Add room"}
          </Button>
          {(isEdit || onCancel) && (
            <Button variant="secondary" onClick={cancel} className="w-full">
              Cancel
            </Button>
          )}
        </div>
      </aside>

      {viewing !== null && photoUrls.length > 0 && (
        <PhotoViewer photos={photoUrls} start={Math.min(viewing, photoUrls.length - 1)} title={form.roomName} onClose={() => setViewing(null)} />
      )}
    </form>
  );
};

export default RoomForm;
