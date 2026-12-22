export const NO_CAMPAIGN = "Not from an ad campaign";

/**
 * The pick of lead sources and ad campaigns. value = { sources, campaigns }: whole sources, plus
 * single campaigns [{ source, name }] of sources that are only partly ticked. Both empty = every
 * lead. A source whose campaigns are all ticked becomes a whole source again. Each change gives
 * the next value, or null when nothing is ticked any more (the caller switches the box off).
 */
export class LeadPickModel {
  constructor(items, value) {
    this.items = items;
    this.value = value;
    this.all = !value.sources.length && !value.campaigns.length;
  }

  sourceState(source) {
    if (this.all || this.value.sources.includes(source)) return "on";
    return this.value.campaigns.some((c) => c.source === source) ? "some" : "off";
  }

  campaignOn(source, name) {
    return this.sourceState(source) === "on" || this.value.campaigns.some((c) => c.source === source && c.name === name);
  }

  /** "all" spelled out as every whole source, to change one thing in it */
  expanded() {
    return this.all ? { sources: this.items.map((i) => i.value), campaigns: [] } : this.value;
  }

  /** fully ticked campaign lists become whole sources; everything = [] + []; nothing = null */
  normalize({ sources, campaigns }) {
    const whole = sources.filter((s) => this.items.some((i) => i.value === s));
    let parts = campaigns.filter((c) => !whole.includes(c.source));
    for (const item of this.items) {
      const names = (item.campaigns || []).map((c) => c.name);
      if (!names.length || whole.includes(item.value)) continue;
      if (parts.filter((c) => c.source === item.value).length === names.length) {
        whole.push(item.value);
        parts = parts.filter((c) => c.source !== item.value);
      }
    }
    if (!whole.length && !parts.length) return null;
    if (whole.length === this.items.length) return { sources: [], campaigns: [] };
    return { sources: whole, campaigns: parts };
  }

  toggleSource(source) {
    const now = this.expanded();
    const on = this.sourceState(source) === "on";
    return this.normalize({
      sources: on ? now.sources.filter((s) => s !== source) : [...now.sources, source],
      campaigns: now.campaigns.filter((c) => c.source !== source),
    });
  }

  toggleCampaign(source, name) {
    const now = this.expanded();
    if (now.sources.includes(source)) {
      // the whole source was ticked: keep every campaign of it but this one
      const item = this.items.find((i) => i.value === source);
      return this.normalize({
        sources: now.sources.filter((s) => s !== source),
        campaigns: [
          ...now.campaigns,
          ...(item?.campaigns || []).filter((c) => c.name !== name).map((c) => ({ source, name: c.name })),
        ],
      });
    }
    const has = now.campaigns.some((c) => c.source === source && c.name === name);
    return this.normalize({
      sources: now.sources,
      campaigns: has
        ? now.campaigns.filter((c) => !(c.source === source && c.name === name))
        : [...now.campaigns, { source, name }],
    });
  }
}

/** "Facebook (2 ad campaigns), Eazbot": the leads part of the "Sending to" summary. */
export const leadPickText = (items, value) => {
  if (!value.sources.length && !value.campaigns.length) return "all sources";
  const label = (source) => items.find((i) => i.value === source)?.label || source;
  // a Google Ads campaign is keyed "gads:<id>": show its name
  const campaignLabel = (source, name) =>
    items.find((i) => i.value === source)?.campaigns?.find((c) => c.name === name)?.label || name || NO_CAMPAIGN.toLowerCase();
  const parts = value.sources.map(label);
  const bySource = new Map();
  for (const c of value.campaigns) bySource.set(c.source, [...(bySource.get(c.source) || []), c.name]);
  for (const [source, names] of bySource) {
    parts.push(
      names.length === 1
        ? `${label(source)}: ${campaignLabel(source, names[0])}`
        : `${label(source)} (${names.length} ad campaigns)`,
    );
  }
  return `from ${parts.join(", ")}`;
};
