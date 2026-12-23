import { MapPin, Trash2 } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import Button from "../../components/ui/Button";
import Dialog from "../../components/ui/Dialog";
import { Field, Input, Select } from "../../components/ui/Field";
import Icon from "../../components/ui/Icon";
import IconButton from "../../components/ui/IconButton";
import Notice from "../../components/ui/Notice";
import { ErrorState, Skeleton } from "../../components/ui/States";
import { useToast } from "../../context/ToastContext";
import { useApiAction } from "../../hooks/useApiAction";
import {
  useGetTeamAddOptionsQuery,
  useGetTeamSeatsQuery,
  useRequestTeamWelcomeEmailMutation,
} from "../../redux/api/teamApi";
import {
  useCreateUserMutation,
  useGetTeamPageQuery,
  useUpdateUserMutation,
} from "../../redux/api/usersApi";
import { plansPath } from "../../routes/paths";
import { areasFromScope } from "../../utils/teamMembers";
import { isGranted } from "./userAccess";
import { roomFor, seatLine, USER_KINDS } from "./seatRules";
import ChoiceMark from "../../components/ui/ChoiceMark";

const EMPTY_FORM = { name: "", phone: "", email: "", password: "" };
const PASSWORD_MIN = 8;

// A location's access: gian-new's area ids, or worked out from nexon's flags.
const areasOf = (location, areas) =>
  Array.isArray(location?.areas) ? location.areas : areasFromScope(location?.accessScope, areas);

