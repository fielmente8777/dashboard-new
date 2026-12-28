import { RefreshCw } from "lucide-react";
import { Link } from "react-router-dom";
import Button from "../../../components/ui/Button";
import Notice from "../../../components/ui/Notice";
import { useApiAction } from "../../../hooks/useApiAction";
import { useRefreshShopMutation } from "../../../redux/api/shopSalesApi";
import { integrationPath } from "../../../routes/paths";
import { isViewerSession } from "../../../utils/session";
import { ago, count } from "../shopFormat";

const host = (url) => String(url || "").replace(/^https?:\/\//, "");

// "villa.example · 1,240 orders · updated 12 min ago · Refresh", and what is wrong when
// the shop can't be read or its older orders are still arriving.
const ShopStatus = ({ shop, canManage, refetch, googleSyncing }) => {
  const run = useApiAction();
  const [refresh, { isLoading }] = useRefreshShopMutation();
  const { history } = shop;
  const importing = !history.done;

  const readNow = async () => {
    const started = await run(refresh(shop.hid), { success: "Reading new orders", error: "The shop could not be read. Try again in a minute." });
    // new orders usually take a few seconds; after that the page checks every 30 seconds
    if (started) setTimeout(refetch, 6000);
  };

  const manage = canManage && !isViewerSession() && (
    <Link to={integrationPath("woocommerce")}>
      <Button size="sm" variant="secondary">
        {shop.needsKey ? "Add a new key" : "Check the connection"}
      </Button>
    </Link>
  );

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-app-text-muted">
        <span className="min-w-0">
          <a href={shop.url} target="_blank" rel="noopener noreferrer" className="font-medium text-app-text hover:underline">
            {host(shop.url)}
          </a>{" "}
          · {count(shop.orders)} orders saved
          {shop.lastSyncAt && ` · updated ${ago(shop.lastSyncAt)}, again every 30 minutes`}
          {googleSyncing && " · getting the latest Google Ads spend…"}
        </span>
        {!isViewerSession() && !importing && !shop.needsKey && (
          <Button size="sm" variant="ghost" icon={RefreshCw} loading={isLoading || shop.running} onClick={readNow}>
            Refresh
          </Button>
        )}
      </div>

      {importing && !shop.lastError && (
        <Notice title="Older orders are still arriving">
          {history.totalPages
            ? `Page ${count(Math.min(history.page, history.totalPages))} of ${count(history.totalPages)}. `
            : ""}
          The numbers below grow until this is done. You can leave this page; it goes on by itself.
        </Notice>
      )}
      {shop.lastError && (
        <Notice tone="warning" title={shop.needsKey ? "The shop needs a new key" : "New orders are not arriving"} actions={manage}>
          {shop.lastError}
          {shop.lastSyncAt && ` The numbers below are from ${ago(shop.lastSyncAt)}.`}
        </Notice>
      )}
    </div>
  );
};

export default ShopStatus;
