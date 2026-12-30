import { ArrowUpRight, Link2, RefreshCw, Stethoscope } from "lucide-react";
import { useState } from "react";
import Badge from "../../../../components/ui/Badge";
import Button from "../../../../components/ui/Button";
import Icon from "../../../../components/ui/Icon";
import Notice from "../../../../components/ui/Notice";
import SettingsCard from "../../../../components/ui/SettingsCard";
import { ErrorState, Skeleton } from "../../../../components/ui/States";
import { isStaffLogin } from "../../../../components/Sidebar/hooks/useClientAccounts";
import { useApiAction } from "../../../../hooks/useApiAction";
import { dashboardPath, integrationPath } from "../../../../routes/paths";
import SetupSteps from "../../../ConversationalTool/InstagramDM/components/SetupSteps";
import { STATE_BADGE, accountLabel } from "../channelSettings";
import LinkButton from "./LinkButton";

// The connected accounts of one channel, with Connect / Reconnect.
const AccountsCard = ({ channel, status, connect, viewOnly }) => {
  const { state, accounts, query } = status;
  const badge = STATE_BADGE[state];

  return (
    <SettingsCard
      icon={Link2}
      title={channel.id === "messenger" ? "Connected Facebook Pages" : "Connected Instagram accounts"}
      description={
        channel.id === "messenger"
          ? "Guests' messages to these Pages come into your Messenger inbox."
          : "Guests' DMs to these Instagram business accounts come into your Instagram inbox."
      }
      actions={<Badge tone={badge.tone}>{badge.text}</Badge>}
      footer={
        state === "connected" || state === "disconnected" ? (
          <>
            <span>{channel.text.connectHint}</span>
            <div className="flex flex-wrap gap-2">
              {state === "connected" && (
                <LinkButton to={dashboardPath(channel.page)} icon={ArrowUpRight}>
                  Open inbox
                </LinkButton>
              )}
              <Button
                variant={state === "connected" ? "secondary" : "primary"}
                loading={connect.connecting}
                disabled={viewOnly}
                onClick={connect.connect}
              >
                {state === "connected" ? "Reconnect Facebook" : "Connect with Facebook"}
              </Button>
            </div>
          </>
        ) : undefined
      }
    >
      {state === "loading" && <Skeleton className="h-16" />}
      {state === "error" && <ErrorState message={`Could not load your ${channel.name} accounts.`} onRetry={query.refetch} />}
      {state === "off" && (
        <Notice tone="warning">
          {channel.name} is not switched on for this hotel yet. Ask the Eazotel team to switch it on.
        </Notice>
      )}
      {state === "disconnected" && <p className="text-sm text-app-text-muted">{channel.text.connectBody}</p>}
      {state === "connected" && (
        <ul className="flex flex-col gap-1.5">
          {accounts.map((account) => (
            <li
              key={String(account.igAccountId)}
              className="flex items-center gap-2 rounded-lg bg-app-surface-secondary px-3 py-2 text-sm text-app-text"
            >
              <Icon icon={channel.icon} className={channel.theme.icon} />
              <span className="truncate">{accountLabel(channel, account)}</span>
              <span className="ml-auto text-xs text-app-text-faint">ID {String(account.igAccountId)}</span>
            </li>
          ))}
        </ul>
      )}
    </SettingsCard>
  );
};

// Why messages do or don't arrive: what Meta says about the connection, and the button that
// subscribes the Page to the channel's messages again (the same check as the inbox's debug window).
const ConnectionCheckCard = ({ channel, hid, viewOnly }) => {
  const run = useApiAction();
  const [loadDebug, debug] = channel.useLazyDebug();
  const [subscribe, { isLoading: subscribing }] = channel.useSubscribe();
  const [subscribed, setSubscribed] = useState(null);
  const staff = isStaffLogin();

  const handleSubscribe = async () => {
    const result = await run(subscribe(hid), {
      success: "The Page is subscribed again.",
      error: "Could not subscribe the Page.",
    });
    if (result) {
      setSubscribed(result);
      loadDebug(hid);
    }
  };

  const checked = debug.data !== undefined || debug.isError;

  return (
    <SettingsCard
      icon={Stethoscope}
      title="Connection check"
      description={`${channel.text.debug} If guests' messages stop arriving, run it, then press "${channel.text.subscribe}".`}
      footer={
        <>
          <span>Subscribing again is safe: it keeps your lead form subscription.</span>
          <div className="flex flex-wrap gap-2">
            <Button variant="secondary" icon={RefreshCw} loading={debug.isFetching} onClick={() => loadDebug(hid)}>
              {checked ? "Check again" : "Run check"}
            </Button>
            <Button loading={subscribing} disabled={viewOnly} onClick={handleSubscribe}>
              {channel.text.subscribe}
            </Button>
          </div>
        </>
      }
    >
      {debug.isError && <ErrorState message="Could not run the check." onRetry={() => loadDebug(hid)} />}
      {!checked && !debug.isFetching && (
        <p className="text-sm text-app-text-muted">Nothing checked yet on this visit.</p>
      )}
      {debug.isFetching && !debug.data && <Skeleton className="h-24" />}
      {(debug.data !== undefined || subscribed) && (
        <details className="rounded-lg border border-app-border! p-3 text-sm">
          <summary className="cursor-pointer font-medium text-app-text">Details from Meta (for support)</summary>
          {subscribed && (
            <pre className="mt-3 max-h-40 overflow-auto rounded-lg bg-app-surface-secondary p-3 text-xs text-app-text">
              {JSON.stringify(subscribed, null, 2)}
            </pre>
          )}
          {debug.data !== undefined && (
            <pre className="mt-3 max-h-80 overflow-auto rounded-lg bg-app-surface-secondary p-3 text-xs text-app-text">
              {JSON.stringify(debug.data, null, 2)}
            </pre>
          )}
        </details>
      )}
      {/* the Meta App steps are for the Eazotel team, not for hotels */}
      {staff && (
        <div className="mt-3">
          <SetupSteps channel={channel.id} />
        </div>
      )}
    </SettingsCard>
  );
};

// Settings › Instagram & Messenger › <channel> › Account & connection
const ConnectionSection = ({ channel, hid, status, connect, viewOnly }) => (
  <div className="flex w-full max-w-4xl flex-col gap-4">
    <AccountsCard channel={channel} status={status} connect={connect} viewOnly={viewOnly} />
    {status.state === "connected" && <ConnectionCheckCard channel={channel} hid={hid} viewOnly={viewOnly} />}
    <Notice
      actions={
        <LinkButton to={integrationPath("meta-lead-ads")} icon={ArrowUpRight}>
          Facebook connection
        </LinkButton>
      }
    >
      Instagram and Messenger use your hotel&apos;s Facebook connection. To disconnect, or to pick other Pages,
      open the Facebook connection.
    </Notice>
  </div>
);

export default ConnectionSection;
