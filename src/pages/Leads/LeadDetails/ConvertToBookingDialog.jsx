import {
  ArrowRight,
  BedDouble,
  CalendarDays,
  Check,
  IndianRupee,
  Lightbulb,
  MessageSquareText,
  User,
} from "lucide-react";
import { useEffect, useState } from "react";
import { useSelector } from "react-redux";
import { Link } from "react-router-dom";
import Badge from "../../../components/ui/Badge";
import Button from "../../../components/ui/Button";
import DatePicker from "../../../components/ui/DatePicker";
import Dialog from "../../../components/ui/Dialog";
import { Field, Input, Select, Textarea } from "../../../components/ui/Field";
import Icon from "../../../components/ui/Icon";
import { Skeleton } from "../../../components/ui/States";
import { useApiAction } from "../../../hooks/useApiAction";
import { useTenant } from "../../../hooks/useTenant";
import {
  useCreateReservationMutation,
} from "../../../redux/api/bookingApi";
import { useGetRoomTypesQuery } from "../../../redux/api/roomsApi";
import { PAGES, dashboardPath } from "../../../routes/paths";
import { Counter } from "../components/formParts";
import { formatMoney } from "../../../utils/currency/CurrencyConverter.js";
import ChoiceMark from "../../../components/ui/ChoiceMark";

const DAY = 24 * 60 * 60 * 1000;
// CGST and SGST, each on the room charge
const GST_RATE = 0.06;

// the payment.Status values the Reservation desk and Front desk read
const PAYMENT_STATUSES = [
  { label: "Not paid yet", value: "PENDING", dot: "bg-red-500", tone: "red" },
  { label: "Pay at hotel", value: "PAY_AT_HOTEL", dot: "bg-slate-400", tone: "gray" },
  { label: "Advance paid", value: "ADVANCED", dot: "bg-amber-500", tone: "amber" },
  { label: "Fully paid", value: "SUCCESS", dot: "bg-emerald-500", tone: "green" },
];

const PAYMENT_MODES = [
  { label: "Not set", value: "" },
  { label: "Cash", value: "Cash" },
  { label: "UPI", value: "UPI" },
  { label: "Card", value: "Card" },
  { label: "Bank transfer", value: "Bank Transfer" },
  { label: "Other", value: "Other" },
];

const formatAmount = (amount) => formatMoney(Number(amount), { digits: 2 });

const plural = (count, word) => `${count} ${word}${count === 1 ? "" : "s"}`;

// "2026-10-12" -> "Mon, 12 Oct"
const formatDay = (value) =>
  new Date(`${value}T00:00:00`).toLocaleDateString("en-IN", {
    weekday: "short",
    day: "numeric",
    month: "short",
  });

const pad = (n) => String(n).padStart(2, "0");
const today = () => {
  const date = new Date();
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
};

// "12-10-2026" or "12/10/2026" (how older leads store dates) -> "2026-10-12"
const toDateValue = (text) => {
  if (!text) return "";
  if (/^\d{4}-\d{2}-\d{2}/.test(text)) return text.slice(0, 10);
  const [day, month, year] = text.split(/[-/]/);
  return year?.length === 4 ? `${year}-${month}-${day}` : "";
};

// "" -> null, "1,200.5" -> 1200.5, "abc" -> NaN
const parseAmount = (text) => {
  const clean = String(text ?? "").replace(/,/g, "").trim();
  return clean === "" ? null : Number(clean);
};

// keeps digits and one dot, so the field never holds letters
const cleanAmountInput = (text) => {
  const [whole, ...rest] = text.replace(/[^\d.]/g, "").split(".");
  return rest.length ? `${whole}.${rest.join("").slice(0, 2)}` : whole;
};

