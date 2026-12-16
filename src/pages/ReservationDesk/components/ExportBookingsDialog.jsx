import { BarChart3, Download } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { useSelector } from "react-redux";
import Button from "../../../components/ui/Button";
import DateRange from "../../../components/ui/DateRange";
import Dialog from "../../../components/ui/Dialog";
import CustomDropdown from "../../../components/ui/Dropdown";
import { Field } from "../../../components/ui/Field";
import Icon from "../../../components/ui/Icon";
import Segmented from "../../../components/ui/Segmented";
import { Skeleton } from "../../../components/ui/States";
import { useToast } from "../../../context/ToastContext";
import { Sources } from "../../../data/constant";
import { useGetBookingsQuery } from "../../../redux/api/bookingApi";
import { useGetTeamUsersQuery } from "../../../redux/api/callsApi";
import { formatRange } from "../../../utils/datePresets";
import { BookingReport } from "../bookingReport";
import { getStayStatus } from "../constants";
import { formatMoney } from "../../../utils/currency/CurrencyConverter.js";

const DATE_BY = [
  { value: "booked", label: "Booked on" },
  { value: "checkIn", label: "Check-in" },
];

const PAYMENT_OPTIONS = Object.entries(BookingReport.PAYMENT_GROUPS).map(([value, group]) => ({
  value,
  label: group.label,
}));

const VIA_OPTIONS = [
  { value: "lead", label: "Lead conversion" },
  { value: "reservation_desk", label: "Reservation desk" },
  { value: "other", label: "Booking engine / other" },
];

const SOURCE_LABELS = Object.fromEntries(Sources.map((s) => [s.value, s.label]));

const EMPTY_FILTERS = { from: "", to: "", dateBy: "booked", payment: [], via: [] };

// on screen: the currency picked in the top bar (the Excel file stays in rupees)
const rupees = (n) => formatMoney(Number(n || 0), { digits: 0 });
const count = (n) => Number(n || 0).toLocaleString("en-IN");

const Stat = ({ label, value, caption }) => (
  <div className="min-w-0 rounded-lg border border-app-border! bg-app-surface p-3">
    <p className="truncate text-xs text-app-text-muted">{label}</p>
    <p className="mt-1 truncate text-lg font-semibold tabular-nums text-app-text">{value}</p>
    {caption && <p className="truncate text-xs text-app-text-faint">{caption}</p>}
  </div>
);

// top rows of one breakdown, as a small table
const Breakdown = ({ title, rows, empty }) => (
  <div className="min-w-0 rounded-lg border border-app-border! bg-app-surface p-3">
    <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-app-text-muted">{title}</p>
    {rows.length === 0 ? (
      <p className="text-xs text-app-text-faint">{empty}</p>
    ) : (
      <ul className="space-y-1.5 text-sm">
        {rows.slice(0, 5).map((row) => (
          <li key={row.name} className="flex items-center justify-between gap-3">
            <span className="min-w-0 truncate text-app-text" title={row.name}>
              {row.name}
            </span>
            <span className="shrink-0 tabular-nums text-app-text-muted">
              {count(row.bookings)} · {rupees(row.value)}
            </span>
          </li>
        ))}
      </ul>
    )}
  </div>
);

// sheet columns wide enough for their longest value
const sizedSheet = (XLSX, rows) => {
  const sheet = XLSX.utils.json_to_sheet(rows);
  const headers = rows.length ? Object.keys(rows[0]) : [];
  sheet["!cols"] = headers.map((h) => ({
    wch: Math.min(48, Math.max(h.length, ...rows.map((r) => String(r[h] ?? "").length)) + 2),
  }));
  return sheet;
};

const groupRows = (rows, nameHeader) =>
  rows.map((r) => ({
    [nameHeader]: r.name,
    Bookings: r.bookings,
    Cancelled: r.cancelled,
    Nights: r.nights,
    "Booking value (₹)": r.value,
    "Fully paid (₹)": r.paid,
    "Average value (₹)": r.bookings - r.cancelled ? Math.round(r.value / (r.bookings - r.cancelled)) : 0,
  }));

