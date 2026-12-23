import { Check, Zap } from "lucide-react";
import { formatCount, formatMoney, formatMoneyExact, formatTokens } from "../../../components/AiCredits/aiCredits";
import Badge from "../../../components/ui/Badge";
import Button from "../../../components/ui/Button";
import Card from "../../../components/ui/Card";
import Icon from "../../../components/ui/Icon";

// The recharge plans; onRecharge(pack) opens the confirmation (null: no Recharge buttons,
// `note` says why). Prices are before GST; GST is added at checkout, as for plans.
// A pack is shown as the AI tokens it buys (tokens per ₹ is set in the admin console) and
// about how many WhatsApp AI replies that is. The wallet itself is a ₹ credit balance that
// goes down as AI is used, shown at the top of the page.
const RechargePackages = ({ packages, gstPercent = 18, note = null, onRecharge }) => (
  <Card title="Recharge packages" description={`Credits never expire · prices + ${gstPercent}% GST`}>
    {note && packages.length > 0 && <p className="mb-3 text-sm text-app-text-muted">{note}</p>}
    {packages.length === 0 && (
      <p className="text-sm text-app-text-muted">No recharge packages are available right now. Contact Eazotel support.</p>
    )}
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      {packages.map((pack) => (
        <div
          key={pack.id}
          className={`relative flex flex-col rounded-xl border p-4 transition hover:shadow-sm ${
            pack.popular ? "border-blue-500! ring-1 ring-blue-500" : "border-app-border! hover:border-app-text-faint!"
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <p className="text-sm font-semibold text-app-text">{pack.name}</p>
            {pack.popular && <Badge tone="blue">Most popular</Badge>}
          </div>
          <p className="mt-3 text-2xl font-bold tabular-nums text-app-text">{formatMoney(pack.price, pack.currency)}</p>
          <p className="text-xs text-app-text-faint">
            + {formatMoneyExact(pack.gst, pack.currency)} GST = {formatMoneyExact(pack.total, pack.currency)}
          </p>
          <p className="mt-3 text-lg font-semibold tabular-nums text-app-text">
            {formatTokens(pack.tokens)} <span className="text-sm font-normal text-app-text-muted">AI tokens</span>
          </p>
          {pack.replies > 0 && (
            <p className="mt-1 flex items-center gap-1.5 text-sm text-app-text-muted">
              <Icon icon={Check} size="sm" tone="success" />
              About {formatCount(pack.replies)} WhatsApp AI replies
            </p>
          )}
          {onRecharge && (
            <Button
              icon={Zap}
              variant={pack.popular ? "primary" : "secondary"}
              onClick={() => onRecharge(pack)}
              className="mt-4 w-full"
            >
              Recharge
            </Button>
          )}
        </div>
      ))}
    </div>
  </Card>
);

export default RechargePackages;
