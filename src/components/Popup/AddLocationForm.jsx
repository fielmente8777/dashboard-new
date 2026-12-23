import { useEffect, useState } from "react";
import { useDispatch } from "react-redux";
import { countriesCode } from "../../data/constant";
import { useApiAction } from "../../hooks/useApiAction";
import { useGetBusinessCategoryQuery } from "../../redux/api/businessCategoryApi";
import { useAddLocationMutation } from "../../redux/api/locationsApi";
import { refreshProfile } from "../../redux/session";
import Button from "../ui/Button";
import Dialog from "../ui/Dialog";
import { Field, Input, Select } from "../ui/Field";
import { matchToForm, toLocation, validateLocation } from "./locationForm";
import PropertyFinder from "./PropertyFinder";

const OTHER = "__other";
const EMPTY_FORM = {
  name: "",
  category: "", // "" = the account's own type until another is picked
  otherCategory: "",
  dialCountry: "IND",
  phone: "",
  email: "",
  address: "",
  city: "",
  state: "",
  country: "",
  pincode: "",
};

// the shared list has Canada as "+12"; it dials +1 like the USA
const COUNTRIES = countriesCode.map((c) => (c.name === "CAN" ? { ...c, code: "+1" } : c));
// the value is the country, not its code: +1 and +7 are shared by several countries
const DIAL_OPTIONS = COUNTRIES.map(({ name, code }) => ({ value: name, label: `${name} ${code}` }));

// Adds another hotel location to the account (location switcher and Settings). It asks for what the
// website's sign-up asks for, and can fill it in from Google.
//   onAdded(hid, hotel)  after it is saved; hotel is { local, city, state, country, pinCode }
const AddLocationForm = ({ isOpen, handleClose, onAdded }) => {
  const dispatch = useDispatch();
  const run = useApiAction();
  const [addLocation, { isLoading: saving }] = useAddLocationMutation();
  const { data: business } = useGetBusinessCategoryQuery(undefined, { skip: !isOpen });

  const [form, setForm] = useState(EMPTY_FORM);
  const [submitted, setSubmitted] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setForm(EMPTY_FORM);
    setSubmitted(false);
  }, [isOpen]);

  const names = (business?.categories ?? []).map((c) => c.name);
  const chosen = form.category || business?.current?.name || names[0] || "Hotel";
  const category = chosen === OTHER ? form.otherCategory : chosen;
  const errors = submitted ? validateLocation({ ...form, category }) : {};

  const set = (field) => (e) => setForm((f) => ({ ...f, [field]: e.target.value }));

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitted(true);
    if (Object.keys(validateLocation({ ...form, category })).length > 0) return;

    const location = toLocation({ ...form, category }, COUNTRIES);
    const response = await run(addLocation(location), {
      success: "Location added",
      error: "Could not add the location.",
    });
    if (!response) return;

    // the new location shows up in the switcher
    dispatch(refreshProfile());
    const hid = response.data?.hid;
    if (hid) {
      const { name: local, city, state, country, pinCode } = location;
      onAdded?.(hid, { local, city, state, country, pinCode });
    }
    handleClose();
  };

  // the account's own type may have been taken off the list since
  const categories = [...new Set([...(chosen === OTHER ? [] : [chosen]), ...names])];

  return (
    <Dialog
      open={isOpen}
      onClose={saving ? () => {} : handleClose}
      title="Add location"
      description="A new property under this account, with its own website, bookings and leads."
    >
      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        <Field label="Property name *" error={errors.name} hint="Type the name and pick your property to fill in the rest.">
          <Input
            autoFocus
            value={form.name}
            onChange={set("name")}
            placeholder="e.g. Sea View Resort, Goa"
            maxLength={120}
            aria-invalid={Boolean(errors.name)}
          />
        </Field>
        <PropertyFinder name={form.name} onPick={(match) => setForm((f) => ({ ...f, ...matchToForm(match, names, COUNTRIES) }))} />

        <Field label="Type of business *">
          <Select
            value={chosen}
            onChange={set("category")}
            options={[...categories.map((name) => ({ value: name, label: name })), { value: OTHER, label: "Other (type it)" }]}
          />
        </Field>
        {chosen === OTHER && (
          <Field label="Your type of business *" error={errors.category}>
            <Input value={form.otherCategory} onChange={set("otherCategory")} placeholder="e.g. Adventure camp" maxLength={60} />
          </Field>
        )}

        <Field as="div" label="Reservation phone *" error={errors.phone}>
          <div className="flex gap-2">
            <div className="w-32 shrink-0">
              <Select aria-label="Country code" value={form.dialCountry} onChange={set("dialCountry")} options={DIAL_OPTIONS} />
            </div>
            <Input
              type="tel"
              inputMode="tel"
              aria-label="Phone number"
              autoComplete="tel-national"
              value={form.phone}
              onChange={set("phone")}
              placeholder="98765 43210"
              aria-invalid={Boolean(errors.phone)}
            />
          </div>
        </Field>
        <Field label="Contact email" error={errors.email} hint="Shown on its website. Leave empty to use your first property's email.">
          <Input type="email" autoComplete="email" value={form.email} onChange={set("email")} placeholder="e.g. stay@seaview.com" />
        </Field>

        <Field label="Address">
          <Input value={form.address} onChange={set("address")} placeholder="Street and area" autoComplete="street-address" maxLength={300} />
        </Field>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Field label="City *" error={errors.city}>
            <Input value={form.city} onChange={set("city")} placeholder="e.g. Udaipur" autoComplete="address-level2" />
          </Field>
          <Field label="State">
            <Input value={form.state} onChange={set("state")} placeholder="e.g. Rajasthan" autoComplete="address-level1" />
          </Field>
          <Field label="Country *" error={errors.country}>
            <Input value={form.country} onChange={set("country")} placeholder="e.g. India" autoComplete="country-name" />
          </Field>
          <Field label="PIN code">
            <Input value={form.pincode} onChange={set("pincode")} placeholder="e.g. 313001" autoComplete="postal-code" maxLength={20} />
          </Field>
        </div>

        <div className="flex justify-end gap-2 pt-1">
          <Button variant="secondary" onClick={handleClose} disabled={saving}>
            Cancel
          </Button>
          <Button type="submit" loading={saving}>
            Add location
          </Button>
        </div>
      </form>
    </Dialog>
  );
};

export default AddLocationForm;
