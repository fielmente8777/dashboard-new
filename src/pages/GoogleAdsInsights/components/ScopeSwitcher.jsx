import { ArrowLeft, ChevronRight } from "lucide-react";
import Button from "../../../components/ui/Button";
import Icon from "../../../components/ui/Icon";
import ScrollArea from "../../../components/ui/ScrollArea";
import SelectMenu from "../../../components/ui/SelectMenu";
import Tabs from "../../../components/ui/Tabs";
import { ALL } from "../googleAdsUtils";

const label = (name, item) => (item.paused ? `${name} (paused)` : name);

const Step = ({ title, children }) => (
  <label className="flex min-w-0 flex-col gap-1">
    <span className="text-[11px] font-medium uppercase tracking-wide text-app-text-muted">{title}</span>
    {children}
  </label>
);

// The toolbar above the reports: which report (tabs), and what it is for —
// campaign › ad group › ad, with a back button — so the hotel can switch right
// here without scrolling up to the filters. Every tab follows this choice.
const ScopeSwitcher = ({ selection, select, campaigns, adGroups, ads, tabs, tab, onTab }) => {
  const back = {
    ad: "All ads",
    adGroup: "All ad groups",
    campaign: "All campaigns",
  }[selection.ad !== ALL ? "ad" : selection.adGroup !== ALL ? "adGroup" : selection.campaign !== ALL ? "campaign" : ""];

  const campaignOptions = [
    { value: ALL, label: `All campaigns (${campaigns.data?.length || 0})` },
    ...(campaigns.data || []).map((c) => ({ value: c.campaignId, label: label(c.name || c.campaignId, c) })),
  ];
  const adGroupOptions = [
    { value: ALL, label: `All ad groups (${adGroups.data?.length || 0})` },
    ...(adGroups.data || []).map((g) => ({ value: g.adGroupId, label: label(g.name || g.adGroupId, g) })),
  ];
  const adOptions = [
    { value: ALL, label: `All ads (${ads.data?.length || 0})` },
    ...(ads.data || []).map((a) => ({
      value: a.adId,
      label: label((a.headlines || []).map((h) => h?.text || h).filter(Boolean)[0] || a.finalUrls?.[0] || a.adId, a),
    })),
  ];
  const arrow = <Icon icon={ChevronRight} size="sm" tone="faint" className="mb-2.5 hidden shrink-0 sm:block" />;

  return (
    <div className="rounded-xl border border-app-border! bg-app-surface">
      <ScrollArea arrows label="Reports" className="px-3 pt-3">
        <Tabs tabs={tabs} value={tab} onChange={onTab} className="flex-nowrap!" />
      </ScrollArea>
      <div className="mt-3 flex flex-col gap-3 border-t border-app-border! px-3 py-3 sm:flex-row sm:items-end">
        {back && (
          <Button variant="secondary" size="sm" icon={ArrowLeft} onClick={select.back} className="shrink-0 self-start sm:self-end">
            Back
          </Button>
        )}
        <div className="flex min-w-0 flex-1 flex-col gap-2 sm:flex-row sm:items-end">
          <Step title="Campaign">
            <SelectMenu
              label="Campaign"
              options={campaignOptions}
              value={selection.campaign}
              onChange={select.campaign}
              disabled={campaigns.isFetching || campaignOptions.length < 2}
              className="w-full sm:w-64"
            />
          </Step>
          {selection.campaign !== ALL && (
            <>
              {arrow}
              <Step title="Ad group">
                <SelectMenu
                  label="Ad group"
                  options={adGroupOptions}
                  value={selection.adGroup}
                  onChange={select.adGroup}
                  disabled={adGroups.isFetching || adGroupOptions.length < 2}
                  className="w-full sm:w-56"
                />
              </Step>
            </>
          )}
          {selection.adGroup !== ALL && (
            <>
              {arrow}
              <Step title="Ad">
                <SelectMenu
                  label="Ad"
                  options={adOptions}
                  value={selection.ad}
                  onChange={select.ad}
                  disabled={ads.isFetching || adOptions.length < 2}
                  className="w-full sm:w-56"
                />
              </Step>
            </>
          )}
        </div>
        {back && (
          <p className="text-xs text-app-text-muted sm:max-w-56 sm:text-right">
            Back goes to {back.toLowerCase()}. Every tab shows the choice here.
          </p>
        )}
      </div>
    </div>
  );
};

export default ScopeSwitcher;
