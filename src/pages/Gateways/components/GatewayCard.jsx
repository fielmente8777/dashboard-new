import { CheckCircle2, Eye, KeyRound } from "lucide-react";
import Badge from "../../../components/ui/Badge";
import Button from "../../../components/ui/Button";
import Icon from "../../../components/ui/Icon";

// `connection`: for Razorpay, { keyId, ready } from the booking engine settings (null while
// loading or for other gateways). A saved gateway shows Connected, its Key ID and two actions;
// both ask for an email code (RazorpayKeysDialog).
const GatewayCard = ({ gateway, connection, onConnect, onView, onUpdate }) => {
  const connected = Boolean(connection?.keyId);
  return (
    <div className="anim-lift flex flex-col overflow-hidden rounded-xl border border-app-border! bg-app-surface">
      {/* brand colour at low opacity reads well in light and dark themes */}
      <div
        style={{ backgroundColor: `${gateway.color}1A`, color: gateway.color }}
        className="relative flex h-28 items-center justify-center gap-3 p-5"
      >
        <gateway.icon size={40} aria-hidden="true" />
        <span className="text-xl font-bold tracking-tight">{gateway.name}</span>
        {connected && (
          <Badge tone={connection.ready ? "green" : "amber"} className="absolute top-3 right-3 gap-1">
            {connection.ready && <Icon icon={CheckCircle2} size={12} />}
            {connection.ready ? "Connected" : "Secret missing"}
          </Badge>
        )}
      </div>

      <div className="flex flex-col gap-2 border-t border-app-border! p-3">
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-sm font-semibold text-app-text">{gateway.name}</p>
            {connected && (
              <p className="truncate font-mono text-xs text-app-text-muted" title={connection.keyId}>
                {connection.keyId}
              </p>
            )}
          </div>
          {!gateway.available ? (
            <Badge>Coming soon</Badge>
          ) : connected ? (
            <div className="flex shrink-0 gap-2">
              <Button size="sm" variant="secondary" icon={Eye} onClick={onView} disabled={!connection.ready}>
                View keys
              </Button>
              <Button size="sm" variant="secondary" icon={KeyRound} onClick={onUpdate}>
                Update
              </Button>
            </div>
          ) : (
            <Button size="sm" onClick={() => onConnect(gateway)}>
              Connect
            </Button>
          )}
        </div>
      </div>
    </div>
  );
};

export default GatewayCard;
