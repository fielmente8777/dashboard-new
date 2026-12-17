import { FileCode2, Globe, Megaphone, Webhook } from "lucide-react";
import { useState } from "react";
import Badge from "../../../components/ui/Badge";
import Icon from "../../../components/ui/Icon";
import Notice from "../../../components/ui/Notice";
import SettingsCard from "../../../components/ui/SettingsCard";
import { API_URLS } from "../../../config/env";
import { useConfirm } from "../../../context/ConfirmContext";
import { useApiAction } from "../../../hooks/useApiAction";
import { useTenant } from "../../../hooks/useTenant";
import { useGetLeadWebhookStatusQuery, useSetLeadWebhookMovedMutation } from "../../../redux/api/leadsApi";
import CopyField from "./CopyField";

// The old gian links (/api/v1/lead-webhook/*) show only to an account whose leads came through
// them (gian-new GET /leads/webhooks: usedOld), until someone ticks "Done" (movedAt). New
// accounts see only the new links. Set to false once gian's old links are switched off.
const SHOW_OLD_ENDPOINTS = true;

const q = (hid) => (hid ? `?hid=${encodeURIComponent(hid)}` : "");

// Every endpoint leads can be sent to, filled in for this account. The new ones are gian-new's
// (modules/leads, /api/v1/public/leads and /api/v1/public/lead-webhooks/*).
const buildWebhooks = ({ domain, ndid, hid }) => [
  {
    key: "website",
    icon: Globe,
    title: "Eazotel website form",
    description: "Enquiry forms on your Eazotel website send leads here, identified by the form domain.",
    // Eazotel websites were moved to this by Eazotel, so there is no old link to show
    url: `${API_URLS.app}/api/v1/public/leads`,
    fields: [
      { label: "Form domain (domain)", value: domain },
      { label: "Location id (hid)", value: hid },
    ],
  },
  {
    key: "google",
    icon: Megaphone,
    title: "Google Ads lead forms",
    platform: "Google Ads",
    description: "In Google Ads → Lead form → Webhook integration, paste the URL and the key.",
    note: "Leads go to your first location.",
    url: `${API_URLS.app}/api/v1/public/lead-webhooks/google`,
    oldUrl: `${API_URLS.node}/api/v1/lead-webhook/create`,
    fields: [{ label: "Key", value: ndid }],
  },
  {
    key: "wordpress",
    icon: FileCode2,
    title: "WordPress forms",
    platform: "WordPress",
    description:
      'Elementor: add a Webhook action to the form. Name the fields "Full Name", "Email" and "Contact number"; other fields are kept as lead details.',
    url: `${API_URLS.app}/api/v1/public/lead-webhooks/wordpress/${ndid}${q(hid)}`,
    oldUrl: `${API_URLS.node}/api/v1/lead-webhook/wordpress/${ndid}/create`,
    fields: [],
  },
  {
    key: "webflow",
    icon: Webhook,
    title: "Webflow forms",
    platform: "Webflow",
    description: "In Webflow → Site settings → Integrations → Webhooks, add a Form submission webhook.",
    url: `${API_URLS.app}/api/v1/public/lead-webhooks/webflow/${ndid}${q(hid)}`,
    oldUrl: `${API_URLS.node}/api/v1/lead-webhook/webflow/${ndid}/create${q(hid)}`,
    fields: [],
  },
];

