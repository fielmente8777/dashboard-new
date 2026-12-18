import { Ban, ExternalLink, FileText, Zap } from "lucide-react";
import { useState } from "react";
import LowCreditBanner from "../../components/AiCredits/LowCreditBanner";
import { creditState, formatCredits, formatMoneyExact } from "../../components/AiCredits/aiCredits";
import Button from "../../components/ui/Button";
import Icon from "../../components/ui/Icon";
import PageShell from "../../components/ui/PageShell";
import { ErrorState, Skeleton } from "../../components/ui/States";
import { useToast } from "../../context/ToastContext";
import { getApiErrorMessage } from "../../redux/api/baseApi";
import {
  useCreateAiRechargeMutation,
  useGetAiCreditShopQuery,
  useGetAiWalletQuery,
  useVerifyAiRechargeMutation,
} from "../../redux/api/aiCreditsApi";
import { loadRazorpay } from "../../utils/razorpay";
import AllCredits, { AI_SECTION_ID } from "./components/AllCredits";
import RechargeDialog from "./components/RechargeDialog";
import RechargePackages from "./components/RechargePackages";
import TransactionHistory from "./components/TransactionHistory";
import UsageInsights from "./components/UsageInsights";
import WalletBalance from "./components/WalletBalance";
import CurrencySwitcher from "../../components/Currency/CurrencySwitcher";

const LoadingWallet = () => (
  <>
    <Skeleton className="h-16" />
    <Skeleton className="h-52" />
    <Skeleton className="h-80" />
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      {Array.from({ length: 4 }, (_, index) => (
        <Skeleton key={index} className="h-48" />
      ))}
    </div>
  </>
);