// Adds a team member, or edits one (`user` given, from the Team page: older shape with `_id`
// and `kind`). Access is given property by property, from gian-new's list of areas (the same
// list as "Add several" and the admin console), and saved by gian-new.
//   Full user       - any areas (sales, reservations, managers: leads, CRM, reports, marketing)
//   Front-desk user - only Front desk and Reservation desk; the plans page sells them cheaper
// The plan pays for so many of each: the form says how many are left and gian-new refuses more.
//   onSaved() - called after a successful save
const UserFormDialog = ({ open, user, onClose, onSaved }) => {
  const run = useApiAction();
  const { showToast } = useToast();
  const isEdit = Boolean(user);

  const options = useGetTeamAddOptionsQuery(undefined, { skip: !open });
  const seats = useGetTeamSeatsQuery(undefined, { skip: !open });
  // copying access from someone needs their access: the team page list
  const { data: { users: teamUsers = [] } = {} } = useGetTeamPageQuery(undefined, { skip: !open });
  const [createUser, { isLoading: isCreating }] = useCreateUserMutation();
  const [updateUser, { isLoading: isUpdating }] = useUpdateUserMutation();
  const [requestWelcomeEmail] = useRequestTeamWelcomeEmailMutation();

  const areas = useMemo(() => options.data?.areas ?? [], [options.data]);
  const properties = useMemo(() => options.data?.properties ?? [], [options.data]);
  const frontDeskAreas = useMemo(() => new Set(options.data?.frontDeskAreas ?? []), [options.data]);
  const propertyName = (hid) => properties.find((p) => p.hid === String(hid))?.name || hid;

  const [form, setForm] = useState(EMPTY_FORM);
  const [kind, setKind] = useState("full");
  // [{ hid, name, areas: [area id] }]
  const [locations, setLocations] = useState([]);
  // email the new member the sign-in link and their login email (never the password)
  const [sendWelcome, setSendWelcome] = useState(true);

  // start from the user's values (or empty) each time the dialog opens, once the areas are known
  const startedFor = useRef(null);
  useEffect(() => {
    if (!open) {
      startedFor.current = null;
      return;
    }
    if (!options.data || startedFor.current === (user?._id ?? "new")) return;
    startedFor.current = user?._id ?? "new";
    setForm({
      name: user?.displayName || "",
      phone: user?.phone || "",
      email: user?.emailId || "",
      password: "",
    });
    setKind(user?.kind === "front_desk" ? "front_desk" : "full");
    setLocations(
      (Array.isArray(user?.assigned_location) ? user.assigned_location : []).map((l) => ({
        hid: String(l.hid),
        name: l.disPlayLocation,
        areas: areasOf(l, areas),
      })),
    );
    setSendWelcome(true);
  }, [open, user, options.data, areas]);

  const setField = (name) => (e) => setForm({ ...form, [name]: e.target.value });

  // the areas this user type may have: a front-desk user only the front desk and the bookings
  const offered = kind === "front_desk" ? areas.filter((a) => frontDeskAreas.has(a.id)) : areas;
  const changeKind = (next) => {
    setKind(next);
    // front-desk users keep only their front-desk areas; nothing to drop the other way
    if (next === "front_desk")
      setLocations((current) => current.map((l) => ({ ...l, areas: l.areas.filter((a) => frontDeskAreas.has(a)) })));
  };

  // other team members whose locations and access can be copied
  const copySources = teamUsers.filter(
    (u) =>
      !isGranted(u.isAdmin) &&
      u._id !== user?._id &&
      (u.assigned_location ?? []).some((l) => properties.some((p) => p.hid === String(l.hid))),
  );
  const copyAccessFrom = (id) => {
    const source = copySources.find((u) => u._id === id);
    if (!source) return;
    const grantable = new Set(areas.map((a) => a.id));
    setKind(source.kind === "front_desk" ? "front_desk" : "full");
    setLocations(
      source.assigned_location
        .filter((l) => properties.some((p) => p.hid === String(l.hid)))
        .map((l) => ({
          hid: String(l.hid),
          name: propertyName(l.hid),
          areas: areasOf(l, areas).filter((a) => grantable.has(a)),
        })),
    );
  };

  const locationOptions = [
    { value: "", label: "Add a location..." },
    ...properties
      .filter((p) => !locations.some((l) => l.hid === p.hid))
      .map((p) => ({ value: p.hid, label: p.name || p.hid })),
  ];
  const addLocation = (hid) => {
    if (!hid) return;
    // a front-desk user starts with the front desk ticked; a full user picks
    const start = kind === "front_desk" ? areas.filter((a) => frontDeskAreas.has(a.id)).map((a) => a.id) : [];
    setLocations([...locations, { hid, name: propertyName(hid), areas: start }]);
  };
  const toggleArea = (hid, id) =>
    setLocations(
      locations.map((l) =>
        l.hid === hid ? { ...l, areas: l.areas.includes(id) ? l.areas.filter((a) => a !== id) : [...l.areas, id] } : l,
      ),
    );

  // is there a place on the plan for this person as this kind of user?
  const room = roomFor(seats.data, kind, isEdit ? user?.kind ?? "full" : null);

  const passwordProblem =
    form.password && form.password.length < PASSWORD_MIN ? `At least ${PASSWORD_MIN} characters` : null;
  const canSave =
    form.name.trim() &&
    form.phone.trim() &&
    form.email.trim() &&
    (isEdit || form.password) &&
    !passwordProblem &&
    locations.length > 0 &&
    locations.every((l) => l.areas.length > 0) &&
    room.ok;

  const handleSubmit = async (e) => {
    e.preventDefault();
    // the older shape usersApi takes (gian-new changes a member by `_id`); access as flags
    const flags = (ids) =>
      Object.fromEntries(areas.filter((a) => ids.includes(a.id)).flatMap((a) => a.keys.map((k) => [k, true])));
    const body = {
      _id: user?._id,
      emailId: form.email.trim(),
      phone: form.phone.trim(),
      displayName: form.name.trim(),
      userName: form.name.trim(),
      access_id: form.password,
      assigned_location: locations.map((l) => ({ hid: l.hid, disPlayLocation: l.name, accessScope: flags(l.areas) })),
    };

    const saved = await run(isEdit ? updateUser(body) : createUser(body), {
      success: isEdit ? "User updated" : "User created",
      error: "Could not save the user.",
    });
    if (!saved) return;

    // gian-new sends the "your account is ready" email in the background. A failure here never
    // undoes the new member: it only means no email.
    if (!isEdit && sendWelcome) {
      requestWelcomeEmail({ email: body.emailId })
        .unwrap()
        .then((outcome) => {
          if (outcome === "queued") showToast({ message: `Sign-in email sent to ${body.emailId}`, type: "success" });
        })
        .catch(() =>
          showToast({ message: "The user was created, but the sign-in email could not be sent.", type: "error" }),
        );
    }

    onSaved?.();
    onClose();
  };

  return (
    <Dialog
      open={open}
      onClose={onClose}
      size="lg"
      title={isEdit ? "Edit user" : "Add user"}
      description="Choose what kind of user this is, the locations they work on and what they can use in each."
    >
      {options.isError ? (
        <ErrorState message="Could not load the access options." onRetry={options.refetch} />
      ) : !options.data ? (
        <div className="space-y-3">
          <Skeleton className="h-10 rounded-lg" />
          <Skeleton className="h-32 rounded-lg" />
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-5">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Full name">
              <Input autoFocus value={form.name} onChange={setField("name")} />
            </Field>
            <Field label="Phone number">
              <Input type="tel" value={form.phone} onChange={setField("phone")} placeholder="+91 98765 43210" />
            </Field>
            <Field label="Email" hint={isEdit ? "The email cannot be changed." : undefined}>
              <Input type="email" disabled={isEdit} value={form.email} onChange={setField("email")} />
            </Field>
            <Field
              label="Password"
              hint={passwordProblem || (isEdit ? "Leave empty to keep the current one." : `At least ${PASSWORD_MIN} characters.`)}
            >
              <Input type="password" autoComplete="new-password" value={form.password} onChange={setField("password")} />
            </Field>
          </div>

          <fieldset className="space-y-2">
            <legend className="text-sm font-semibold text-app-text">User type</legend>
            <div role="radiogroup" aria-label="User type" className="grid gap-2 sm:grid-cols-2">
              {USER_KINDS.map((option) => {
                const active = option.value === kind;
                return (
                  <button
                    key={option.value}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    onClick={() => changeKind(option.value)}
                    className={`rounded-lg border p-3 text-left transition ${
                      active ? "border-primary! bg-primary/5 ring-1 ring-primary/30" : "border-app-border! hover:border-app-text/30!"
                    }`}
                  >
                    <span className="flex items-center justify-between gap-2 text-sm font-medium text-app-text">
                      <span className="flex items-center gap-2">
                        <ChoiceMark checked={active} />
                        {option.label}
                      </span>
                      {seats.data && <span className="text-xs font-normal text-app-text-muted">{seatLine(seats.data, option.value)}</span>}
                    </span>
                    <span className="mt-0.5 block text-xs text-app-text-muted">{option.description}</span>
                  </button>
                );
              })}
            </div>
            {!room.ok && (
              <Notice
                tone="warning"
                title="No free place on your plan"
                actions={
                  <Link to={plansPath()} className="text-sm font-semibold text-primary hover:underline">
                    Add users
                  </Link>
                }
              >
                {room.message}
              </Notice>
            )}
          </fieldset>

          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h3 className="text-sm font-semibold text-app-text">Locations and access</h3>
              {locationOptions.length > 1 && (
                <div className="w-56 max-w-full">
                  <Select
                    aria-label="Add a location"
                    value=""
                    onChange={(e) => addLocation(e.target.value)}
                    options={locationOptions}
                  />
                </div>
              )}
            </div>

            {copySources.length > 0 && (
              <label className="flex flex-wrap items-center gap-2 rounded-lg border border-dashed border-app-border! bg-app-surface-secondary px-3 py-2 text-sm">
                <span className="font-medium">Copy access from</span>
                <select
                  value=""
                  onChange={(e) => copyAccessFrom(e.target.value)}
                  className="h-8 min-w-48 flex-1 rounded-md border border-app-border! bg-app-surface px-2 text-sm outline-none focus:border-primary!"
                >
                  <option value="">An existing team member...</option>
                  {copySources.map((u) => (
                    <option key={u._id} value={u._id}>
                      {u.displayName || u.userName || u.emailId}
                    </option>
                  ))}
                </select>
              </label>
            )}

            {locations.length === 0 && (
              <p className="rounded-lg border border-dashed border-app-border! px-4 py-6 text-center text-sm text-app-text-muted">
                Add at least one location for this user.
              </p>
            )}

            {locations.map((location) => (
              <div key={location.hid} className="rounded-lg border border-app-border! p-3">
                <div className="mb-2 flex items-center justify-between gap-2">
                  <p className="flex min-w-0 items-center gap-1.5 text-sm font-medium text-app-text">
                    <Icon icon={MapPin} tone="muted" />
                    <span className="truncate">{location.name || propertyName(location.hid)}</span>
                  </p>
                  <IconButton
                    icon={Trash2}
                    label="Remove this location"
                    tone="danger"
                    onClick={() => setLocations(locations.filter((item) => item.hid !== location.hid))}
                  />
                </div>

                <div className="grid gap-x-4 gap-y-2 sm:grid-cols-2 md:grid-cols-3">
                  {offered.map((area) => (
                    <label key={area.id} className="flex cursor-pointer items-center gap-2 text-sm text-app-text">
                      <input
                        type="checkbox"
                        className="size-4 cursor-pointer accent-primary"
                        checked={location.areas.includes(area.id)}
                        onChange={() => toggleArea(location.hid, area.id)}
                      />
                      {area.label}
                    </label>
                  ))}
                </div>
                {location.areas.length === 0 && (
                  <p className="mt-2 text-xs text-app-warning">Pick at least one area for this location.</p>
                )}
              </div>
            ))}
          </div>

          {!isEdit && (
            <label className="flex cursor-pointer items-start gap-2 rounded-lg border border-app-border! p-3 text-sm text-app-text">
              <input
                type="checkbox"
                className="mt-0.5 size-4 cursor-pointer accent-primary"
                checked={sendWelcome}
                onChange={(e) => setSendWelcome(e.target.checked)}
              />
              <span>
                Email them that their account is ready
                <span className="block text-xs text-app-text-muted">
                  The sign-in link and their login email. The password is never included: share it with them yourself.
                </span>
              </span>
            </label>
          )}

          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" disabled={!canSave} loading={isCreating || isUpdating}>
              {isEdit ? "Save changes" : "Create user"}
            </Button>
          </div>
        </form>
      )}
    </Dialog>
  );
};

export default UserFormDialog;
