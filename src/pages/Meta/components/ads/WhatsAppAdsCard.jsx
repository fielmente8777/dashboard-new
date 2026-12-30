import { ExternalLink, Plus } from "lucide-react";
import { useState } from "react";
import { FaWhatsapp } from "react-icons/fa6";
import Badge from "../../../../components/ui/Badge";
import Button from "../../../../components/ui/Button";
import Card from "../../../../components/ui/Card";
import DataTable from "../../../../components/ui/DataTable";
import Icon from "../../../../components/ui/Icon";
import { EmptyState, ErrorState } from "../../../../components/ui/States";
import Switch from "../../../../components/ui/Switch";
import { useConfirm } from "../../../../context/ConfirmContext";
import { useToast } from "../../../../context/ToastContext";
import { getApiErrorMessage } from "../../../../redux/api/baseApi";
import { useGetMetaAdsAccessQuery, useGetWhatsAppAdsQuery, useSetWhatsAppAdRunningMutation } from "../../../../redux/api/metaAdsApi";
import { budgetIn } from "./adMoney";
import CreateWhatsAppAdDialog from "./CreateWhatsAppAdDialog";

const TONE = { Active: "green", Paused: "gray", "In review": "amber", Rejected: "red", "Has issues": "amber", "Needs a payment method": "red" };
const day = (value) => new Date(value).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });

const runs = (ad) => {
  if (ad.endsAt) return `Until ${day(ad.endsAt)}`;
  return ad.days ? `${ad.days} days once on` : "No end date";
};

// Ads made from the dashboard that open a WhatsApp chat: create one, switch it on or off.
// Shown to owners and admins of accounts that have the feature; nothing for anyone else.
const WhatsAppAdsCard = ({ hid }) => {
  const { confirm } = useConfirm();
  const { showToast } = useToast();
  const { data: access } = useGetMetaAdsAccessQuery(hid, { skip: !hid });
  const allowed = Boolean(access?.on && access?.canManage);
  const ads = useGetWhatsAppAdsQuery(hid, { skip: !hid || !allowed });
  const [setRunning] = useSetWhatsAppAdRunningMutation();
  const [creating, setCreating] = useState(false);
  const [busyId, setBusyId] = useState(null);

  if (!allowed) return null;

  const toggle = async (ad, on) => {
    const perDay = budgetIn(ad.dailyBudget, ad.currency);
    const time = ad.endsAt && new Date(ad.endsAt) > new Date() ? `until ${day(ad.endsAt)}` : ad.days ? `for ${ad.days} days` : "until you pause it";
    const ok = await confirm(
      on
        ? `“${ad.name}” will spend about ${perDay} a day ${time}, charged by Meta to your ad account.`
        : `“${ad.name}” will stop showing and spending until you switch it on again.`,
      { title: on ? "Switch on this ad?" : "Pause this ad?", confirmText: on ? "Switch on" : "Pause", variant: on ? "primary" : "danger" },
    );
    if (!ok) return;
    setBusyId(ad.id);
    try {
      await setRunning({ hid, id: ad.id, on }).unwrap();
      showToast({ message: on ? "Switched on. Meta reviews the ad before it shows." : "Paused", type: "success" });
    } catch (error) {
      showToast({ message: getApiErrorMessage(error, "Meta did not accept the change."), type: "error" });
    } finally {
      setBusyId(null);
    }
  };

  const columns = [
    {
      key: "on",
      header: "On",
      render: (ad) =>
        ad.status === "Deleted" ? null : (
          <Switch checked={ad.on} disabled={busyId !== null} label={`${ad.on ? "Pause" : "Switch on"} ${ad.name}`} onChange={(on) => toggle(ad, on)} />
        ),
    },
    {
      key: "name",
      header: "Ad",
      render: (ad) => (
        <div className="max-w-[18rem]">
          <a href={ad.link} target="_blank" rel="noopener noreferrer" className="inline-flex max-w-full items-center gap-1 font-medium text-app-text hover:text-blue-600 dark:hover:text-blue-400">
            <span className="truncate">{ad.name}</span> <Icon icon={ExternalLink} size="sm" tone="muted" />
          </a>
          <p className="truncate text-xs text-app-text-muted" title={ad.places.join("; ")}>
            {ad.places.join("; ")}
          </p>
        </div>
      ),
    },
    {
      key: "status",
      header: "Status",
      render: (ad) => (
        <div className="max-w-[14rem]">
          {ad.status ? <Badge tone={TONE[ad.status] || "gray"}>{ad.status}</Badge> : <span className="text-xs text-app-text-muted">Meta did not answer</span>}
          {ad.reason && <p className="mt-1 whitespace-normal text-xs text-app-text-muted">{ad.reason}</p>}
        </div>
      ),
    },
    { key: "budget", header: "Budget", className: "text-right tabular-nums", render: (ad) => `${budgetIn(ad.dailyBudget, ad.currency)} / day` },
    { key: "runs", header: "Runs", render: runs },
    { key: "phone", header: "Chats go to", className: "tabular-nums", render: (ad) => ad.phone },
  ];

  return (
    <Card
      title="WhatsApp ads"
      description="Facebook and Instagram ads that open a chat with your hotel"
      actions={
        <Button icon={Plus} onClick={() => setCreating(true)}>
          New WhatsApp ad
        </Button>
      }
    >
      {ads.isError ? (
        <ErrorState message={getApiErrorMessage(ads.error, "Could not load your WhatsApp ads.")} onRetry={ads.refetch} />
      ) : !ads.isLoading && !ads.data?.length ? (
        <EmptyState icon={FaWhatsapp} title="No WhatsApp ads yet" description="Make one here. It stays paused until you switch it on." />
      ) : (
        <DataTable columns={columns} rows={ads.data || []} rowKey={(ad) => ad.id} loading={ads.isLoading} skeletonRows={2} />
      )}
      <CreateWhatsAppAdDialog open={creating} hid={hid} onClose={() => setCreating(false)} />
    </Card>
  );
};

export default WhatsAppAdsCard;