// Export bookings with a detailed Excel report: a summary, every booking with who
// made it (converted by, lead assigned to, booked by), and breakdowns by month,
// channel, lead source, team member, room type and payment. The preview shows
// the same numbers before downloading.
const ExportBookingsDialog = ({ open, onClose, hid }) => {
  const { showToast } = useToast();
  const hotelName = useSelector((state) => state.userProfile.user?.Profile?.hotelName) || "Hotel";
  const authUser = useSelector((state) => state.userProfile.authUser);
  const [filters, setFilters] = useState(EMPTY_FILTERS);
  const [downloading, setDownloading] = useState(false);

  useEffect(() => {
    if (open) setFilters(EMPTY_FILTERS);
  }, [open]);

  // every booking of the hotel, whatever the page is filtered to
  const bookings = useGetBookingsQuery({ hid, filter: null }, { skip: !open || !hid });
  const users = useGetTeamUsersQuery(undefined, { skip: !open });

  // team members' emails -> names, so "Converted by" reads as a name
  const names = useMemo(() => {
    const map = {};
    for (const user of users.data || []) {
      if (user?.emailId) map[String(user.emailId).toLowerCase()] = user.userName || user.displayName || user.emailId;
    }
    if (authUser?.emailId) {
      map[String(authUser.emailId).toLowerCase()] ||= authUser.userName || authUser.displayName || authUser.emailId;
    }
    return map;
  }, [users.data, authUser]);

  const chosen = useMemo(
    () => BookingReport.filter(bookings.data || [], filters),
    [bookings.data, filters],
  );
  const report = useMemo(
    () => BookingReport.build(chosen, { names, sourceLabels: SOURCE_LABELS, dateBy: filters.dateBy }),
    [chosen, names, filters.dateBy],
  );
  const s = report.summary;
  const loading = bookings.isFetching || bookings.isUninitialized;

  const change = (changes) => setFilters((current) => ({ ...current, ...changes }));

  const filterText = [
    filters.from && filters.to
      ? `${filters.dateBy === "checkIn" ? "Check-in" : "Booked"} ${formatRange({ start: filters.from, end: filters.to })}`
      : "Any date",
    filters.payment.length
      ? filters.payment.map((p) => BookingReport.PAYMENT_GROUPS[p]?.label).join(", ")
      : "Any payment",
    filters.via.length ? filters.via.map((v) => VIA_OPTIONS.find((o) => o.value === v)?.label).join(", ") : "All channels",
  ].join(" · ");

  const download = async () => {
    setDownloading(true);
    try {
      const XLSX = await import("xlsx");
      const book = XLSX.utils.book_new();

      const summaryRows = [
        { Measure: "Hotel", Value: hotelName },
        { Measure: "Filters", Value: filterText },
        { Measure: "Made on", Value: new Date().toLocaleString("en-IN") },
        { Measure: "Bookings", Value: s.bookings },
        { Measure: "Active bookings", Value: s.active },
        { Measure: "Cancelled", Value: s.cancelled },
        { Measure: "Cancellation rate (%)", Value: s.cancellationRate },
        { Measure: "Booking value (₹, active)", Value: s.value },
        { Measure: "Fully paid (₹)", Value: s.paidValue },
        { Measure: "Advance paid bookings (₹ total)", Value: s.advanceValue },
        { Measure: "Not paid yet / pay at hotel (₹)", Value: s.unpaidValue },
        { Measure: "Bookings without an amount", Value: s.withoutAmount },
        { Measure: "Average booking value (₹)", Value: s.averageValue },
        { Measure: "Nights", Value: s.nights },
        { Measure: "Room nights", Value: s.roomNights },
        { Measure: "Average stay (nights)", Value: s.averageNights },
        { Measure: "Average rate per room night (₹)", Value: s.averageRate },
        { Measure: "Average days booked ahead", Value: s.averageLeadDays ?? "" },
        { Measure: "Guests", Value: s.guests },
        { Measure: "Bookings from leads", Value: s.fromLeads },
      ];
      XLSX.utils.book_append_sheet(book, sizedSheet(XLSX, summaryRows), "Summary");

      const rows = BookingReport.rows(chosen, {
        names,
        sourceLabels: SOURCE_LABELS,
        stayStatus: (b) => getStayStatus(b).label,
      });
      XLSX.utils.book_append_sheet(book, sizedSheet(XLSX, rows.length ? rows : [{ "Booking ID": "No bookings" }]), "Bookings");

      const sheets = [
        ["By month", report.byMonth, "Month"],
        ["By channel", report.byVia, "Made via"],
        ["By lead source", report.byLeadSource, "Lead source"],
        ["By team member", report.byConvertedBy, "Converted / booked by"],
        ["By lead assignee", report.byAssignedTo, "Lead assigned to"],
        ["By room type", report.byRoomType, "Room type"],
        ["By payment", report.byPayment, "Payment status"],
      ];
      for (const [name, data, header] of sheets) {
        const sheetRows = groupRows(data, header);
        XLSX.utils.book_append_sheet(book, sizedSheet(XLSX, sheetRows.length ? sheetRows : [{ [header]: "None" }]), name);
      }

      const stamp = new Date().toISOString().slice(0, 10);
      const safeName = hotelName.replace(/[^\w-]+/g, "-").replace(/^-|-$/g, "") || "hotel";
      XLSX.writeFile(book, `bookings-${safeName}-${stamp}.xlsx`);
      showToast({ message: `Exported ${count(chosen.length)} bookings.` });
      onClose();
    } catch {
      showToast({ message: "Could not make the report. Please try again.", type: "error" });
    } finally {
      setDownloading(false);
    }
  };

  return (
    <Dialog
      open={open}
      onClose={onClose}
      size="lg"
      title="Export bookings"
      description="A detailed Excel report: every booking with who made and converted it, plus analytics by month, channel, team member, room and payment."
    >
      <div className="space-y-4">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field label="Date" as="div" className="min-w-0">
            <div className="space-y-2">
              <Segmented
                label="Which date"
                options={DATE_BY}
                value={filters.dateBy}
                onChange={(dateBy) => change({ dateBy })}
              />
              <DateRange from={filters.from} to={filters.to} onChange={change} placeholder="Any date" />
            </div>
          </Field>
          <div className="grid min-w-0 grid-cols-1 gap-4">
            <Field label="Payment" className="min-w-0">
              <CustomDropdown
                multiple
                label={filters.payment}
                options={PAYMENT_OPTIONS}
                placeholder="Any payment"
                onChange={(payment) => change({ payment })}
              />
            </Field>
            <Field label="Made via" className="min-w-0">
              <CustomDropdown
                multiple
                label={filters.via}
                options={VIA_OPTIONS}
                placeholder="All channels"
                onChange={(via) => change({ via })}
              />
            </Field>
          </div>
        </div>

        <div className="rounded-xl border border-app-border! bg-app-surface-secondary p-3 sm:p-4">
          <div className="mb-3 flex items-center gap-2">
            <Icon icon={BarChart3} size="sm" className="text-blue-600 dark:text-blue-400" />
            <p className="text-sm font-semibold text-app-text">Preview</p>
            <p className="min-w-0 truncate text-xs text-app-text-muted">{filterText}</p>
          </div>

          {bookings.isError ? (
            <p className="text-sm text-red-500">
              Could not load the bookings.{" "}
              <button type="button" className="underline" onClick={bookings.refetch}>
                Try again
              </button>
            </p>
          ) : loading ? (
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {Array.from({ length: 4 }, (_, i) => (
                <Skeleton key={i} className="h-20" />
              ))}
            </div>
          ) : (
            <div className="space-y-3">
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                <Stat label="Bookings" value={count(s.bookings)} caption={`${count(s.cancelled)} cancelled`} />
                <Stat label="Booking value" value={rupees(s.value)} caption={`Avg ${rupees(s.averageValue)}`} />
                <Stat label="Fully paid" value={rupees(s.paidValue)} caption={`Advance ${rupees(s.advanceValue)}`} />
                <Stat
                  label="Room nights"
                  value={count(s.roomNights)}
                  caption={`${rupees(s.averageRate)} a room night`}
                />
              </div>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                <Breakdown title="By team member" rows={report.byConvertedBy} empty="No bookings made in the dashboard yet." />
                <Breakdown title="By channel" rows={report.byVia} empty="No bookings." />
                <Breakdown title="By lead assignee" rows={report.byAssignedTo} empty="No bookings from leads yet." />
                <Breakdown title="By room type" rows={report.byRoomType} empty="No bookings." />
              </div>
            </div>
          )}
        </div>

        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-xs text-app-text-muted">
            Excel file with 9 sheets: Summary, Bookings and 7 breakdowns.
          </p>
          <div className="grid grid-cols-2 gap-2 sm:flex">
            <Button variant="secondary" onClick={onClose}>
              Cancel
            </Button>
            <Button
              icon={Download}
              loading={downloading}
              disabled={loading || bookings.isError || chosen.length === 0}
              onClick={download}
            >
              Download
            </Button>
          </div>
        </div>
      </div>
    </Dialog>
  );
};

export default ExportBookingsDialog;
