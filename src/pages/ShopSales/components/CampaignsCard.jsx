import { useState } from "react";
import { FaMeta } from "react-icons/fa6";
import { SiGoogleads } from "react-icons/si";
import Badge from "../../../components/ui/Badge";
import Button from "../../../components/ui/Button";
import Card from "../../../components/ui/Card";
import DataTable from "../../../components/ui/DataTable";
import Segmented from "../../../components/ui/Segmented";
import { count, money } from "../shopFormat";
import { times } from "../shopMath";

const SHOW = 12;
const PLATFORMS = [
  { value: "all", label: "All" },
  { value: "google", label: "Google" },
  { value: "meta", label: "Meta" },
];
const TONE = { Active: "green", Paused: "gray", Removed: "gray" };
const right = "text-right tabular-nums";

// Every campaign of both platforms: what it cost and what the shop sold from it.
const CampaignsCard = ({ campaigns, shopCurrency, waitingForMeta, importing }) => {
  const [platform, setPlatform] = useState("all");
  const [all, setAll] = useState(false);
  const rows = platform === "all" ? campaigns : campaigns.filter((c) => c.platform === platform);

  const columns = [
    {
      key: "name",
      header: "Campaign",
      render: (c) => (
        <span className="flex max-w-72 items-center gap-2 sm:max-w-96">
          {c.platform === "google" ? (
            <SiGoogleads className="size-4 shrink-0 text-[#4285F4]" title="Google Ads" />
          ) : (
            <FaMeta className="size-4 shrink-0 text-[#0281F0]" title="Meta ads" />
          )}
          <span className="truncate" title={c.name}>{c.name}</span>
          {c.status && c.status !== "—" && <Badge tone={TONE[c.status] || "amber"}>{c.status}</Badge>}
        </span>
      ),
    },
    { key: "spend", header: "Spend", className: right, render: (c) => (c.spend == null ? "—" : money(c.spend, c.currency)) },
    { key: "orders", header: "Orders", className: right, render: (c) => count(c.orders) },
    { key: "sales", header: "Shop sales", className: `${right} font-medium`, render: (c) => money(c.sales, shopCurrency) },
    { key: "roas", header: "Return", className: right, render: (c) => (importing ? "—" : times(c.roas)) },
    { key: "reported", header: "Platform reports", className: right, render: (c) => (c.reported == null ? "—" : money(c.reported, c.currency)) },
  ];

  return (
    <Card
      title="Campaigns"
      description={`Spend and the shop orders each one brought${waitingForMeta ? " · Meta is still loading" : ""}`}
      actions={<Segmented label="Platform" options={PLATFORMS} value={platform} onChange={setPlatform} />}
    >
      <DataTable
        columns={columns}
        rows={all ? rows : rows.slice(0, SHOW)}
        rowKey={(c) => `${c.platform}:${c.id || c.name}`}
        emptyMessage="No campaign spent or sold anything in these dates."
      />
      {rows.length > SHOW && (
        <Button size="sm" variant="ghost" className="mt-2" onClick={() => setAll(!all)}>
          {all ? "Show fewer" : `Show all ${rows.length}`}
        </Button>
      )}
      <p className="mt-3 text-xs text-app-text-muted">
        &quot;Platform reports&quot; is what Google or Meta count themselves. It can include room bookings and people who only saw
        an ad, so it is often higher than the shop&apos;s own orders.
      </p>
    </Card>
  );
};

export default CampaignsCard;
