import { useEffect, useState } from "react";
import Badge from "../../../components/ui/Badge";
import Card from "../../../components/ui/Card";
import DataTable from "../../../components/ui/DataTable";
import { Select } from "../../../components/ui/Field";
import { ErrorState } from "../../../components/ui/States";
import TablePagination from "../../../components/ui/TablePagination";
import { getApiErrorMessage } from "../../../redux/api/baseApi";
import { useGetShopOrdersQuery } from "../../../redux/api/shopSalesApi";
import { day, money } from "../shopFormat";
import { channelLabel } from "../shopMath";

const LIMIT = 20;
const right = "text-right tabular-nums";
const words = (status) => {
  const text = String(status || "").replace(/[-_]/g, " ");
  return text.charAt(0).toUpperCase() + text.slice(1);
};
const products = (items = []) => items.map((i) => (i.qty > 1 ? `${i.qty} × ${i.name}` : i.name)).join(", ");

// The orders themselves, newest first. The buyer is never shown: gian does not keep it.
const OrdersCard = ({ hid, range, channels, campaignNames }) => {
  const [page, setPage] = useState(1);
  const [channel, setChannel] = useState("");
  useEffect(() => setPage(1), [hid, range.start, range.end, channel]);
  const orders = useGetShopOrdersQuery({ hid, since: range.start, until: range.end, page, limit: LIMIT, channel });
  const data = orders.currentData;

  const columns = [
    { key: "day", header: "Date", className: "whitespace-nowrap", render: (o) => day(o.day) },
    { key: "number", header: "Order", className: "tabular-nums", render: (o) => `#${o.number}` },
    { key: "items", header: "Bought", render: (o) => <span className="block max-w-64 truncate" title={products(o.items)}>{products(o.items) || "—"}</span> },
    {
      key: "channel",
      header: "Came from",
      render: (o) => (
        <span className="block max-w-56">
          <span className="block truncate">{channelLabel(o.channel)}</span>
          {o.campaign && ["google_ads", "meta_ads", "campaign", "email"].includes(o.channel) && (
            <span className="block truncate text-xs text-app-text-muted" title={campaignNames.get(o.campaign) || o.campaign}>
              {campaignNames.get(o.campaign) || o.campaign}
            </span>
          )}
        </span>
      ),
    },
    { key: "status", header: "Status", render: (o) => <Badge tone={o.sale ? "green" : "gray"}>{words(o.status)}</Badge> },
    {
      key: "net",
      header: "Total",
      className: `${right} font-medium`,
      render: (o) => (
        <span title={o.refunded ? `${money(o.total, o.currency)}, ${money(o.refunded, o.currency)} refunded` : undefined}>
          {money(o.net, o.currency)}
          {o.refunded > 0 && <span className="block text-xs font-normal text-app-text-muted">after refund</span>}
        </span>
      ),
    },
  ];

  return (
    <Card
      title="Orders"
      description="Newest first. Buyers' names and contacts stay in your shop"
      actions={
        <Select
          aria-label="Came from"
          className="w-full sm:w-56"
          value={channel}
          onChange={(e) => setChannel(e.target.value)}
          options={[{ value: "", label: "All orders" }, ...channels.map((c) => ({ value: c.channel, label: channelLabel(c.channel) }))]}
        />
      }
    >
      {orders.isError && !data ? (
        <ErrorState message={getApiErrorMessage(orders.error, "The orders could not be loaded.")} onRetry={orders.refetch} />
      ) : (
        <div className="space-y-3">
          <DataTable columns={columns} rows={data?.rows || []} loading={!data} rowKey={(o) => o.orderId} emptyMessage="No orders in these dates." />
          <TablePagination page={page} total={data?.total || 0} limit={LIMIT} onPageChange={setPage} itemLabel="orders" />
        </div>
      )}
    </Card>
  );
};

export default OrdersCard;
