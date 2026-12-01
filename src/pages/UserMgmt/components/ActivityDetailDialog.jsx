import { ExternalLink } from "lucide-react";
import { Link } from "react-router-dom";
import Badge from "../../../components/ui/Badge";
import Dialog from "../../../components/ui/Dialog";
import Icon from "../../../components/ui/Icon";
import { leadViewPath } from "../../../routes/paths";

const fullTime = new Intl.DateTimeFormat("en-IN", { dateStyle: "full", timeStyle: "medium" });

const SOURCE_TEXT = { dashboard: "Dashboard", admin: "Eazotel team (admin panel)", server: "System" };

// detail keys in people's words; anything else is shown with its own key
const DETAIL_LABELS = {
  viewer: "View-only login",
  name: "Name",
  leadId: "Lead",
  callSid: "Call",
  page: "Page",
  label: "Action",
  endpoint: "Changed through",
  created_from: "Source filter",
  stage: "Stage filter",
  source: "Source filter",
  assignee: "Attempted-by filter",
  from: "From",
  to: "To",
  search: "Search",
  access: "Can see",
  typed: "Password typed by hand",
  typedPassword: "Password typed by hand",
};

const showValue = (value) => {
  if (value === null || value === undefined || value === "") return "—";
  if (typeof value === "boolean") return value ? "Yes" : "No";
  if (typeof value === "object") return JSON.stringify(value);
  return String(value);
};

const Row = ({ label, children }) => (
  <div className="grid grid-cols-[9rem_1fr] gap-3 border-b border-app-border! py-2 text-sm last:border-b-0">
    <dt className="text-app-text-muted">{label}</dt>
    <dd className="min-w-0 break-words text-app-text">{children}</dd>
  </div>
);

// One line of the activity log in full: what, who, when, where from and every detail kept.
// `describe(item)` is the list's own wording; `properties` turns a hid into its name.
const ActivityDetailDialog = ({ item, describe, properties = [], onClose }) => {
  if (!item) return null;
  const property = item.hid ? properties.find((p) => String(p.hid) === String(item.hid)) : null;
  const isViewer = Boolean(item.details?.viewer) || item.action?.startsWith("viewer.");
  const details = Object.entries(item.details || {}).filter(([key]) => !(key === "viewer" && isViewer));
  const leadId = item.details?.leadId;

  return (
    <Dialog open title={describe(item)} description={fullTime.format(new Date(item.at))} onClose={onClose}>
      <dl>
        <Row label="Who">
          <span className="flex flex-wrap items-center gap-2">
            {item.actor?.name || item.actor?.email || "Someone"}
            {isViewer && <Badge tone="amber">View-only login</Badge>}
            {item.actor?.kind === "staff" && <Badge tone="blue">Eazotel team</Badge>}
          </span>
          {item.actor?.email && item.actor?.name && <span className="block text-xs text-app-text-muted">{item.actor.email}</span>}
        </Row>
        <Row label="Done from">{SOURCE_TEXT[item.source] || item.source || "—"}</Row>
        <Row label="Property">{property ? property.name || property.hid : item.hid || "Whole account"}</Row>
        {item.ip && <Row label="IP address">{item.ip}</Row>}
        {details.map(([key, value]) => (
          <Row key={key} label={DETAIL_LABELS[key] || key}>
            {key === "leadId" && item.hid ? (
              <Link
                to={leadViewPath(String(value), { hid: item.hid })}
                className="inline-flex items-center gap-1 text-blue-600 hover:underline dark:text-blue-400"
                onClick={onClose}
              >
                Open the lead <Icon icon={ExternalLink} size="xs" />
              </Link>
            ) : (
              showValue(value)
            )}
          </Row>
        ))}
        <Row label="Recorded as">
          <span className="font-mono text-xs text-app-text-muted">{item.action}</span>
          {leadId && !item.hid && <span className="block font-mono text-xs text-app-text-muted">lead {leadId}</span>}
        </Row>
      </dl>
    </Dialog>
  );
};

export default ActivityDetailDialog;
