import { Plus, Trash2 } from "lucide-react";
import Button from "../../../components/ui/Button";
import { Field, Input, Select, Textarea } from "../../../components/ui/Field";
import IconButton from "../../../components/ui/IconButton";
import Switch from "../../../components/ui/Switch";

// Row editors of the booking engine settings: plain lines (house rules), nearby places, promo
// codes and add-ons. Each gets the list and answers the whole new list.

let next = 0;
const newKey = () => `new-${++next}`;
const rowKey = (row, i) => row.id || row._key || i;
const replace = (list, i, patch) => list.map((row, k) => (k === i ? { ...row, ...patch } : row));
const without = (list, i) => list.filter((_, k) => k !== i);

const Empty = ({ children }) => (
  <p className="rounded-lg border border-dashed border-app-border! px-4 py-5 text-center text-sm text-app-text-muted">{children}</p>
);

const RemoveButton = ({ label, onClick }) => (
  <IconButton icon={Trash2} label={label} onClick={onClick} size="sm" />
);

export const LineList = ({ value, onChange, placeholder, addLabel, empty, max = 20 }) => (
  <div className="space-y-2">
    {value.length === 0 && <Empty>{empty}</Empty>}
    {value.map((line, i) => (
      <div key={i} className="flex items-center gap-2">
        <Input value={line} maxLength={200} placeholder={placeholder} onChange={(e) => onChange(value.map((l, k) => (k === i ? e.target.value : l)))} />
        <RemoveButton label="Remove" onClick={() => onChange(without(value, i))} />
      </div>
    ))}
    {value.length < max && (
      <Button type="button" size="sm" variant="secondary" icon={Plus} onClick={() => onChange([...value, ""])}>
        {addLabel}
      </Button>
    )}
  </div>
);

export const NearbyList = ({ value, onChange }) => (
  <div className="space-y-2">
    {value.length === 0 && <Empty>No places yet. Add a beach, temple, station or airport guests ask about.</Empty>}
    {value.map((place, i) => (
      <div key={i} className="grid grid-cols-[1fr_8rem_auto] items-center gap-2">
        <Input value={place.name} maxLength={80} placeholder="Mandrem Beach" aria-label="Place" onChange={(e) => onChange(replace(value, i, { name: e.target.value }))} />
        <Input value={place.time} maxLength={40} placeholder="5 min walk" aria-label="How far" onChange={(e) => onChange(replace(value, i, { time: e.target.value }))} />
        <RemoveButton label="Remove place" onClick={() => onChange(without(value, i))} />
      </div>
    ))}
    {value.length < 12 && (
      <Button type="button" size="sm" variant="secondary" icon={Plus} onClick={() => onChange([...value, { name: "", time: "" }])}>
        Add a place
      </Button>
    )}
  </div>
);

const blankPromo = () => ({ _key: newKey(), id: "", code: "", percent: 10, description: "", public: false, active: true, validFrom: null, validTo: null, minNights: 1 });