// The old link of one webhook with the "Done" box. Ticking it (after a confirm) hides the old link
// for everyone on the account; gian-new keeps the choice.
const OldEndpoint = ({ hid, kind, platform, url }) => {
  const { confirm } = useConfirm();
  const run = useApiAction();
  const [setMoved, { isLoading }] = useSetLeadWebhookMovedMutation();
  const [ticked, setTicked] = useState(false);

  const onTick = async () => {
    setTicked(true);
    const ok = await confirm(
      `Have you pasted the new endpoint into ${platform}? The old one will be hidden here and stops working in a few days.`,
      { title: "Moved to the new endpoint?", confirmText: "Yes, done" },
    );
    if (!ok) return setTicked(false);
    const done = await run(setMoved({ hid, kind, moved: true }), {
      success: "Done. Only the new endpoint is shown from now on.",
      error: "Could not save. Please try again.",
    });
    if (!done) setTicked(false);
  };

  return (
    <div className="min-w-0 space-y-2 rounded-lg border border-dashed border-app-border! p-3 sm:col-span-2">
      <div className="opacity-70">
        <Badge tone="gray">Old · deprecated, stops in a few days</Badge>
        <div className="mt-1">
          <CopyField label="Old endpoint (you are using this now)" value={url} />
        </div>
      </div>
      <label className="flex cursor-pointer items-start gap-2 text-sm text-app-text">
        <input
          type="checkbox"
          checked={ticked}
          disabled={isLoading || ticked}
          onChange={onTick}
          className="mt-0.5 size-4 shrink-0 cursor-pointer accent-blue-600"
        />
        <span>
          Done: we put the new endpoint in {platform}
          <span className="block text-xs text-app-text-muted">The old one is then no longer shown here.</span>
        </span>
      </label>
    </div>
  );
};

const LeadWebhooks = ({ id, domain }) => {
  const { hid, ndid } = useTenant();

  const status = useGetLeadWebhookStatusQuery(hid, { skip: !hid || !SHOW_OLD_ENDPOINTS });

  if (!ndid) return null;
  // the old link of a webhook shows only while this account used it and hasn't moved
  const showOld = (key) => SHOW_OLD_ENDPOINTS && Boolean(status.data?.[key]?.usedOld) && !status.data?.[key]?.movedAt;
  const webhooks = buildWebhooks({ domain, ndid, hid });
  const toMove = webhooks.filter((w) => w.oldUrl && showOld(w.key));

  return (
    <SettingsCard
      id={id}
      icon={Webhook}
      title="Lead webhooks"
      description="Connect your forms and ads so new enquiries arrive in Leads automatically."
      bodyClassName="px-0! py-0!"
      footer={<span>Keep these values private: anyone with them can send leads to your account.</span>}
    >
      {toMove.length > 0 && (
        <div className="px-4 pt-5 sm:px-6">
          <Notice tone="warning" title={`Please update ${toMove.map((w) => w.platform).join(", ")} to the new endpoint`}>
            You are sending leads to an old endpoint that will be switched off in a few days. Copy the new endpoint into the
            platform in place of the old one, then tick “Done” under it.
          </Notice>
        </div>
      )}
      <ul className="divide-y divide-app-border!">
        {webhooks.map(({ key, icon, title, platform, description, note, url, oldUrl, fields }) => (
          <li key={key} className="flex flex-col gap-3 px-4 py-5 sm:px-6 xl:flex-row xl:gap-6">
            <div className="flex min-w-0 gap-3 xl:w-72 xl:shrink-0">
              <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-app-surface-secondary text-app-text-muted">
                <Icon icon={icon} size="sm" />
              </span>
              <div className="min-w-0">
                <p className="text-sm font-medium text-app-text">{title}</p>
                <p className="mt-0.5 text-xs leading-5 text-app-text-muted">{description}</p>
                {note && (
                  <Badge tone="amber" className="mt-1.5">
                    {note}
                  </Badge>
                )}
              </div>
            </div>
            <div className="grid min-w-0 flex-1 grid-cols-1 gap-2 sm:grid-cols-2">
              <div className="min-w-0 space-y-1 sm:col-span-2">
                {showOld(key) && <Badge tone="green">Latest · use this</Badge>}
                <CopyField label="Endpoint (POST)" value={url} />
              </div>
              {fields
                .filter((field) => field.value)
                .map((field) => (
                  <div key={field.label} className="min-w-0">
                    <CopyField label={field.label} value={field.value} />
                  </div>
                ))}
              {oldUrl && showOld(key) && <OldEndpoint hid={hid} kind={key} platform={platform} url={oldUrl} />}
            </div>
          </li>
        ))}
      </ul>
    </SettingsCard>
  );
};

export default LeadWebhooks;
