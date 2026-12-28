import { ExternalLink, KeyRound, RefreshCw } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router-dom";
import Button from "../../components/ui/Button";
import Card from "../../components/ui/Card";
import Detail from "../../components/ui/Detail";
import Dialog from "../../components/ui/Dialog";
import { Field, FieldError, Input } from "../../components/ui/Field";
import { useToast } from "../../context/ToastContext";
import { useApiAction } from "../../hooks/useApiAction";
import { getApiErrorMessage } from "../../redux/api/baseApi";
import { useConnectShopMutation, useRefreshShopMutation, useStartShopApprovalMutation } from "../../redux/api/shopSalesApi";
import { dashboardPath } from "../../routes/paths";
import { HealthCard } from "./IntegrationPanels";

const when = (value) =>
  value
    ? new Date(value).toLocaleString("en-IN", { day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit" })
    : "";

// Connecting the hotel's WooCommerce shop. The easy way is the shop's own Approve page, which
// makes a read-only key and sends it to gian. Pasting a key stays as the other way.
export const WooCommerceDialog = ({ open, shop, oneClick, onClose, onConnected }) => (
  <Dialog
    open={open}
    onClose={onClose}
    title={shop ? "Change the shop's key" : "Connect your WooCommerce shop"}
    description="Eazotel only reads the orders. Buyers' names, emails, phones and addresses are never copied."
  >
    {/* mounted only while open, so a typed key is gone when it closes */}
    {open && <WooCommerceForm shop={shop} oneClick={oneClick} onClose={onClose} onConnected={onConnected} />}
  </Dialog>
);

const WooCommerceForm = ({ shop, oneClick, onClose, onConnected }) => {
  const { showToast } = useToast();
  const [connect, connecting] = useConnectShopMutation();
  const [startApproval, starting] = useStartShopApprovalMutation();
  const [paste, setPaste] = useState(!oneClick);
  const [leaving, setLeaving] = useState(false);
  const [form, setForm] = useState({ url: shop?.url || "", consumerKey: "", consumerSecret: "" });
  const [problem, setProblem] = useState("");
  const busy = connecting.isLoading || starting.isLoading || leaving;
  const set = (name) => (e) => {
    setProblem("");
    setForm({ ...form, [name]: e.target.value });
  };
  const complete = form.url.trim() && (!paste || (form.consumerKey.trim() && form.consumerSecret.trim()));

  const submit = async (e) => {
    e.preventDefault();
    setProblem("");
    const hid = localStorage.getItem("hid");
    try {
      if (paste) {
        await connect({ hid, ...form }).unwrap();
        showToast({ message: "Shop connected. Its orders are arriving now." });
        onConnected();
        return;
      }
      const { url } = await startApproval({ hid, url: form.url }).unwrap();
      // same tab: the shop sends the person back to this page
      setLeaving(true);
      window.location.href = url;
    } catch (error) {
      setProblem(getApiErrorMessage(error, "The shop could not be reached. Try again in a minute."));
    }
  };

  return (
    <form onSubmit={submit} className="space-y-4">
      <Field label="Website address">
        <Input value={form.url} onChange={set("url")} placeholder="https://yourhotel.com" inputMode="url" autoComplete="off" disabled={busy} />
      </Field>
      {paste ? (
        <>
          <Field label="Consumer key" hint="In WordPress: WooCommerce → Settings → Advanced → REST API → Add key, with Read permission">
            <Input value={form.consumerKey} onChange={set("consumerKey")} placeholder="ck_…" autoComplete="off" spellCheck={false} disabled={busy} />
          </Field>
          <Field label="Consumer secret">
            <Input type="password" value={form.consumerSecret} onChange={set("consumerSecret")} placeholder="cs_…" autoComplete="new-password" disabled={busy} />
          </Field>
        </>
      ) : (
        <p className="text-sm text-app-text-muted">
          Next, your own website opens. Sign in there as its administrator and click <strong className="text-app-text">Approve</strong>. You
          come back here by yourself.
        </p>
      )}
      {shop && <p className="text-xs text-app-text-muted">Another address replaces this shop and its saved orders.</p>}
      <FieldError>{problem}</FieldError>
      <div className="flex flex-wrap items-center justify-between gap-2">
        {oneClick ? (
          <button
            type="button"
            disabled={busy}
            onClick={() => {
              setProblem("");
              setPaste(!paste);
            }}
            className="text-xs font-medium text-blue-600 hover:underline disabled:opacity-50 dark:text-blue-400"
          >
            {paste ? "Approve in the shop instead" : "I have a key to paste"}
          </button>
        ) : (
          <span />
        )}
        <div className="flex gap-2">
          <Button variant="secondary" onClick={onClose} disabled={busy}>
            Cancel
          </Button>
          <Button type="submit" loading={busy} disabled={!complete}>
            {busy ? "Checking the shop…" : paste ? (shop ? "Save key" : "Connect") : "Continue to my shop"}
          </Button>
        </div>
      </div>
    </form>
  );
};

export const WooCommercePanel = ({ app, integrations }) => {
  const run = useApiAction();
  const [refresh, { isLoading }] = useRefreshShopMutation();
  const { query, checks } = integrations.health.woocommerce;
  const { shop, canManage } = query.currentData || {};
  if (!shop) return null;

  const changeKey = canManage && (
    <Button size="sm" variant="secondary" icon={KeyRound} onClick={integrations.editShopKey}>
      Change key
    </Button>
  );
  const readNow = () =>
    run(refresh(localStorage.getItem("hid")), { success: "Reading new orders", error: "The shop could not be read. Try again in a minute." });

  return (
    <div className="space-y-5">
      <HealthCard
        checks={checks}
        actions={{ key: changeKey }}
        description="As of the last time the shop was read."
      />
      <Card
        title="Shop"
        description="The key only reads, and is saved encrypted. Buyers' details stay in the shop."
        actions={
          <div className="flex flex-wrap gap-2">
            {!shop.needsKey && shop.history.done && (
              <Button size="sm" variant="ghost" icon={RefreshCw} loading={isLoading || shop.running} onClick={readNow}>
                Read new orders
              </Button>
            )}
            {changeKey}
          </div>
        }
      >
        <dl className="grid gap-4 sm:grid-cols-2">
          <Detail label="Name">{shop.name}</Detail>
          <Detail label="Address">
            <a href={shop.url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 hover:underline">
              {shop.url.replace(/^https?:\/\//, "")} <ExternalLink className="size-3" />
            </a>
          </Detail>
          <Detail label="Key">
            <span className="font-mono">ck_…{shop.last4}</span>
          </Detail>
          <Detail label="Orders from">{shop.history.from && new Date(shop.history.from).toLocaleDateString("en-IN", { month: "long", year: "numeric" })}</Detail>
          <Detail label="Connected by">{shop.addedBy}</Detail>
          <Detail label="Connected on">{when(shop.createdAt)}</Detail>
        </dl>
        <Link to={dashboardPath(app.openPage)} className="mt-4 inline-block text-sm font-medium text-blue-600 hover:underline dark:text-blue-400">
          See the sales
        </Link>
      </Card>
    </div>
  );
};