// Tenant > Credits & Wallet: every credit balance (AI, WhatsApp, calls, SEO),
// then the AI credits' usage, recharges and history.
const AiWallet = () => {
  const aiQuery = useGetAiWalletQuery();
  const { data, isLoading, error, refetch } = aiQuery;
  // packages with GST and the payment, from gian-new's billing (like plans)
  const { data: shop, refetch: refetchShop } = useGetAiCreditShopQuery();
  const packages = shop?.packages ?? [];
  // only the account owner (or an account admin) pays, as on the plans page
  const canRecharge = shop ? shop.canPay && shop.paymentsReady : false;
  const { showToast } = useToast();
  const [recharge, setRecharge] = useState({ open: false, pack: null });
  const [paying, setPaying] = useState(false);
  // Zoho Books (when the admin console has switched payments to it): the invoice to pay
  const [zohoInvoice, setZohoInvoice] = useState(null);
  const [createRecharge] = useCreateAiRechargeMutation();
  const [verifyRecharge] = useVerifyAiRechargeMutation();

  const wallet = data?.wallet;
  const suspended = wallet?.status === "suspended";
  const available = wallet?.availableCredits ?? 0;
  const state = creditState(available, data?.thresholds);

  const openRecharge = (pack = null) => setRecharge({ open: true, pack });
  const closeRecharge = () => setRecharge({ open: false, pack: null });

  // Razorpay checkout, the same way as plans. gian-new adds the credits only
  // after it has checked Razorpay's signature (or Razorpay's webhook says paid);
  // the browser's success callback alone adds nothing.
  const confirmRecharge = async (pack) => {
    setPaying(true);
    try {
      const order = await createRecharge(pack).unwrap();

      if (order.status === "invoice") {
        // opened from the click, so pop-up blockers let it through; the notice has the link too
        if (order.invoiceUrl) window.open(order.invoiceUrl, "_blank", "noopener");
        setZohoInvoice({
          number: order.invoiceNumber,
          url: order.invoiceUrl,
          totalPaise: order.totalPaise,
          credits: order.purchase?.credits ?? pack.credits,
        });
        closeRecharge();
        showToast({ type: "success", message: `Invoice ${order.invoiceNumber} created and emailed to you` });
        return;
      }

      if (!(await loadRazorpay())) {
        showToast({ type: "error", message: "Could not load the payment gateway. Check your connection." });
        return;
      }
      await new Promise((resolve) => {
        const rzp = new window.Razorpay({
          key: order.keyId,
          order_id: order.orderId,
          amount: order.amountPaise,
          currency: order.currency,
          name: "Eazotel AI wallet",
          description: order.description,
          prefill: { name: order.prefill?.name ?? undefined, email: order.prefill?.email ?? undefined },
          theme: { color: "#2563eb" },
          handler: async (response) => {
            try {
              const result = await verifyRecharge({
                razorpay_order_id: response.razorpay_order_id,
                razorpay_payment_id: response.razorpay_payment_id,
                razorpay_signature: response.razorpay_signature,
              }).unwrap();
              showToast(
                result.credited
                  ? { type: "success", message: `${formatCredits(result.credits)} added to your wallet` }
                  : { type: "info", message: "Payment received. The money will be added to your AI wallet as soon as it is confirmed." },
              );
            } catch {
              // the payment went through; the webhook still credits it
              showToast({ type: "info", message: "Payment received. Your balance will update shortly." });
            } finally {
              closeRecharge();
              refetch();
              refetchShop();
              resolve();
            }
          },
          modal: { ondismiss: () => resolve() },
        });
        rzp.on("payment.failed", (resp) =>
          showToast({ type: "error", message: resp?.error?.description || "Payment failed" }),
        );
        rzp.open();
      });
    } catch (err) {
      showToast({ type: "error", message: getApiErrorMessage(err, "Could not start the payment") });
    } finally {
      setPaying(false);
    }
  };

  return (
    <PageShell
      title="Credits & Wallet"
      description="Your balances, what the AI did for you and what it cost, and recharges"
      actions={
        <>
          <CurrencySwitcher />
          {data && !suspended && canRecharge && (
            <Button icon={Zap} onClick={() => openRecharge()}>
              Recharge AI wallet
            </Button>
          )}
        </>
      }
    >
      <AllCredits aiQuery={aiQuery} aiLevel={data ? state : null} />

      <h2 id={AI_SECTION_ID} className="scroll-mt-4 pt-2 text-base font-semibold text-app-text">
        AI wallet
      </h2>

      {isLoading && <LoadingWallet />}

      {error && (
        <ErrorState message={getApiErrorMessage(error, "Couldn't load your AI wallet.")} onRetry={refetch} />
      )}

      {data && (
        <>
          {suspended ? (
            <div role="alert" className="flex items-center gap-3 rounded-xl border border-red-500/40! bg-red-500/5 p-4">
              <Icon icon={Ban} className="text-red-600 dark:text-red-400" />
              <p className="text-sm text-app-text">
                <span className="font-semibold">Your AI wallet is suspended.</span>{" "}
                <span className="text-app-text-muted">AI services and recharges are paused. Contact Eazotel support.</span>
              </p>
            </div>
          ) : (
            <LowCreditBanner state={state} balance={available} onRecharge={canRecharge ? () => openRecharge() : undefined} />
          )}
          {zohoInvoice && (
            <div role="status" className="flex flex-wrap items-center gap-3 rounded-xl border border-blue-500/40! bg-blue-500/5 p-4">
              <FileText className="size-5 shrink-0 text-blue-600 dark:text-blue-400" aria-hidden />
              <p className="min-w-0 flex-1 text-sm text-app-text">
                <span className="font-semibold">Invoice {zohoInvoice.number}</span>{" "}
                <span className="text-app-text-muted">
                  for {formatMoneyExact(zohoInvoice.totalPaise / 100)} is ready and was emailed to you. Your{" "}
                  {formatCredits(zohoInvoice.credits)} is added as soon as it is paid.
                </span>
              </p>
              {zohoInvoice.url && (
                <a
                  href={zohoInvoice.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex h-9 shrink-0 items-center justify-center gap-2 rounded-lg bg-primary px-4 text-sm font-medium text-white transition hover:bg-primary/90 dark:bg-blue-600 dark:hover:bg-blue-500"
                >
                  <ExternalLink className="size-4" aria-hidden />
                  Pay invoice
                </a>
              )}
              <Button variant="secondary" onClick={() => setZohoInvoice(null)}>
                Close
              </Button>
            </div>
          )}
          <WalletBalance wallet={wallet} onRecharge={suspended || !canRecharge ? null : () => openRecharge()} />
          <UsageInsights />
          {!suspended && shop && (
            <RechargePackages
              packages={packages}
              gstPercent={shop.gstPercent}
              note={
                !shop.paymentsReady
                  ? "Online payments are not set up yet. Please contact Eazotel support."
                  : !shop.canPay
                    ? "Only the account owner can recharge AI credits."
                    : null
              }
              onRecharge={canRecharge ? openRecharge : null}
            />
          )}
          <TransactionHistory />

          <RechargeDialog
            open={recharge.open}
            packages={packages}
            gstPercent={shop?.gstPercent ?? 18}
            zoho={shop?.paymentProvider === "zoho"}
            initialPackage={recharge.pack}
            balance={available}
            busy={paying}
            onClose={closeRecharge}
            onConfirm={confirmRecharge}
          />
        </>
      )}
    </PageShell>
  );
};

export default AiWallet;
