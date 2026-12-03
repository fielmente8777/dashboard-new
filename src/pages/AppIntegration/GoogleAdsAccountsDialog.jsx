import { Check, RefreshCw } from "lucide-react";
import { useState } from "react";
import Badge from "../../components/ui/Badge";
import Button from "../../components/ui/Button";
import Dialog from "../../components/ui/Dialog";
import Notice from "../../components/ui/Notice";
import { ErrorState, Skeleton } from "../../components/ui/States";
import { useToast } from "../../context/ToastContext";
import { getApiErrorMessage } from "../../redux/api/baseApi";
import {
  useGetGoogleAdsPickableQuery,
  useLinkGoogleAdsAccountsMutation,
  useRefreshGoogleAdsConnectionMutation,
} from "../../redux/api/googleAdsApi";

// what each state means for the hotel
const STATES = {
  available: { tone: "green", label: "Available" },
  linked: { tone: "blue", label: "Already yours" },
  managed: { tone: "purple", label: "Managed by Eazotel" },
  taken: { tone: "gray", label: "Linked to another business" },
  manager: { tone: "gray", label: "Manager account" },
};

const HINTS = {
  managed: "Eazotel runs this account. Your Eazotel account manager links it to your hotel.",
  taken: "Another business on Eazotel has this account. Contact Eazotel support if it is yours.",
  manager: "A manager account holds other accounts. Pick one of the ad accounts inside it.",
};

// Google's reason for showing no accounts, in words a hotel can act on
const PROBLEMS = {
  ACCESS_LEVEL_TEST_ONLY:
    "Google hasn't approved Eazotel for live Google Ads accounts yet. Your sign-in is saved: your accounts appear here as soon as Google approves it.",
  NO_ACCESS: "This Google login has no access to a Google Ads account. Sign in with the Google account that has your Google Ads.",
  SIGN_IN_EXPIRED: "The Google sign-in expired. Connect Google Ads again.",
};

const formatId = (id) => String(id).replace(/(\d{3})(\d{3})(\d{4})/, "$1-$2-$3");

// After a hotel signs in with Google: the Google Ads accounts that login can
// open, to pick the hotel's own. Only "available" accounts can be picked; the
// server checks the same rules again.
const GoogleAdsAccountsDialog = ({ connectionId, problem, onClose, onLinked }) => {
  const { showToast } = useToast();
  const pickable = useGetGoogleAdsPickableQuery(connectionId, { skip: !connectionId });
  const [refresh, { isLoading: refreshing }] = useRefreshGoogleAdsConnectionMutation();
  const [link, { isLoading: linking }] = useLinkGoogleAdsAccountsMutation();
  const [chosen, setChosen] = useState([]);

  const accounts = pickable.data?.accounts || [];
  const connection = pickable.data?.connection;
  const reason = PROBLEMS[connection?.lastErrorCode] || PROBLEMS[problem] || connection?.lastError || null;
  const available = accounts.filter((a) => a.state === "available");

  const toggle = (id) => setChosen((c) => (c.includes(id) ? c.filter((x) => x !== id) : [...c, id].slice(0, 10)));

  const save = async () => {
    try {
      const result = await link({ connectionId, hid: localStorage.getItem("hid") || undefined, customerIds: chosen }).unwrap();
      const n = result?.linked?.length || chosen.length;
      showToast({ message: `${n} Google Ads account${n === 1 ? "" : "s"} linked. The first sync is running.` });
      onLinked?.();
      onClose();
    } catch (error) {
      showToast({ message: getApiErrorMessage(error, "Could not link these accounts."), type: "error" });
    }
  };

  const check = async () => {
    try {
      await refresh(connectionId).unwrap();
    } catch (error) {
      showToast({ message: getApiErrorMessage(error, "Google didn't answer. Try again in a minute."), type: "error" });
    }
  };

  return (
    <Dialog
      open
      size="lg"
      title="Choose your Google Ads accounts"
      description={
        connection?.googleEmail
          ? `Accounts ${connection.googleEmail} can open. Pick the ones that belong to this hotel.`
          : "Pick the Google Ads accounts that belong to this hotel."
      }
      onClose={onClose}
      footer={
        <div className="flex w-full flex-wrap items-center justify-between gap-2">
          <Button variant="secondary" icon={RefreshCw} loading={refreshing} onClick={check}>
            Check again
          </Button>
          <div className="flex gap-2">
            <Button variant="secondary" onClick={onClose}>
              Later
            </Button>
            <Button disabled={!chosen.length} loading={linking} onClick={save}>
              {chosen.length ? `Link ${chosen.length} account${chosen.length === 1 ? "" : "s"}` : "Pick an account"}
            </Button>
          </div>
        </div>
      }
    >
      {pickable.isLoading && <Skeleton className="h-40" />}
      {pickable.isError && <ErrorState message={getApiErrorMessage(pickable.error, "Could not load the accounts.")} onRetry={pickable.refetch} />}
      {pickable.isSuccess && (
        <div className="space-y-3">
          {reason && !available.length && <Notice tone="warning">{reason}</Notice>}
          {!accounts.length && !reason && (
            <p className="text-sm text-app-text-muted">This Google login can't open any Google Ads account yet.</p>
          )}
          <ul className="divide-y divide-app-border! rounded-lg border border-app-border!">
            {accounts.map((account) => {
              const state = STATES[account.state] || STATES.taken;
              const pickableRow = account.state === "available";
              const on = chosen.includes(account.customerId);
              return (
                <li key={account.customerId}>
                  <button
                    type="button"
                    disabled={!pickableRow}
                    onClick={() => toggle(account.customerId)}
                    aria-pressed={on}
                    className={`flex w-full items-start gap-3 px-3 py-2.5 text-left transition ${pickableRow ? "hover:bg-app-surface-secondary" : "cursor-default opacity-70"} ${on ? "bg-app-accent-soft" : ""}`}
                  >
                    <span
                      aria-hidden
                      className={`mt-0.5 flex size-5 shrink-0 items-center justify-center rounded border ${on ? "border-app-accent bg-app-accent text-white" : "border-app-border!"}`}
                    >
                      {on && <Check className="size-3.5" />}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-medium text-app-text">{account.name || "Unnamed account"}</span>
                      <span className="block font-mono text-xs text-app-text-muted">
                        {formatId(account.customerId)}
                        {account.currency ? ` · ${account.currency}` : ""}
                        {account.testAccount ? " · test account" : ""}
                      </span>
                      {HINTS[account.state] && <span className="mt-0.5 block text-xs text-app-text-muted">{HINTS[account.state]}</span>}
                    </span>
                    <Badge tone={state.tone}>{state.label}</Badge>
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </Dialog>
  );
};

export default GoogleAdsAccountsDialog;
