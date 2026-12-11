import { CheckCircle2, Globe, Pencil } from "lucide-react";
import { useState } from "react";
import { useSelector } from "react-redux";
import { useToast } from "../context/ToastContext";
import { useGetSearchSiteQuery, useSaveSearchSiteMutation } from "../redux/api/analyticsApi";
import { getApiErrorMessage } from "../redux/api/baseApi";
import { selectHid } from "../redux/slice/UserSlice";
import Badge from "./ui/Badge";
import Button from "./ui/Button";
import Card from "./ui/Card";
import { Field, Input } from "./ui/Field";
import Segmented from "./ui/Segmented";

const PROPERTY_TYPES = [
  { value: "domain", label: "Domain" },
  { value: "url_prefix", label: "URL prefix" },
];

// The Google Search Console site linked to the hotel's Analytics property.
const GscSettings = () => {
  const { showToast } = useToast();
  const hid = useSelector(selectHid);
  const site = useGetSearchSiteQuery(hid, { skip: !hid });
  const [saveSite, { isLoading: saving }] = useSaveSearchSiteMutation();
  // the form while someone changes it: { domain, type }; null = show what is saved
  const [draft, setDraft] = useState(null);

  const saved = site.currentData;
  const isConfigured = Boolean(saved?.configured);
  const isEditing = draft !== null || !isConfigured;
  const savedDomain = saved?.domain || "";
  const { domain: rawDomain, type: propertyType } = draft || { domain: savedDomain, type: saved?.type || "domain" };
  const change = (patch) => setDraft({ domain: rawDomain, type: propertyType, ...patch });

  const handleSave = async () => {
    try {
      await saveSite({ hid, domain: rawDomain.trim(), type: propertyType }).unwrap();
      setDraft(null);
      showToast({ message: "Search Console connected" });
    } catch (error) {
      showToast({ message: getApiErrorMessage(error, "Could not save the Search Console settings."), type: "error" });
    }
  };

  const title = (
    <span className="flex items-center gap-2">
      <Globe className="size-4 text-app-text-muted" />
      Google Search Console
    </span>
  );

  if (site.isError) {
    return (
      <Card title={title} description="See which Google searches bring guests to your website.">
        <p className="text-sm text-app-text-muted">
          {site.error?.status === 404
            ? "Connect Google Analytics first. Search Console is linked to your Analytics property."
            : getApiErrorMessage(site.error, "Could not load the Search Console settings.")}
        </p>
      </Card>
    );
  }

  // set up: one line with the domain
  if (isConfigured && !isEditing) {
    return (
      <Card
        title={title}
        actions={
          <Button size="sm" variant="secondary" icon={Pencil} onClick={() => change({})}>
            Change
          </Button>
        }
      >
        <div className="flex items-center gap-2 text-sm text-app-text">
          <CheckCircle2 className="size-4 text-green-500" />
          {savedDomain || "Detected automatically"}
          <Badge tone="green">Connected</Badge>
        </div>
      </Card>
    );
  }

  return (
    <Card title={title} description="Which website should we show Google search data for?">
      {site.isFetching && !saved ? (
        <p className="text-sm text-app-text-muted">Loading…</p>
      ) : (
        <div className="space-y-4">
          <Field as="div" label="Property type in Search Console">
            <Segmented
              label="Property type"
              options={PROPERTY_TYPES}
              value={propertyType}
              onChange={(type) => change({ type })}
            />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Website domain" hint="Your hotel's own website. Just the domain; we format it for you.">
              <Input
                value={rawDomain}
                onChange={(e) => change({ domain: e.target.value })}
                placeholder="www.yourhotel.com"
              />
            </Field>
          </div>
          <div className="flex justify-end gap-2">
            {isConfigured && (
              <Button
                variant="secondary"
                onClick={() => setDraft(null)}
                disabled={saving}
              >
                Cancel
              </Button>
            )}
            <Button onClick={handleSave} loading={saving} disabled={!rawDomain.trim()}>
              Save
            </Button>
          </div>
        </div>
      )}
    </Card>
  );
};

export default GscSettings;