// A titled white card for one part of the form.
const FormCard = ({ icon, title, subtitle, children }) => (
  <section className="rounded-xl border border-app-border! bg-app-surface p-4 sm:p-5">
    <header className="mb-4 flex items-start gap-3">
      <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-blue-500/10 text-blue-600 dark:text-blue-400">
        <Icon icon={icon} size="sm" />
      </span>
      <div className="min-w-0">
        <h3 className="text-sm font-semibold text-app-text">{title}</h3>
        {subtitle && <p className="mt-0.5 text-xs text-app-text-muted">{subtitle}</p>}
      </div>
    </header>
    {children}
  </section>
);

// A money field: ₹ in front, plain text inside (no up/down arrows).
const MoneyInput = ({ value, onChange, invalid, ...props }) => (
  <div className="relative">
    <span className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-sm text-app-text-muted">
      ₹
    </span>
    <Input
      type="text"
      inputMode="decimal"
      autoComplete="off"
      className="pl-7 tabular-nums"
      value={value}
      onChange={(e) => onChange(cleanAmountInput(e.target.value))}
      aria-invalid={invalid}
      {...props}
    />
  </div>
);

const RoomOption = ({ room, selected, onSelect }) => (
  <button
    type="button"
    role="radio"
    aria-checked={selected}
    onClick={onSelect}
    className={`flex w-full items-center gap-3 rounded-lg border p-3 text-left transition ${
      selected
        ? "border-blue-500! bg-blue-500/10 ring-1 ring-blue-500"
        : "border-app-border! hover:border-app-text-faint!"
    }`}
  >
    <span className="min-w-0 flex-1">
      <span className="block truncate text-sm font-medium text-app-text">{room.roomName}</span>
      <span className="text-xs text-app-text-muted">
        {formatAmount(Number(room.price) || 0)} a night
      </span>
    </span>
    <span
      className={`flex size-5 shrink-0 items-center justify-center rounded-full border ${
        selected ? "border-blue-500! bg-blue-500 text-white" : "border-app-border!"
      }`}
    >
      {selected && <Icon icon={Check} size={12} />}
    </span>
  </button>
);

// Payment status as four buttons, each with its colour dot.
const StatusPicker = ({ value, onChange }) => (
  <div role="radiogroup" aria-label="Payment status" className="grid grid-cols-2 gap-2 sm:grid-cols-4">
    {PAYMENT_STATUSES.map((status) => {
      const active = status.value === value;
      return (
        <button
          key={status.value}
          type="button"
          role="radio"
          aria-checked={active}
          onClick={() => onChange(status.value)}
          className={`flex items-center justify-center gap-2 rounded-lg border px-3 py-2 text-sm transition ${
            active
              ? "border-blue-500! bg-blue-500/10 font-medium text-app-text ring-1 ring-blue-500"
              : "border-app-border! text-app-text-muted hover:border-app-text-faint! hover:text-app-text"
          }`}
        >
          {active ? <ChoiceMark checked size="sm" /> : <span className={`size-2 shrink-0 rounded-full ${status.dot}`} />}
          {status.label}
        </button>
      );
    })}
  </div>
);

const BillRow = ({ label, tone, children }) => (
  <div className="flex justify-between gap-3">
    <dt className="text-app-text-muted">{label}</dt>
    <dd
      className={`tabular-nums ${tone === "good" ? "text-emerald-600 dark:text-emerald-400" : "text-app-text"}`}
    >
      {children}
    </dd>
  </div>
);

const SummaryLine = ({ label, children }) => (
  <div className="flex justify-between gap-3 text-sm">
    <span className="text-app-text-muted">{label}</span>
    <span className="text-right font-medium text-app-text">{children}</span>
  </div>
);

