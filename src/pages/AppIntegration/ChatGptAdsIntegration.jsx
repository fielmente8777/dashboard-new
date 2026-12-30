import { ExternalLink, KeyRound } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router-dom";
import Button from "../../components/ui/Button";
import Card from "../../components/ui/Card";
import Dialog from "../../components/ui/Dialog";
import { Field, Input } from "../../components/ui/Field";
import { useToast } from "../../context/ToastContext";
import { getApiErrorMessage } from "../../redux/api/baseApi";
import { useConnectChatGptAdsMutation } from "../../redux/api/chatgptAdsApi";
import { dashboardPath } from "../../routes/paths";
import { HealthCard } from "./IntegrationPanels";

// Connecting the property's own ChatGPT Ads account with an API key. OpenAI has no sign-in for
// this yet, so the key is the way in; it says by itself which ad account it belongs to.
export const ChatGptAdsDialog = ({ open, onClose, onConnected }) => (
  <Dialog
    open={open}
    onClose={onClose}
    title="Connect ChatGPT Ads"
    description="Eazotel only reads your numbers. Your ads and budget can't be changed from here."
  >
    {/* mounted only while open, so a pasted key is gone when it closes */}
    {open && <ChatGptAdsForm onClose={onClose} onConnected={onConnected} />}
  </Dialog>
);

const ChatGptAdsForm = ({ onClose, onConnected }) => {
  const { showToast } = useToast();
  const [connect, { isLoading }] = useConnectChatGptAdsMutation();
  const [apiKey, setApiKey] = useState("");
  const [problem, setProblem] = useState("");

  const submit = async (e) => {
    e.preventDefault();
    setProblem("");
    try {
      const { account } = await connect({ hid: localStorage.getItem("hid") || undefined, apiKey: apiKey.trim() }).unwrap();
      showToast({ message: `${account.name || "ChatGPT Ads"} connected. The last 90 days are on their way.` });
      await onConnected();
    } catch (error) {
      setProblem(getApiErrorMessage(error, "Could not reach ChatGPT Ads. Try again in a minute."));
    }
  };

  return (
    <form onSubmit={submit} className="space-y-4">
      <ol className="list-decimal space-y-1.5 pl-5 text-sm text-app-text-muted">
        <li>
          Open your hotel&apos;s ad account in{" "}
          <a
            href="https://ads.openai.com/"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 font-medium text-blue-600 hover:underline dark:text-blue-400"
          >
            ChatGPT Ads Manager <ExternalLink className="size-3" />
          </a>
        </li>
        <li>Settings → General → API Keys → Create New Key. Read-only access is enough.</li>
        <li>Copy the key and paste it here.</li>
      </ol>
      <Field label="API key" error={problem} hint="Stored encrypted. Nobody can see it here again, not even you.">
        <Input
          type="password"
          value={apiKey}
          onChange={(e) => {
            setProblem("");
            setApiKey(e.target.value);
          }}
          placeholder="sk-…"
          autoComplete="new-password"
          spellCheck={false}
          disabled={isLoading}
        />
      </Field>
      <div className="flex justify-end gap-2">
        <Button variant="secondary" onClick={onClose} disabled={isLoading}>
          Cancel
        </Button>
        <Button type="submit" loading={isLoading} disabled={!apiKey.trim()}>
          {isLoading ? "Checking the key…" : "Connect"}
        </Button>
      </div>
    </form>
  );
};

export const ChatGptAdsPanel = ({ app, integrations }) => {
  const { query, checks } = integrations.health.chatgptads;
  const { accounts = [], canManage } = query.currentData || {};
  const pasteKey = canManage && (
    <Button size="sm" variant="secondary" icon={KeyRound} onClick={integrations.editChatGptAdsKey}>
      Paste a new key
    </Button>
  );
  const openPage = (
    <Link to={dashboardPath(app.openPage)}>
      <Button size="sm" variant="secondary">
        Open
      </Button>
    </Link>
  );

  return (
    <div className="space-y-5">
      <HealthCard
        checks={checks}
        loading={query.isLoading}
        actions={Object.fromEntries(checks.map((c) => [c.id, c.id.startsWith("key") ? pasteKey : openPage]))}
        description="The key is checked at every sync, once a day and when you open the page."
      />
      {accounts.length > 0 && (
        <Card
          title={accounts.length > 1 ? "Your ad accounts" : "Your ad account"}
          description="A new key of the same account replaces the old one and keeps the numbers."
          actions={pasteKey}
        >
          <ul className="divide-y divide-app-border!">
            {accounts.map((a) => (
              <li key={a.accountId} className="flex flex-wrap items-center justify-between gap-3 py-2.5 first:pt-0 last:pb-0">
                <span className="min-w-0">
                  <span className="block truncate text-sm font-medium text-app-text">{a.name || a.accountId}</span>
                  <span className="block text-xs text-app-text-muted">
                    {a.currency} · {a.timezone} · connected by {a.linkedBy === "eazotel" ? "Eazotel" : "your team"}
                  </span>
                </span>
                <span className="shrink-0 font-mono text-xs text-app-text-muted">key …{a.keyHint}</span>
              </li>
            ))}
          </ul>
        </Card>
      )}
    </div>
  );
};
