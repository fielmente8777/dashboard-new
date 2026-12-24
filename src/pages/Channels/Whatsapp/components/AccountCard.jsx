import { Unplug } from "lucide-react";
import { FaWhatsapp } from "react-icons/fa";
import Button from "../../../../components/ui/Button";
import Badge from "../../../../components/ui/Badge";
import Card from "../../../../components/ui/Card";
import Detail from "../../../../components/ui/Detail";
import { useTenant } from "../../../../hooks/useTenant";
import { useGetCampaignLimitsQuery } from "../../../../redux/api/broadcastApi";
import { MetaDailyLimit } from "../../../BroadCasting/components/NumberCheck";

const QUALITY = {
  GREEN: { tone: "green", label: "High" },
  YELLOW: { tone: "amber", label: "Medium" },
  RED: { tone: "red", label: "Low" },
};

// The connected WhatsApp Business account and its phone number.
// `onboardingType` is "coexistence" when the number is also still used in the
// WhatsApp Business app on the phone, else "cloud_api".
const AccountCard = ({
  waba,
  business,
  phoneNumber,
  onboardingType,
  onDisconnect,
  disconnecting = false,
}) => {
  const isCoexistence = onboardingType === "coexistence" || phoneNumber?.isOnBizApp;
  const isCloudApi = phoneNumber?.platformType === "CLOUD_API";
  const isLive = phoneNumber?.accountMode === "LIVE";
  const canMessage = isCloudApi && isLive;
  const quality = QUALITY[phoneNumber?.qualityRating];
  // Meta's 24-hour limit for campaigns from this number: how many people, used and left today
  const { hid } = useTenant();
  const { data: limits } = useGetCampaignLimitsQuery(hid, { skip: !hid || !canMessage });

  return (
    <Card
      title={
        <span className="flex items-center gap-2">
          <FaWhatsapp className="size-4 text-green-600 dark:text-green-400" />
          WhatsApp Business account
        </span>
      }
      actions={
        <span className="flex flex-wrap justify-end gap-1.5">
          {isCoexistence && <Badge tone="blue">Business app + Cloud API</Badge>}
          <Badge tone={canMessage ? "green" : "amber"}>
            {canMessage ? "Messaging enabled" : "Messaging disabled"}
          </Badge>
        </span>
      }
    >
      {phoneNumber && (
        <div className="mb-4">
          <p className="text-xl font-semibold text-app-text">
            {phoneNumber.displayPhoneNumber}
          </p>
          <p className="text-sm text-app-text-muted">{phoneNumber.verifiedName}</p>
        </div>
      )}

      <dl className="grid gap-4 sm:grid-cols-2">
        <Detail label="Account name">{waba?.name}</Detail>
        <Detail label="Quality rating">
          {quality ? (
            <Badge tone={quality.tone}>{quality.label}</Badge>
          ) : (
            phoneNumber?.qualityRating
          )}
        </Detail>
        <Detail label="Cloud API">
          {canMessage ? "Connected" : isCloudApi ? "Not live yet" : "Not connected"}
        </Detail>
        <Detail label="Account mode">{phoneNumber?.accountMode}</Detail>
        <Detail label="Connection type">
          {isCoexistence ? "Coexistence (WhatsApp Business app)" : "Cloud API only"}
        </Detail>
        <Detail label="WABA ID">{waba?.id}</Detail>
        <Detail label="Business ID">{business?.id}</Detail>
      </dl>

      {limits && (
        <div className="mt-4">
          <p className="mb-1.5 text-sm font-medium text-app-text">Campaign sending limit</p>
          <MetaDailyLimit limits={limits} />
        </div>
      )}

      {isCoexistence && (
        <p className="mt-4 text-xs text-app-text-muted">
          This number is also used in the WhatsApp Business app on your phone.
          Messages sent from here use the Cloud API (charged); messages sent
          from the app stay free.
        </p>
      )}

      {!isCloudApi && phoneNumber && (
        <p className="mt-4 text-xs text-app-text-muted">
          Messages can only be sent once the number is on the WhatsApp Cloud API.
        </p>
      )}
      {onDisconnect && (
        <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-app-border! pt-4">
          <p className="text-xs text-app-text-muted">
            {isCoexistence
              ? "Disconnect here, then also in the WhatsApp Business app (Settings > Account > Business Platform)."
              : "Stops messages here and takes the number off the WhatsApp Cloud API."}
          </p>
          <Button
            variant="secondary"
            size="sm"
            icon={Unplug}
            loading={disconnecting}
            onClick={onDisconnect}
            className="text-red-600! dark:text-red-400!"
          >
            Disconnect
          </Button>
        </div>
      )}
    </Card>
  );
};

export default AccountCard;
