import { ArrowRight, ArrowUpRight } from "lucide-react";
import Badge from "../../../../components/ui/Badge";
import Button from "../../../../components/ui/Button";
import Icon from "../../../../components/ui/Icon";
import { ErrorState, Skeleton } from "../../../../components/ui/States";
import { dashboardPath } from "../../../../routes/paths";
import { STATE_BADGE, accountLabel } from "../channelSettings";
import LinkButton from "./LinkButton";

// One channel on the overview: is it connected, with which accounts, and the way in.
//   status - useChannelStatus()   onOpen(sectionId)   connect - useConnectFacebook()
const ChannelOverviewCard = ({ channel, status, onOpen, connect, viewOnly }) => {
  const { state, accounts, query } = status;
  const badge = STATE_BADGE[state];

  return (
    <section className="flex flex-col gap-4 rounded-xl border border-app-border! bg-app-surface p-4 sm:p-5">
      <header className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <span className={`flex size-10 shrink-0 items-center justify-center rounded-xl ${channel.theme.badge}`}>
            <Icon icon={channel.icon} size="xl" />
          </span>
          <div className="min-w-0">
            <h2 className="text-[15px] font-semibold text-app-text">{channel.name}</h2>
            <p className="text-xs text-app-text-muted">{channel.text.guests}</p>
          </div>
        </div>
        <Badge tone={badge.tone}>{badge.text}</Badge>
      </header>

      {state === "loading" && <Skeleton className="h-16" />}
      {state === "error" && (
        <ErrorState message={`Could not check ${channel.name}.`} onRetry={query.refetch} />
      )}
      {state === "off" && (
        <p className="text-sm text-app-text-muted">
          {channel.name} is not switched on for this hotel yet. Ask the Eazotel team to switch it on.
        </p>
      )}
      {state === "disconnected" && (
        <p className="text-sm text-app-text-muted">{channel.text.connectBody}</p>
      )}
      {state === "connected" && (
        <ul className="flex flex-col gap-1.5">
          {accounts.map((account) => (
            <li
              key={String(account.igAccountId)}
              className="flex items-center gap-2 rounded-lg bg-app-surface-secondary px-3 py-2 text-sm text-app-text"
            >
              <Icon icon={channel.icon} className={channel.theme.icon} />
              <span className="truncate">{accountLabel(channel, account)}</span>
            </li>
          ))}
        </ul>
      )}

      <div className="mt-auto flex flex-wrap gap-2">
        {state === "disconnected" && (
          <Button loading={connect.connecting} disabled={viewOnly} onClick={connect.connect}>
            Connect with Facebook
          </Button>
        )}
        {state === "connected" && (
          <LinkButton to={dashboardPath(channel.page)} icon={ArrowUpRight}>
            Open inbox
          </LinkButton>
        )}
        {(state === "connected" || state === "disconnected") && (
          <Button variant="ghost" icon={ArrowRight} onClick={() => onOpen(`${channel.id}-connection`)}>
            Manage
          </Button>
        )}
      </div>
    </section>
  );
};

export default ChannelOverviewCard;
