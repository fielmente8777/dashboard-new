import Button from "../../../components/ui/Button";
import Card from "../../../components/ui/Card";
import Notice from "../../../components/ui/Notice";
import { SwitchTrack } from "../../../components/ui/Switch";
import { ClientListPrefs, useClientListPrefs } from "../../../components/Sidebar/clientListPrefs";
import { signedInEmail } from "../../../components/Sidebar/hooks/useClientAccounts";

/**
 * Settings > Client list (Eazotel / Fielmente logins only): which lists of client accounts
 * the sidebar's switcher offers. Saved in this browser for the signed-in login.
 */
const ClientListSettings = () => {
  const email = signedInEmail();
  const lists = useClientListPrefs(email);
  const defaults = ClientListPrefs.defaultsFor(email);
  const isDefault = lists.length === defaults.length && lists.every((value) => defaults.includes(value));

  const toggle = (value) => {
    const next = lists.includes(value) ? lists.filter((v) => v !== value) : [...lists, value];
    // keep at least one list, or the switcher would show nothing
    if (next.length) ClientListPrefs.save(email, ClientListPrefs.LISTS.map((l) => l.value).filter((v) => next.includes(v)));
  };

  return (
    <Card
      title="Client list in the sidebar"
      description={`Which client accounts the sidebar's account switcher shows for ${email || "this login"}.`}
      actions={
        !isDefault && (
          <Button variant="secondary" size="sm" onClick={() => ClientListPrefs.reset(email)}>
            Back to default
          </Button>
        )
      }
    >
      <div className="divide-y divide-app-border rounded-lg border border-app-border!">
        {ClientListPrefs.LISTS.map(({ value, label, hint }) => {
          const on = lists.includes(value);
          const last = on && lists.length === 1;
          return (
            <button
              key={value}
              type="button"
              role="switch"
              aria-checked={on}
              disabled={last}
              title={last ? "At least one list stays on" : undefined}
              onClick={() => toggle(value)}
              className="flex w-full items-center gap-3 px-3 py-2.5 text-left transition-colors hover:bg-app-surface-secondary disabled:cursor-not-allowed"
            >
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-medium text-app-text">{label}</span>
                <span className="block text-xs text-app-text-muted">{hint}</span>
              </span>
              <SwitchTrack checked={on} className={last ? "opacity-60" : ""} />
            </button>
          );
        })}
      </div>

      <Notice className="mt-3">
        Saved in this browser only. With one list on, the sidebar shows just that list and no list
        buttons. &quot;All&quot; also shows inactive and test clients.
      </Notice>
    </Card>
  );
};

export default ClientListSettings;
