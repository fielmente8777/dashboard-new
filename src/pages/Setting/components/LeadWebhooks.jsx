import { FileCode2, Globe, Megaphone, Webhook } from "lucide-react";
import Badge from "../../../components/ui/Badge";
import Icon from "../../../components/ui/Icon";
import Notice from "../../../components/ui/Notice";
import SettingsCard from "../../../components/ui/SettingsCard";
import { API_URLS } from "../../../config/env";
import { useTenant } from "../../../hooks/useTenant";
import CopyField from "./CopyField";

// While hotels move their forms and ads to the new endpoints (gian-new), the old ones (nexon,
// gian /api/v1/lead-webhook) are shown under them as deprecated. They keep working until they are
// switched off; then set this to false and the old links leave the page.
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
    url: `${API_URLS.app}/api/v1/public/leads`,
    oldUrl: `${API_URLS.core}/eazotel/addcontacts`,
    fields: [
      { label: "Form domain (domain)", value: domain },
      { label: "Location id (hid)", value: hid },
    ],
  },
  {
    key: "google",
    icon: Megaphone,
    title: "Google Ads lead forms",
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
    description: "In Webflow → Site settings → Integrations → Webhooks, add a Form submission webhook.",
    url: `${API_URLS.app}/api/v1/public/lead-webhooks/webflow/${ndid}${q(hid)}`,
    oldUrl: `${API_URLS.node}/api/v1/lead-webhook/webflow/${ndid}/create${q(hid)}`,
    fields: [],
  },
];

const LeadWebhooks = ({ id, domain }) => {
  const { hid, ndid } = useTenant();

  if (!ndid) return null;
  const webhooks = buildWebhooks({ domain, ndid, hid });

  return (
    <SettingsCard
      id={id}
      icon={Webhook}
      title="Lead webhooks"
      description="Connect your forms and ads so new enquiries arrive in Leads automatically."
      bodyClassName="px-0! py-0!"
      footer={<span>Keep these values private: anyone with them can send leads to your account.</span>}
    >
      {SHOW_OLD_ENDPOINTS && (
        <div className="px-4 pt-5 sm:px-6">
          <Notice tone="warning" title="New endpoints: please update your forms and ads">
            Each connection below has a new endpoint on our latest server. Copy it into the form or ad platform in place of
            the old one. The old endpoints still work for now, but they will be switched off in a few days and then removed
            from this page.
          </Notice>
        </div>
      )}
      <ul className="divide-y divide-app-border!">
        {webhooks.map(({ key, icon, title, description, note, url, oldUrl, fields }) => (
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
                {SHOW_OLD_ENDPOINTS && <Badge tone="green">Latest · use this</Badge>}
                <CopyField label="Endpoint (POST)" value={url} />
              </div>
              {fields
                .filter((field) => field.value)
                .map((field) => (
                  <div key={field.label} className="min-w-0">
                    <CopyField label={field.label} value={field.value} />
                  </div>
                ))}
              {SHOW_OLD_ENDPOINTS && (
                <div className="min-w-0 space-y-1 opacity-70 sm:col-span-2">
                  <Badge tone="gray">Old · deprecated, stops in a few days</Badge>
                  <CopyField label="Old endpoint" value={oldUrl} />
                </div>
              )}
            </div>
          </li>
        ))}
      </ul>
    </SettingsCard>
  );
};

export default LeadWebhooks;
