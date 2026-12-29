import {
  Activity,
  BadgeCheck,
  Bell,
  Building2,
  Check,
  ChevronRight,
  Copy,
  FileText,
  Gauge,
  MessageSquareReply,
  RefreshCw,
  ShieldCheck,
  Smartphone,
  Star,
  Unplug,
  UserRound,
  Wallet,
  Webhook,
} from "lucide-react";
import { useState } from "react";
import { FaWhatsapp } from "react-icons/fa";
import { useNavigate } from "react-router-dom";
import Badge from "../../../../components/ui/Badge";
import Button from "../../../../components/ui/Button";
import Icon from "../../../../components/ui/Icon";
import IconButton from "../../../../components/ui/IconButton";
import Notice from "../../../../components/ui/Notice";
import SettingsCard from "../../../../components/ui/SettingsCard";
import { useToast } from "../../../../context/ToastContext";
import { BUSINESS_APP_DISCONNECT_STEPS } from "../../../../hooks/useWhatsAppDisconnect";
import { useTenant } from "../../../../hooks/useTenant";
import { useGetCampaignLimitsQuery } from "../../../../redux/api/broadcastApi";
import { integrationPath, settingsPath } from "../../../../routes/paths";
import { isViewerSession } from "../../../../utils/session";
import { MetaDailyLimit } from "../../../BroadCasting/components/NumberCheck";
import DisplayNameCard from "./DisplayNameCard";

const QUALITY = {
  GREEN: { tone: "green", label: "High", hint: "Guests are happy with your messages." },
  YELLOW: { tone: "amber", label: "Medium", hint: "Some guests blocked or reported you lately." },
  RED: { tone: "red", label: "Low", hint: "Meta may lower your sending limit. Send fewer promotions." },
};

const verificationOf = (value) => {
  const status = String(value || "").toLowerCase();
  if (!status) return { tone: "gray", label: "Unknown" };
  if (status === "verified") return { tone: "green", label: "Verified" };
  if (["rejected", "failed", "revoked", "expired"].includes(status)) {
    return { tone: "red", label: humanize(status) };
  }
  return { tone: "amber", label: status === "not_verified" ? "Not verified" : humanize(status) };
};

const humanize = (value) => {
  const text = String(value || "").toLowerCase().replace(/_/g, " ").trim();
  return text ? text[0].toUpperCase() + text.slice(1) : "";
};

const DOT = {
  green: "bg-emerald-500",
  amber: "bg-amber-500",
  red: "bg-red-500",
  gray: "bg-gray-400",
};

const HealthTile = ({ icon, label, tone, value, hint }) => (
  <div className="rounded-xl border border-app-border! bg-app-surface p-4">
    <p className="flex items-center justify-between gap-2 text-xs font-medium uppercase tracking-wide text-app-text-muted">
      {label}
      <Icon icon={icon} tone="faint" />
    </p>
    <p className="mt-2 flex items-center gap-2 text-base font-semibold text-app-text">
      <span className={`size-2 shrink-0 rounded-full ${DOT[tone] || DOT.gray}`} aria-hidden />
      {value}
    </p>
    {hint && <p className="mt-1 text-xs leading-5 text-app-text-muted">{hint}</p>}
  </div>
);

const InfoRow = ({ label, value, copy, children }) => {
  const { showToast } = useToast();
  const [copied, setCopied] = useState(false);

  const copyValue = async () => {
    try {
      await navigator.clipboard.writeText(String(value));
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      showToast({ message: "Could not copy. Select the text instead.", type: "error" });
    }
  };

  return (
    <div className="flex min-h-11 flex-col gap-0.5 py-2 sm:flex-row sm:items-center sm:gap-4">
      <dt className="w-48 shrink-0 text-sm text-app-text-muted">{label}</dt>
      <dd className="flex min-w-0 flex-1 items-center gap-1 text-sm font-medium text-app-text">
        <span className={`min-w-0 break-all ${copy ? "font-mono text-[13px]" : ""}`}>
          {children ?? (value || "—")}
        </span>
        {copy && value && (
          <IconButton
            icon={copied ? Check : Copy}
            label={copied ? "Copied" : `Copy ${label.toLowerCase()}`}
            tone={copied ? "success" : "default"}
            size="sm"
            className="size-7! sm:ml-auto"
            onClick={copyValue}
          />
        )}
      </dd>
    </div>
  );
};