export const PromoCodeList = ({ value, onChange }) => (
  <div className="space-y-3">
    {value.length === 0 && <Empty>No promo codes yet. Guests type a code at checkout to get a percent off the room price.</Empty>}
    {value.map((promo, i) => {
      const set = (patch) => onChange(replace(value, i, patch));
      return (
        <div key={rowKey(promo, i)} className="space-y-3 rounded-xl border border-app-border! p-4">
          <div className="grid gap-3 sm:grid-cols-[1fr_7rem_7rem]">
            <Field label="Code">
              <Input value={promo.code} maxLength={20} placeholder="SUMMER10" className="font-mono uppercase" onChange={(e) => set({ code: e.target.value.toUpperCase().replace(/\s/g, "") })} />
            </Field>
            <Field label="% off rooms">
              <Input type="number" min={1} max={90} value={promo.percent} onChange={(e) => set({ percent: Number(e.target.value) })} />
            </Field>
            <Field label="Min. nights">
              <Input type="number" min={1} max={60} value={promo.minNights} onChange={(e) => set({ minNights: Number(e.target.value) })} />
            </Field>
          </div>
          <Field label="What the guest reads" hint="e.g. 10% off stays of 2 nights or more">
            <Input value={promo.description} maxLength={160} onChange={(e) => set({ description: e.target.value })} />
          </Field>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Check-in from (optional)">
              <Input type="date" value={promo.validFrom ?? ""} onChange={(e) => set({ validFrom: e.target.value || null })} />
            </Field>
            <Field label="Check-in until (optional)">
              <Input type="date" value={promo.validTo ?? ""} onChange={(e) => set({ validTo: e.target.value || null })} />
            </Field>
          </div>
          <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-sm">
            <label className="flex items-center gap-2">
              <Switch checked={promo.active} onChange={(active) => set({ active })} label="Code works" /> Code works
            </label>
            <label className="flex items-center gap-2">
              <Switch checked={promo.public} onChange={(isPublic) => set({ public: isPublic })} label="Show as an offer" /> Show on the booking page as an offer
            </label>
            <span className="ml-auto">
              <Button type="button" size="sm" variant="ghost" icon={Trash2} onClick={() => onChange(without(value, i))}>
                Remove
              </Button>
            </span>
          </div>
        </div>
      );
    })}
    {value.length < 50 && (
      <Button type="button" size="sm" variant="secondary" icon={Plus} onClick={() => onChange([...value, blankPromo()])}>
        Add a promo code
      </Button>
    )}
  </div>
);

const PRICING = [
  { value: "per_stay", label: "Once per stay" },
  { value: "per_night", label: "Per night" },
  { value: "per_adult_per_night", label: "Per adult, per night" },
];

const blankExtra = () => ({ _key: newKey(), id: "", name: "", description: "", pricing: "per_stay", price: 0, needsFlightNumber: false, active: true });

export const ExtrasList = ({ value, onChange }) => (
  <div className="space-y-3">
    {value.length === 0 && <Empty>No add-ons yet. Airport pickup, breakfast or a candle-light dinner: guests add them before paying.</Empty>}
    {value.map((extra, i) => {
      const set = (patch) => onChange(replace(value, i, patch));
      return (
        <div key={rowKey(extra, i)} className="space-y-3 rounded-xl border border-app-border! p-4">
          <div className="grid gap-3 sm:grid-cols-[1fr_12rem_8rem]">
            <Field label="Name">
              <Input value={extra.name} maxLength={80} placeholder="Airport pickup" onChange={(e) => set({ name: e.target.value })} />
            </Field>
            <Field label="Charged">
              <Select options={PRICING} value={extra.pricing} onChange={(e) => set({ pricing: e.target.value })} aria-label="Charged" />
            </Field>
            <Field label="Price (₹, before tax)">
              <Input type="number" min={0} value={extra.price} onChange={(e) => set({ price: Number(e.target.value) })} />
            </Field>
          </div>
          <Field label="Description">
            <Textarea rows={2} value={extra.description} maxLength={300} onChange={(e) => set({ description: e.target.value })} />
          </Field>
          <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-sm">
            <label className="flex items-center gap-2">
              <Switch checked={extra.active} onChange={(active) => set({ active })} label="Offered" /> Offered to guests
            </label>
            <label className="flex items-center gap-2">
              <Switch checked={extra.needsFlightNumber} onChange={(needsFlightNumber) => set({ needsFlightNumber })} label="Ask for a flight number" /> Ask for a flight number
            </label>
            <span className="ml-auto">
              <Button type="button" size="sm" variant="ghost" icon={Trash2} onClick={() => onChange(without(value, i))}>
                Remove
              </Button>
            </span>
          </div>
        </div>
      );
    })}
    {value.length < 30 && (
      <Button type="button" size="sm" variant="secondary" icon={Plus} onClick={() => onChange([...value, blankExtra()])}>
        Add an add-on
      </Button>
    )}
  </div>
);