// Turns a lead into a reservation, or (without `lead`) makes a new booking
// from the Reservation desk. Only the guest name and the stay dates are
// needed. A room fills the price in by itself, and the team can still sell it
// for less; without a room the team types the total, or leaves it empty.
// gian-new records who saved it, takes the rooms off the booking engine's stock
// for those nights, and for a lead marks it Converted.
//   lead       - { _id?, guest_id?, Name, Contact, Email, check_in, check_out,
//                number_of_guest, assignee? } or null for a new booking
//   onCreated  - (bookingId) after it is saved
const ConvertToBookingDialog = ({ open, lead, onClose, onCreated }) => {
  const run = useApiAction();
  const { hid } = useTenant();
  const authUser = useSelector((state) => state.userProfile.authUser);
  const fromLead = Boolean(lead);
  const roomTypes = useGetRoomTypesQuery(hid, { skip: !hid || !open });
  // the room types as this dialog lists them: { roomType: slot, roomName, price }
  const rooms = {
    ...roomTypes,
    data: (roomTypes.data || []).map((r) => ({ roomType: String(r.slot), roomName: r.name || r.typeName || `Room ${r.slot}`, price: r.price })),
  };
  const [createReservation, { isLoading }] = useCreateReservationMutation();

  const [form, setForm] = useState(null);

  // start from what the lead already told us
  useEffect(() => {
    if (!open) return;
    setForm({
      name: lead?.Name || "",
      phone: lead?.Contact || "",
      email: lead?.Email || "",
      address: lead?.Address || "",
      checkIn: toDateValue(lead?.check_in),
      checkOut: toDateValue(lead?.check_out),
      guests: Math.max(1, parseInt(lead?.number_of_guest, 10) || 1),
      rooms: 1,
      roomType: "",
      // the price a night the room is sold at; null = the room's own price
      rate: null,
      // the total, typed when no room is picked
      amount: "",
      paymentStatus: "PENDING",
      paymentMode: "",
      // received so far, for "Advance paid"
      advance: "",
      specialRequests: "",
    });
  }, [open, lead]);

  if (!form) return null;

  const setField = (name) => (e) => setForm({ ...form, [name]: e.target.value });
  const setValue = (name) => (value) => setForm({ ...form, [name]: value });

  const roomList = rooms.data || [];
  const room = roomList.find((item) => item.roomType === form.roomType);
  const nights =
    form.checkIn && form.checkOut
      ? Math.max(0, Math.round((new Date(form.checkOut) - new Date(form.checkIn)) / DAY))
      : 0;

  // --- price ---
  const listRate = Number(room?.price) || 0;
  const rateText = form.rate ?? String(listRate);
  const rate = parseAmount(rateText);
  const rateInvalid = Boolean(room) && (rate === null || !Number.isFinite(rate) || rate < 0);
  const specialRate = Boolean(room) && !rateInvalid && rate !== listRate;

  const amount = parseAmount(form.amount);
  const amountInvalid = !room && amount !== null && (!Number.isFinite(amount) || amount < 0);
  const advance = parseAmount(form.advance);
  const advanceInvalid =
    form.paymentStatus === "ADVANCED" && (advance === null || !Number.isFinite(advance) || advance <= 0);

  const units = form.rooms * nights;
  const hasRoomBill = Boolean(room) && nights > 0 && !rateInvalid;
  const listCharges = listRate * units;
  const subtotal = hasRoomBill ? rate * units : 0;
  const discount = hasRoomBill ? Math.max(0, listCharges - subtotal) : 0;
  const cgst = Math.round(subtotal * GST_RATE);
  const sgst = Math.round(subtotal * GST_RATE);

  const price = hasRoomBill
    ? { principal: subtotal, tax: cgst + sgst, total: subtotal + cgst + sgst }
    : !room && amount !== null && !amountInvalid
      ? { principal: amount, tax: 0, total: amount }
      : { principal: 0, tax: null, total: null };

  // what is still missing, so a disabled button is never a mystery
  const missing = [
    !form.name.trim() && "guest name",
    !(form.checkIn && form.checkOut && nights > 0) && "stay dates",
    rateInvalid && "a valid price a night",
    amountInvalid && "a valid amount",
    advanceInvalid && "the advance received",
  ].filter(Boolean);

  // the same room again clears it: a room is optional. A new room starts at
  // its own price.
  const pickRoom = (roomType) =>
    setForm({ ...form, roomType: form.roomType === roomType ? "" : roomType, rate: null });

  const status = PAYMENT_STATUSES.find((item) => item.value === form.paymentStatus);
  const roomsSetupPath = dashboardPath(PAGES.BOOKING_ROOMS_SETUP, { hid });

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (missing.length) return;

    const created = await run(
      createReservation({
        hid: String(hid),
        guest: {
          name: form.name.trim(),
          phone: form.phone.trim(),
          email: form.email.trim(),
          address: (form.address || "").trim(),
          city: "",
          country: "",
        },
        checkIn: form.checkIn,
        checkOut: form.checkOut,
        adults: form.guests,
        children: 0,
        room: form.roomType ? { slot: form.roomType, qty: form.rooms } : null,
        price: {
          principal: Math.round(price.principal || 0),
          tax: Math.round(price.tax || 0),
          total: price.total === null ? null : Math.round(price.total),
          // how much under the room's own price it was sold for
          discount: Math.round(discount),
        },
        payment: {
          status: form.paymentStatus,
          mode: form.paymentMode,
          amountPaid:
            form.paymentStatus === "ADVANCED"
              ? Math.round(advance)
              : form.paymentStatus === "SUCCESS"
                ? Math.round(price.total || 0)
                : 0,
        },
        specialRequest: form.specialRequests,
        // where it was made and by whom (gian-new takes the email from the login)
        createdVia: fromLead ? "lead" : "reservation_desk",
        createdByName: authUser?.userName || authUser?.displayName || "",
        ...(lead?._id && /^[a-f0-9]{24}$/i.test(String(lead._id)) && { leadId: String(lead._id) }),
        ...(lead?.guest_id && { guestId: String(lead.guest_id) }),
      }),
      { success: "Booking created", error: "Could not create the booking." },
    );
    if (created) {
      onCreated?.(created?.bookingId || created?.data?.bookingId || null);
      onClose();
    }
  };

  return (
    <Dialog
      open={open}
      onClose={onClose}
      size="wide"
      title={fromLead ? "Convert to booking" : "New booking"}
      description="Only the guest name and the stay dates are needed. Everything else can be added now or later."
    >
      <form
        onSubmit={handleSubmit}
        noValidate
        className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_18rem]"
      >
        <div className="space-y-4">
          <FormCard icon={User} title="Guest" subtitle={fromLead ? "Filled in from the lead." : "Who is staying."}>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Guest name *">
                <Input value={form.name} onChange={setField("name")} placeholder="Full name" />
              </Field>
              <Field label="Phone number">
                <Input type="tel" value={form.phone} onChange={setField("phone")} placeholder="+91 98765 43210" />
              </Field>
              <Field label="Email">
                <Input type="email" value={form.email} onChange={setField("email")} placeholder="name@example.com" />
              </Field>
              <Field label="Address">
                <Input value={form.address} onChange={setField("address")} placeholder="City or full address" />
              </Field>
            </div>
          </FormCard>

          <FormCard icon={CalendarDays} title="Stay">
            <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_9rem_9rem]">
              <Field
                label="Check-in → check-out *"
                as="div"
                hint={
                  nights > 0
                    ? `${formatDay(form.checkIn)} → ${formatDay(form.checkOut)} · ${plural(nights, "night")}`
                    : form.checkIn
                      ? "Now pick the check-out day."
                      : "Pick the check-in day, then the check-out day."
                }
              >
                <DatePicker
                  mode="range"
                  aria-label="Stay dates"
                  placeholder="Select check-in and check-out"
                  min={today()}
                  value={{ start: form.checkIn, end: form.checkOut }}
                  onChange={({ start, end }) =>
                    setForm({
                      ...form,
                      checkIn: start,
                      // the same day twice is not a stay
                      checkOut: end && end !== start ? end : "",
                    })
                  }
                />
              </Field>
              <Counter label="Guests" value={form.guests} onChange={setValue("guests")} />
              <Counter label="Rooms" value={form.rooms} onChange={setValue("rooms")} />
            </div>
          </FormCard>

          <FormCard
            icon={BedDouble}
            title="Room"
            subtitle="Pick a room and its price fills in by itself, so nobody has to type it."
          >
            {rooms.isLoading ? (
              <div className="grid gap-2 sm:grid-cols-2">
                <Skeleton className="h-16" />
                <Skeleton className="h-16" />
              </div>
            ) : rooms.isError ? (
              <p className="text-sm text-app-text-muted">
                Could not load your rooms. You can still save the booking without one.{" "}
                <button type="button" onClick={rooms.refetch} className="font-medium text-blue-600 underline dark:text-blue-400">
                  Try again
                </button>
              </p>
            ) : roomList.length === 0 ? (
              <div className="flex gap-3 rounded-lg border border-blue-500/20! bg-blue-500/5 p-4">
                <Icon icon={Lightbulb} size="sm" className="mt-0.5 shrink-0 text-blue-600 dark:text-blue-400" />
                <div className="space-y-1.5 text-sm">
                  <p className="font-medium text-app-text">Add your rooms once, save time on every booking</p>
                  <p className="text-app-text-muted">
                    With your rooms set up, the price fills in by itself and the
                    Front desk can show which room each guest is in. For now, you
                    can enter the amount below.
                  </p>
                  <Link
                    to={roomsSetupPath}
                    className="inline-flex items-center gap-1 font-medium text-blue-600 hover:underline dark:text-blue-400"
                  >
                    Set up rooms <Icon icon={ArrowRight} size={14} />
                  </Link>
                </div>
              </div>
            ) : (
              <div
                role="radiogroup"
                aria-label="Room"
                className="grid max-h-64 gap-2 overflow-y-auto sm:grid-cols-2"
              >
                {roomList.map((item) => (
                  <RoomOption
                    key={item.roomType}
                    room={item}
                    selected={item.roomType === form.roomType}
                    onSelect={() => pickRoom(item.roomType)}
                  />
                ))}
              </div>
            )}
          </FormCard>

          <FormCard
            icon={IndianRupee}
            title="Price & payment"
            subtitle={
              room
                ? "Selling for less than the room price? Change the price a night."
                : "Enter the total if you know it, or leave it empty."
            }
          >
            <div className="space-y-4">
              <div className="grid gap-3 sm:grid-cols-2">
                {room ? (
                  <Field
                    label="Price a night"
                    error={rateInvalid ? "Enter a price of 0 or more." : undefined}
                    hint={
                      specialRate ? (
                        <span>
                          Room price {formatAmount(listRate)}.{" "}
                          <button
                            type="button"
                            className="font-medium text-blue-600 underline dark:text-blue-400"
                            onClick={() => setForm({ ...form, rate: null })}
                          >
                            Use room price
                          </button>
                        </span>
                      ) : (
                        "The room price. GST is added on top."
                      )
                    }
                  >
                    <MoneyInput
                      value={rateText}
                      onChange={setValue("rate")}
                      invalid={rateInvalid}
                      placeholder={String(listRate)}
                    />
                  </Field>
                ) : (
                  <Field
                    label="Total amount"
                    error={amountInvalid ? "Enter an amount of 0 or more." : undefined}
                    hint="Including taxes. Optional."
                  >
                    <MoneyInput
                      value={form.amount}
                      onChange={setValue("amount")}
                      invalid={amountInvalid}
                      placeholder="e.g. 12,000"
                    />
                  </Field>
                )}
                <Field label="Payment mode">
                  <Select
                    aria-label="Payment mode"
                    options={PAYMENT_MODES}
                    value={form.paymentMode}
                    onChange={setField("paymentMode")}
                  />
                </Field>
              </div>
              <div>
                <span className="mb-1.5 block text-xs font-medium text-app-text-muted">
                  Payment status
                </span>
                <StatusPicker value={form.paymentStatus} onChange={setValue("paymentStatus")} />
              </div>
              {form.paymentStatus === "ADVANCED" && (
                <Field
                  label="Advance received"
                  error={advanceInvalid && form.advance !== "" ? "Enter the amount received." : undefined}
                  hint="What the guest has paid so far."
                >
                  <MoneyInput
                    value={form.advance}
                    onChange={setValue("advance")}
                    invalid={advanceInvalid && form.advance !== ""}
                    placeholder="e.g. 5,000"
                  />
                </Field>
              )}
            </div>
          </FormCard>

          <FormCard icon={MessageSquareText} title="Special requests">
            <Textarea
              rows={2}
              aria-label="Special requests"
              value={form.specialRequests}
              onChange={setField("specialRequests")}
              placeholder="Early check-in, extra bed, airport pickup…"
            />
          </FormCard>
        </div>

        <aside className="h-fit space-y-4 rounded-xl border border-app-border! bg-app-surface-secondary p-5 lg:sticky lg:top-0">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-app-text-muted">
              Booking summary
            </p>
            <p className="mt-1 truncate text-base font-semibold text-app-text">
              {form.name.trim() || "New guest"}
            </p>
          </div>

          <div className="space-y-2 border-t border-app-border! pt-4">
            <SummaryLine label="Stay">
              {nights > 0
                ? `${formatDay(form.checkIn)} → ${formatDay(form.checkOut)}`
                : "Dates not picked"}
            </SummaryLine>
            {nights > 0 && <SummaryLine label="Nights">{nights}</SummaryLine>}
            <SummaryLine label="Guests">
              {`${plural(form.guests, "guest")} · ${plural(form.rooms, "room")}`}
            </SummaryLine>
            <SummaryLine label="Room">{room?.roomName || "Not assigned"}</SummaryLine>
            {lead?.assignee && <SummaryLine label="Lead assigned to">{lead.assignee}</SummaryLine>}
            {(authUser?.userName || authUser?.displayName) && (
              <SummaryLine label={fromLead ? "Converted by" : "Booked by"}>
                {authUser.userName || authUser.displayName}
              </SummaryLine>
            )}
          </div>

          <div className="border-t border-app-border! pt-4">
            {hasRoomBill ? (
              <dl className="space-y-2 text-sm">
                <BillRow label={`Room charges (${plural(units, "room night")})`}>
                  {formatAmount(listCharges)}
                </BillRow>
                {discount > 0 && (
                  <BillRow label="Special price" tone="good">
                    −{formatAmount(discount)}
                  </BillRow>
                )}
                <BillRow label="CGST @ 6%">{formatAmount(cgst)}</BillRow>
                <BillRow label="SGST @ 6%">{formatAmount(sgst)}</BillRow>
              </dl>
            ) : (
              <p className="text-sm text-app-text-muted">
                {room
                  ? "Pick the dates to see the bill."
                  : "No room picked. The total you enter is saved as it is."}
              </p>
            )}

            <div className="mt-4 flex items-end justify-between gap-3 rounded-lg bg-app-surface p-3">
              <div>
                <p className="text-xs text-app-text-muted">Total</p>
                <p className="text-xl font-semibold tabular-nums text-app-text">
                  {price.total !== null ? formatAmount(price.total) : "—"}
                </p>
              </div>
              <Badge tone={status?.tone}>{status?.label}</Badge>
            </div>
          </div>

          <div className="space-y-2">
            <Button type="submit" className="w-full" disabled={missing.length > 0} loading={isLoading}>
              Create booking
            </Button>
            <Button variant="secondary" className="w-full" onClick={onClose}>
              Cancel
            </Button>
            {missing.length > 0 && (
              <p className="text-center text-xs text-app-text-muted">
                Still needed: {missing.join(", ")}
              </p>
            )}
          </div>
        </aside>
      </form>
    </Dialog>
  );
};

export default ConvertToBookingDialog;
