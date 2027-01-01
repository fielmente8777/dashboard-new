import { Banknote, BedDouble, CircleCheck, UserPlus } from "lucide-react";
import { Link } from "react-router-dom";
import { formatDate, formatNumber } from "../../pages/EmailMarketing/emailUtils.js";
import { leadViewPath } from "../../routes/paths";
import { formatMoney } from "../../utils/currency/CurrencyConverter.js";
import { fmtPct, pct } from "./analyticsFormat";
import { Kpi } from "./analyticsParts";

const byEmailNote = (n) => (n ? `${formatNumber(n)} matched by email` : "");

// A campaign's report, after the click: the leads and bookings it brought in, and who they are.
//   conversions  the report's `conversions` (null / missing: not known, nothing is shown)
//   clicked      how many people clicked
export default function CampaignConversions({ conversions: c, clicked, hid }) {
  if (!c) return null;

  return (
    <section className="rounded-xl border border-app-border! bg-app-surface px-3 py-3 sm:px-4">
      <h3 className="text-sm font-semibold text-app-text">After the click: leads and bookings</h3>
      <p className="text-xs text-app-text-muted">
        &ldquo;Email link&rdquo;: they came through this email&apos;s link. &ldquo;Matched by email&rdquo;: someone who clicked used the same email address
        within 30 days, so it is likely, not certain.
      </p>

      <div className="mt-3 grid grid-cols-2 gap-2.5 sm:gap-3 xl:grid-cols-4">
        <Kpi
          icon={UserPlus}
          tone="bg-violet-500/10 text-violet-600 dark:text-violet-400"
          label="Leads"
          value={formatNumber(c.leads)}
          caption={byEmailNote(c.leadsByEmail)}
        />
        <Kpi
          icon={CircleCheck}
          tone="bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"
          label="Converted leads"
          value={formatNumber(c.convertedLeads)}
          title="Leads of this email whose stage is Converted."
          caption={c.leads ? `${fmtPct(pct(c.convertedLeads, c.leads))} of leads` : ""}
        />
        <Kpi
          icon={BedDouble}
          tone="bg-blue-500/10 text-blue-600 dark:text-blue-400"
          label="Bookings"
          value={formatNumber(c.bookings)}
          title="Bookings saved in Eazotel. Bookings on another booking engine or an OTA can't be seen here."
          caption={[byEmailNote(c.bookingsByEmail), c.cancelled ? `${formatNumber(c.cancelled)} cancelled` : ""].filter(Boolean).join(" · ")}
        />
        <Kpi
          icon={Banknote}
          tone="bg-amber-500/10 text-amber-600 dark:text-amber-400"
          label="Booking value"
          value={formatMoney(c.revenue, { digits: 0 })}
          title="Total price of these bookings, without the cancelled ones."
          caption="without cancelled"
        />
      </div>

      {c.rows.length > 0 ? (
        <ul className="mt-3 max-h-80 divide-y divide-app-border overflow-y-auto">
          {c.rows.map((row) => (
            <li key={`${row.type}-${row.id}`} className="flex items-center justify-between gap-3 py-2 text-sm">
              <span className="min-w-0">
                <span className="block truncate text-app-text">
                  {row.type === "lead" ? (
                    <Link to={leadViewPath(row.id, { hid, query: { hid } })} className="font-medium text-blue-600 hover:underline dark:text-blue-400">
                      {row.name || row.email || "No name"}
                    </Link>
                  ) : (
                    <span className="font-medium">{row.name || row.email || "No name"}</span>
                  )}
                </span>
                <span className="block truncate text-xs text-app-text-muted">
                  {row.type === "lead" ? "Lead" : `Booking ${row.bookingId || ""}`} · {formatDate(row.at, true)} ·{" "}
                  {row.matchedBy === "link" ? "Email link" : "Matched by email"}
                </span>
              </span>
              <span className="shrink-0 text-right text-xs text-app-text-muted">
                {row.type === "booking" && <b className="block text-sm tabular-nums text-app-text">{formatMoney(row.value, { digits: 0 })}</b>}
                {row.stage}
              </span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-3 text-sm text-app-text-muted">{clicked ? "No leads or bookings from this email yet." : "Nobody has clicked yet."}</p>
      )}
      {c.leads + c.bookings + c.cancelled > c.rows.length && (
        <p className="mt-2 text-xs text-app-text-muted">Showing the newest {formatNumber(c.rows.length)}.</p>
      )}
      {c.truncated && (
        <p className="mt-2 text-xs text-app-text-muted">
          This property has a lot of leads or bookings since this email, so only the newest 20,000 of each were checked. The real numbers may be higher.
        </p>
      )}
    </section>
  );
}