const InfoGroup = ({ title, children }) => (
  <div>
    <h3 className="mb-1 text-xs font-semibold uppercase tracking-wide text-app-text-muted">{title}</h3>
    <dl className="divide-y divide-app-border!">{children}</dl>
  </div>
);

const LinkRow = ({ icon, title, description, onClick }) => (
  <li>
    <button
      type="button"
      onClick={onClick}
      className="group flex w-full items-center gap-3 rounded-lg px-2 py-2.5 text-left transition hover:bg-app-surface-secondary"
    >
      <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-app-surface-secondary text-app-text-muted group-hover:text-app-text">
        <Icon icon={icon} size="sm" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-medium text-app-text">{title}</span>
        <span className="block truncate text-xs text-app-text-muted">{description}</span>
      </span>
      <Icon icon={ChevronRight} size="sm" tone="faint" />
    </button>
  </li>
);

const WhatsAppSettings = ({
  account,
  onOpen,
  onRefresh,
  refreshing = false,
  onDisconnect,
  disconnecting = false,
}) => {
  const navigate = useNavigate();
  const { hid } = useTenant();
  const { waba, business, phoneNumber, onboardingType, onboardingStatus } = account || {};

  const isCoexistence = onboardingType === "coexistence" || Boolean(phoneNumber?.isOnBizApp);
  const isCloudApi = phoneNumber?.platformType === "CLOUD_API";
  const isLive = phoneNumber?.accountMode === "LIVE";
  const canMessage = isCloudApi && isLive;
  const quality = QUALITY[phoneNumber?.qualityRating];
  const verification = verificationOf(business?.verificationStatus);
  const receiving = Boolean(onboardingStatus?.isSubscribed) && Boolean(onboardingStatus?.isPhoneRegistered);
  const viewOnly = isViewerSession();

  const { data: limits } = useGetCampaignLimitsQuery(hid, { skip: !hid || !canMessage });

  return (
    <div className="flex w-full max-w-6xl flex-col gap-4">
      <section className="flex flex-wrap items-center gap-4 rounded-xl border border-app-border! bg-app-surface p-4 sm:p-5">
        <span className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
          <FaWhatsapp className="size-6" aria-hidden />
        </span>
        <div className="min-w-0 flex-1">
          <p className="flex flex-wrap items-center gap-2 text-xl font-semibold text-app-text">
            {phoneNumber?.displayPhoneNumber || "WhatsApp number"}
            {phoneNumber?.isOfficialBusinessAccount && (
              <BadgeCheck className="size-5 text-blue-500" aria-label="Official business account" />
            )}
          </p>
          <p className="mt-0.5 flex flex-wrap items-center gap-1.5 text-sm text-app-text-muted">
            {phoneNumber?.verifiedName && <span className="mr-1">{phoneNumber.verifiedName}</span>}
            <Badge tone={canMessage ? "green" : "amber"}>{canMessage ? "Connected" : "Not live yet"}</Badge>
            <Badge tone={isCoexistence ? "blue" : "gray"}>
              {isCoexistence ? "Business app + Cloud API" : "Cloud API"}
            </Badge>
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {onRefresh && (
            <Button variant="secondary" size="sm" icon={RefreshCw} loading={refreshing} onClick={onRefresh}>
              Refresh
            </Button>
          )}
          <Button
            variant="secondary"
            size="sm"
            icon={Activity}
            onClick={() => navigate(integrationPath("whatsapp"))}
          >
            Connection health
          </Button>
        </div>
      </section>

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <HealthTile
          icon={Smartphone}
          label="Messaging"
          tone={canMessage ? "green" : "amber"}
          value={canMessage ? "Active" : "Not active"}
          hint={
            canMessage
              ? "You can send and receive messages."
              : isCloudApi
                ? "The number is not live on Meta yet."
                : "The number is not on the WhatsApp Cloud API."
          }
        />
        <HealthTile
          icon={Star}
          label="Quality rating"
          tone={quality?.tone || "gray"}
          value={quality?.label || humanize(phoneNumber?.qualityRating) || "Not rated"}
          hint={quality?.hint || "Meta rates the number after your first messages."}
        />
        <HealthTile
          icon={ShieldCheck}
          label="Business verification"
          tone={verification.tone}
          value={verification.label}
          hint={
            verification.tone === "green"
              ? "Your business is verified by Meta."
              : "Verify in Meta Business Settings to send to more people a day."
          }
        />
        <HealthTile
          icon={Webhook}
          label="Incoming messages"
          tone={receiving ? "green" : "amber"}
          value={receiving ? "Receiving" : "Check needed"}
          hint={
            receiving
              ? "Guest messages reach your inbox."
              : "Open Connection health to fix it."
          }
        />
      </div>

      {isCoexistence && (
        <Notice title="This number is also on the WhatsApp Business app">
          Messages you send from the dashboard use the Cloud API and are charged. Messages sent
          from the app on your phone stay free.
        </Notice>
      )}

      <div className="grid items-start gap-4 lg:grid-cols-3">
        <div className="flex min-w-0 flex-col gap-4 lg:col-span-2">
          <SettingsCard
            icon={Building2}
            title="Number and account details"
            description="What Meta has on file for this number. Support may ask for these ids."
            bodyClassName="space-y-5"
          >
            <InfoGroup title="Phone number">
              <InfoRow label="Number" value={phoneNumber?.displayPhoneNumber} />
              <InfoRow label="Name shown to guests" value={phoneNumber?.verifiedName} />
              <InfoRow label="Phone number ID" value={phoneNumber?.id} copy />
              <InfoRow label="Account mode" value={humanize(phoneNumber?.accountMode)} />
              <InfoRow label="Connection type">
                {isCoexistence ? "Coexistence (WhatsApp Business app)" : "Cloud API only"}
              </InfoRow>
            </InfoGroup>

            <InfoGroup title="WhatsApp Business account">
              <InfoRow label="Account name" value={waba?.name} />
              <InfoRow label="Account ID" value={waba?.id} copy />
              {waba?.marketingMessagesOnboardingStatus && (
                <InfoRow label="Marketing messages API" value={humanize(waba.marketingMessagesOnboardingStatus)} />
              )}
            </InfoGroup>

            <InfoGroup title="Meta Business">
              <InfoRow label="Business name" value={business?.name} />
              <InfoRow label="Business ID" value={business?.id} copy />
              <InfoRow label="Verification">
                <Badge tone={verification.tone}>{verification.label}</Badge>
              </InfoRow>
            </InfoGroup>
          </SettingsCard>

          <DisplayNameCard />
        </div>

        <div className="flex min-w-0 flex-col gap-4">
          <SettingsCard
            icon={Gauge}
            title="Daily sending limit"
            description="How many different people Meta lets you message in 24 hours."
          >
            {limits ? (
              <MetaDailyLimit limits={limits} />
            ) : (
              <p className="text-sm text-app-text-muted">
                {canMessage ? "Loading the limit…" : "Shown once the number can send messages."}
              </p>
            )}
          </SettingsCard>

          <SettingsCard icon={UserRound} title="Related settings" bodyClassName="px-2! py-2! sm:px-3!">
            <ul className="flex flex-col">
              <LinkRow
                icon={FaWhatsapp}
                title="Business profile"
                description="Photo, about, address and website"
                onClick={() => onOpen?.("overview")}
              />
              <LinkRow
                icon={MessageSquareReply}
                title="Auto replies and AI"
                description="Welcome, away and AI answers"
                onClick={() => onOpen?.("auto-message")}
              />
              <LinkRow
                icon={FileText}
                title="Message templates"
                description="Templates approved by Meta"
                onClick={() => onOpen?.("my-templates")}
              />
              <LinkRow
                icon={Wallet}
                title="Credits and usage"
                description="Balance and message costs"
                onClick={() => onOpen?.("credits")}
              />
              <LinkRow
                icon={Bell}
                title="Lead alerts"
                description="Who gets new lead messages"
                onClick={() => navigate(settingsPath("notification"))}
              />
            </ul>
          </SettingsCard>
        </div>
      </div>

      {onDisconnect && !viewOnly && (
        <SettingsCard
          icon={Unplug}
          title="Disconnect WhatsApp"
          description="Guest messages stop reaching the dashboard and nothing can be sent from here. Your credits stay saved and you can connect again any time."
          className="border-red-500/30!"
          footer={
            <>
              <span>
                {isCoexistence
                  ? `Afterwards, also open ${BUSINESS_APP_DISCONNECT_STEPS}.`
                  : "The number is also taken off the WhatsApp Cloud API."}
              </span>
              <Button variant="danger" size="sm" icon={Unplug} loading={disconnecting} onClick={onDisconnect}>
                Disconnect
              </Button>
            </>
          }
        />
      )}
    </div>
  );
};

export default WhatsAppSettings;
