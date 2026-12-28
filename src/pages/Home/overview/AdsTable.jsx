import { FaMeta } from "react-icons/fa6";
import { SiGoogleads } from "react-icons/si";
import { Link } from "react-router-dom";
import Button from "../../../components/ui/Button";
import Card from "../../../components/ui/Card";
import DataTable from "../../../components/ui/DataTable";
import { PAGES, dashboardPath } from "../../../routes/paths";
import { count, day, money } from "../../ShopSales/shopFormat";
import { times } from "../../ShopSales/shopMath";

const right = "text-right tabular-nums";
const NAMES = {
  google: { label: "Google Ads", icon: SiGoogleads, color: "#4285F4", page: PAGES.GOOGLE_ADS_INSIGHTS },
  meta: { label: "Meta ads", icon: FaMeta, color: "#0281F0", page: PAGES.META_INSIGHTS },
};
const known = (value, show = count) => (value == null ? "—" : show(value));

const Platform = ({ row }) => {
  const name = NAMES[row.key];
  if (!name) return <span className="font-semibold">Total</span>;
  const Glyph = name.icon;
  return (
    <Link to={dashboardPath(name.page)} className="flex items-center gap-2 font-medium hover:underline">
      <Glyph aria-hidden style={{ color: name.color }} className="size-4 shrink-0" /> {name.label}
    </Link>
  );
};

// What each ad platform cost and brought, side by side.
const AdsTable = ({ rows, shopCurrency, importing, loading, metaLoading, metaFailed, onRetryMeta }) => {
  const strong = (row, text) => (row.key === "total" ? <span className="font-semibold">{text}</span> : text);
  const columns = [
    { key: "platform", header: "Platform", render: (r) => <Platform row={r} /> },
    { key: "spend", header: "Spend", className: right, render: (r) => strong(r, money(r.spend, r.currency)) },
    { key: "impressions", header: "Shown", className: right, render: (r) => strong(r, known(r.impressions)) },
    { key: "clicks", header: "Clicks", className: right, render: (r) => strong(r, known(r.clicks)) },
    { key: "cpc", header: "Cost per click", className: right, render: (r) => strong(r, known(r.cpc, (v) => money(v, r.currency))) },
    ...(shopCurrency
      ? [
          { key: "orders", header: "Shop orders", className: right, render: (r) => strong(r, count(r.orders)) },
          { key: "sales", header: "Shop sales", className: right, render: (r) => strong(r, money(r.sales, shopCurrency)) },
          { key: "roas", header: "Return", className: right, render: (r) => strong(r, importing ? "—" : times(r.roas)) },
        ]
      : []),
    { key: "reported", header: "Platform reports", className: right, render: (r) => strong(r, known(r.reported, (v) => money(v, r.currency))) },
  ];
  const knownFrom = rows.find((r) => r.key === "google")?.knownFrom;
  return (
    <Card title="Google and Meta ads" description="What you spent and what it brought">
      <DataTable
        columns={columns}
        rows={rows}
        rowKey={(r) => r.key}
        loading={loading && rows.length === 0}
        skeletonRows={3}
        emptyMessage="No ad account is connected yet."
      />
      {metaLoading && (
        <p className="mt-3 text-xs text-app-text-muted">Reading Meta. The first time for these dates can take up to a minute.</p>
      )}
      {metaFailed && (
        <p className="mt-3 flex flex-wrap items-center gap-2 text-xs text-app-warning">
          Meta did not answer just now.
          <Button size="sm" variant="ghost" onClick={onRetryMeta}>
            Try again
          </Button>
        </p>
      )}
      <p className="mt-3 text-xs text-app-text-muted">
        &quot;Platform reports&quot; is the sales value Google or Meta count themselves. It can include room bookings
        {shopCurrency ? ", which are not shop orders" : ""}.
        {knownFrom && ` Google spend is known from ${day(knownFrom)}; its orders and sales count from that day too.`}
      </p>
    </Card>
  );
};

export default AdsTable;
