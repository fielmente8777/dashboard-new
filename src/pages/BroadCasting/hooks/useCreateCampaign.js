import { useEffect, useMemo, useRef, useState } from "react";
import {
  getTemplateDefaults,
  isTemplateFilled,
} from "../../../components/WhatsApp/templateValues";
import { useApiAction } from "../../../hooks/useApiAction";
import useDebounce from "../../../hooks/useDebounce";
import { hasTenant, useTenant } from "../../../hooks/useTenant";
import {
  useCreateCampaignMutation,
  useGetCampaignContactsCountQuery,
  useGetCampaignLimitsQuery,
  useGetCampaignPreviewQuery,
  useGetWhatsAppGroupsQuery,
} from "../../../redux/api/broadcastApi";
import { useGetWhatsAppTemplatesQuery } from "../../../redux/api/callsApi";
import { useGetTradeAccessQuery, useGetTradeFacetsQuery } from "../../../redux/api/tradeDirectoryApi";
import {
  useGetCampaignAudienceQuery,
  useGetCampaignSourcesQuery,
  useGetTradeWhatsappAudienceQuery,
} from "../../../redux/api/whatsappApi";
import {
  DAILY_SEND_LIMIT,
  PRICE_PER_MESSAGE,
  buildCampaignTemplate,
  estimateDuration,
} from "../broadcastUtils";
import { formatMoney } from "../../../utils/currency/CurrencyConverter.js";

const EMPTY_VALUES = { body: [], header: [] };

// gian rejects imports larger than this (campaignController.createCampaign)
export const MAX_IMPORTED_RECIPIENTS = 10000;

const isApproved = (template) =>
  !template.status || template.status.toUpperCase() === "APPROVED";

/** the template's tracked website button (URL `<linkBase>{{1}}`), or null */
export const trackedButtonOf = (template, linkBase) => {
  if (!template || !linkBase) return null;
  const buttons = (template.components || []).find((c) => String(c.type).toUpperCase() === "BUTTONS")?.buttons || [];
  return (
    buttons.find(
      (b) => String(b.type).toUpperCase() === "URL" && String(b.url || "").startsWith(linkBase) && String(b.url).includes("{{1}}"),
    ) || null
  );
};

const isPage = (url) => /^https?:\/\/\S+\.\S+/.test(String(url || "").trim());

const toggle = (list, value) =>
  list.includes(value) ? list.filter((v) => v !== value) : [...list, value];

/**
 * Everything the "New WhatsApp campaign" pop-up needs. Everything goes from the hotel's OWN
 * WhatsApp number with its own template, through gian (owner, 2026-11-26). Audiences, together
 * and de-duplicated by gian; only people with a WhatsApp number ever count:
 *   - crm       the hotel's guests & leads, from every source or the ticked ones
 *   - imported  numbers from an Excel / CSV file (WhatsApp page → Import contacts)
 *   - trade     Trade Directory partners with a mobile: the hotel's own trade contacts, Eazotel's
 *               directory (with approved access) or both; gian reads the numbers itself
 *   - groups    WhatsApp groups (Groups tab): numbers imported into named lists; gian reads them
 *   - contacts  the Contacts list of this property (numbers with a phone)
 * Leads can be narrowed to sources and to single ad campaigns (Meta / utm). Once a template is
 * picked, gian's preview gives the exact count (one per number) and leaves out the numbers that
 * already got this template when "skip" is on (default), so nobody gets the same message twice.
 * A template whose website button is Eazotel's tracked link asks for the page it opens, so each
 * person's tap is recorded (campaign details → Opened link).
 */
export const useCreateCampaign = ({
  open,
  onCreated,
  importedContacts = [],
  presetGroupIds = [],
  campaignMode = "default",
  // what Undo gave back (the settings this pop-up had when the campaign was made), or null
  restore = null,
}) => {
  const tenant = useTenant();
  const run = useApiAction();
  const skip = !open || !hasTenant(tenant);
  const hasImported = importedContacts.length > 0;

  const [name, setName] = useState("");
  const [category, setCategory] = useState("marketing");
  const [template, setTemplate] = useState(null);
  const [values, setValues] = useState(EMPTY_VALUES);

  const [crm, setCrm] = useState(true);
  const [sources, setSources] = useState([]); // none (and no campaigns) = every source
  const [campaigns, setCampaigns] = useState([]); // single ad campaigns: [{ source, name }]
  const [contacts, setContacts] = useState(false);
  const [skipSent, setSkipSent] = useState(true);
  const [useImported, setUseImported] = useState(false);
  const [trade, setTrade] = useState(false);
  const [tradePool, setTradePool] = useState("mine");
  const [tradeSegments, setTradeSegments] = useState([]);
  const [useGroups, setUseGroups] = useState(false);
  const [groupIds, setGroupIds] = useState([]);
  const [linkUrl, setLinkUrl] = useState("");
  const presetKey = presetGroupIds.join(",");
  // after Undo: the template to pick again once the templates have loaded
  const restoreTemplate = useRef(null);

  // fresh each time it opens; an imported file starts as the audience. After Undo, everything
  // as it was when the campaign was made.
  useEffect(() => {
    if (!open) return;
    if (restore) {
      const r = restore;
      const list = (value) => (Array.isArray(value) ? value : []);
      setName(String(r.name || ""));
      setCategory(r.category === "utility" ? "utility" : "marketing");
      setTemplate(null);
      setValues(EMPTY_VALUES);
      restoreTemplate.current = r.templateName ? { name: r.templateName, values: r.values } : null;
      setCrm(Boolean(r.crm));
      setSources(list(r.sources));
      setCampaigns(list(r.campaigns));
      setContacts(Boolean(r.contacts));
      setSkipSent(r.skipSent !== false);
      setUseImported(Boolean(r.useImported) && hasImported);
      setTrade(Boolean(r.trade));
      setTradePool(["mine", "directory", "both"].includes(r.tradePool) ? r.tradePool : "mine");
      setTradeSegments(list(r.tradeSegments));
      setUseGroups(Boolean(r.useGroups));
      setGroupIds(list(r.groupIds));
      setLinkUrl(String(r.linkUrl || ""));
      return;
    }
    restoreTemplate.current = null;
    setName("");
    setCategory("marketing");
    setTemplate(null);
    setValues(EMPTY_VALUES);
    setSources([]);
    setCampaigns([]);
    setContacts(false);
    setSkipSent(true);
    const preset = presetKey ? presetKey.split(",") : [];
    setCrm(!hasImported && !preset.length);
    setUseImported(hasImported);
    setUseGroups(preset.length > 0);
    setGroupIds(preset);
    setLinkUrl("");
    setTrade(false);
    setTradePool("mine");
    setTradeSegments([]);
  }, [open, hasImported, campaignMode, presetKey, restore]);

  /* ── the hotel's WhatsApp (gian) ── */
  const templatesQuery = useGetWhatsAppTemplatesQuery(tenant.hid, { skip });
  const templates = useMemo(
    () => (templatesQuery.data || []).filter((t) => isApproved(t) && t.category?.toLowerCase() === category),
    [templatesQuery.data, category],
  );
  // after Undo: the same template with the same values, once it is in the list
  useEffect(() => {
    const wanted = restoreTemplate.current;
    if (!open || !wanted || !templates.length) return;
    restoreTemplate.current = null;
    const found = templates.find((t) => t.name === wanted.name);
    if (!found) return;
    const defaults = getTemplateDefaults(found);
    const kept = wanted.values && typeof wanted.values === "object" ? wanted.values : {};
    setTemplate(found);
    setValues({
      body: Array.isArray(kept.body) && kept.body.length === defaults.body.length ? kept.body : defaults.body,
      header: Array.isArray(kept.header) && kept.header.length === defaults.header.length ? kept.header : defaults.header,
    });
  }, [open, templates]);
  const sourcesQuery = useGetCampaignSourcesQuery(tenant.hid, { skip });
  const crmQuery = useGetCampaignAudienceQuery({ hid: tenant.hid, sources, campaigns }, { skip: skip || !crm });
  const contactsQuery = useGetCampaignContactsCountQuery(tenant.hid, { skip });
  const contactsCount = contactsQuery.data || 0;
  const crmCount = crmQuery.data || 0;
  // Meta's 24-hour limit for this number, what is used, the pace, the caps, rates and wallet
  const limitsQuery = useGetCampaignLimitsQuery(tenant.hid, { skip });
  const limits = limitsQuery.data;
  const maxRecipients = limits?.maxRecipients || MAX_IMPORTED_RECIPIENTS;

  /* ── WhatsApp groups (gian) ── */
  const groupsQuery = useGetWhatsAppGroupsQuery(tenant.hid, { skip });
  const groupList = groupsQuery.data || [];
  // a number in two groups goes once: the sum is an upper bound, like the other lists
  const groupCount = useGroups
    ? groupList.filter((g) => groupIds.includes(g.id)).reduce((sum, g) => sum + (g.count || 0), 0)
    : 0;

  /* ── tracked link: the template's website button opens this page, through Eazotel ── */
  const trackedButton = trackedButtonOf(template, limits?.linkBase);

  /* ── Trade Directory partners: categories from the data (gian-new), the count from gian ── */
  const access = useGetTradeAccessQuery(undefined, { skip });
  const approved = access.data?.status === "approved";
  const tradeFacets = useGetTradeFacetsQuery(tradePool, { skip: skip || (tradePool !== "mine" && !approved) });
  const tradeQuery = useGetTradeWhatsappAudienceQuery(
    { hid: tenant.hid, pool: tradePool, segments: tradeSegments },
    { skip: skip || !trade || (tradePool !== "mine" && !approved) },
  );
  const tradeCount = trade ? tradeQuery.data?.reachable || 0 : 0;

  const [createCampaign, { isLoading: creating }] = useCreateCampaignMutation();

  /* ── totals ── */
  const importedCount = useImported ? importedContacts.length : 0;
  const anyList = crm || useImported || trade || useGroups || contacts;

  /** who gets it, as gian reads it (create and preview take the same body) */
  const audienceBody = useMemo(() => {
    const body = {
      ...(crm && sources.length ? { sources } : {}),
      ...(crm && campaigns.length ? { campaigns } : {}),
      ...(trade ? { trade: { pool: tradePool, segments: tradeSegments } } : {}),
      ...(useGroups && groupIds.length ? { groupIds } : {}),
      ...(contacts ? { contacts: true } : {}),
      skipAlreadySent: skipSent,
    };
    // the "Guests & leads only" campaign: the leads, nothing else, also when unticked
    if (useImported || trade || (useGroups && groupIds.length) || contacts) body.includeCrm = crm;
    return body;
  }, [crm, sources, campaigns, trade, tradePool, tradeSegments, useGroups, groupIds, contacts, skipSent, useImported]);

  // the exact count from the start: one per number over every ticked list, and once a template is
  // picked, less those who already got it. The cost uses the chosen template type's rate.
  // Debounced as text: a new object each render would never settle.
  const previewKey = useDebounce(
    anyList && !(useGroups && !groupIds.length)
      ? JSON.stringify({
          hid: tenant.hid,
          template: { templateName: template?.name, templateCategory: category },
          ...audienceBody,
          ...(useImported ? { recipients: importedContacts.map((c) => ({ name: c.name || "", phone: c.phone })) } : {}),
        })
      : "",
    400,
  );
  const previewArgs = useMemo(() => (previewKey ? JSON.parse(previewKey) : null), [previewKey]);
  const previewQuery = useGetCampaignPreviewQuery(previewArgs, { skip: skip || !previewArgs });
  const preview = previewArgs && !previewQuery.isError ? previewQuery.data : null;
  const previewLoading = Boolean(previewArgs) && previewQuery.isFetching;

  const audienceLoading = (crm && crmQuery.isFetching) || (trade && tradeQuery.isFetching) || previewLoading;
  // gian's exact count; only while it is first counting, the lists added up
  const audience = preview
    ? preview.willSend
    : (crm ? crmCount : 0) + importedCount + tradeCount + groupCount + (contacts ? contactsCount : 0);
  // ₹ from the property's WhatsApp wallet, at Eazotel's price for the template category
  const rates = limits?.rates || PRICE_PER_MESSAGE;
  const perMessage = rates[category] ?? PRICE_PER_MESSAGE[category] ?? 0;
  const cost = Math.round(audience * perMessage * 100) / 100;
  const walletBalance = limits?.walletBalance;
  const walletShort = walletBalance != null && cost > walletBalance;
  // more than this number may message in a day: it goes out over several days (gian plans it)
  const dailyLimit = limits?.dailyLimit ?? DAILY_SEND_LIMIT;
  const overLimit = dailyLimit !== -1 && audience > Math.floor(dailyLimit * 0.9);
  const duration = estimateDuration(audience, limits);
  const busy = limits && limits.activeCampaigns >= limits.maxActiveCampaigns;

  // "Send test" needs only the message: a template with every value, and the page of its link
  const testBlocked = !template
    ? "Choose a template first"
    : !isTemplateFilled(values)
      ? "Fill in every template value first"
      : trackedButton && !isPage(linkUrl)
        ? "Add the page the link opens first"
        : null;

  const missing = !name.trim()
    ? "Give the campaign a name"
    : !anyList
      ? "Choose who gets it"
      : useGroups && !groupIds.length
        ? "Pick at least one group"
        : !template
          ? "Choose a template"
          : !isTemplateFilled(values)
            ? "Fill in every template value"
            : trackedButton && !isPage(linkUrl)
              ? "Add the page the link opens (https://…)"
              : busy
                ? `${limits.activeCampaigns} campaigns are still sending. Wait for one to finish.`
                : limits?.quality === "RED"
                  ? "Meta rates your number's quality red: wait until it recovers"
                  : null;
  const blocked =
    missing ||
    (audienceLoading
      ? "Counting…"
      : audience === 0
        ? preview?.alreadySent
          ? "Everyone here already got this template"
          : "No one with a WhatsApp number matches"
        : audience > maxRecipients
          ? `Over ${maxRecipients.toLocaleString("en-IN")} people: pick fewer and send the rest in another campaign`
          : walletShort
            ? `Costs ${formatMoney(cost)}; your WhatsApp wallet has ${formatMoney(walletBalance)}. Recharge it first.`
            : null);

  const submit = async () => {
    if (blocked) return;
    const recipients = useImported ? importedContacts.map((c) => ({ name: c.name || "", phone: c.phone })) : [];
    const payload = {
      hid: tenant.hid,
      campaignName: name.trim(),
      template: buildCampaignTemplate(template, values),
      ...audienceBody,
      ...(trackedButton ? { linkUrl: linkUrl.trim() } : {}),
    };
    if (recipients.length) payload.recipients = recipients;
    // everything in this pop-up, so Undo (in the minutes before it starts) can open it again.
    // Not the imported numbers: the page keeps those itself.
    payload.restore = {
      name: name.trim(),
      category,
      templateName: template.name,
      values,
      crm,
      sources,
      campaigns,
      contacts,
      skipSent,
      useImported,
      trade,
      tradePool,
      tradeSegments,
      useGroups,
      groupIds,
      linkUrl: linkUrl.trim(),
    };

    // the toast (with its Undo) is shown by the page
    const created = await run(createCampaign(payload));
    if (created) onCreated?.(created?.result || {});
  };

  return {
    name,
    setName,
    // message
    category,
    changeCategory: (value) => {
      setCategory(value);
      setTemplate(null);
      setValues(EMPTY_VALUES);
    },
    templates,
    templatesLoading: templatesQuery.isLoading,
    template,
    chooseTemplate: (value) => {
      setTemplate(value);
      setValues(getTemplateDefaults(value));
    },
    values,
    setValues,
    // audiences
    crm,
    setCrm,
    sources,
    toggleSource: (s) => setSources((now) => toggle(now, s)),
    clearSources: () => setSources([]),
    setSources,
    campaigns,
    setCampaigns,
    sourceList: sourcesQuery.data?.sources || [],
    sourcesLoading: sourcesQuery.isLoading,
    crmTotal: sourcesQuery.data?.total || 0,
    crmCount,
    hasImported,
    importedCount: importedContacts.length,
    useImported,
    setUseImported,
    trade,
    setTrade,
    approved,
    tradePool,
    setTradePool: (p) => {
      setTradePool(p);
      setTradeSegments([]);
    },
    tradeSegments,
    toggleTradeSegment: (s) => setTradeSegments((now) => toggle(now, s)),
    clearTradeSegments: () => setTradeSegments([]),
    setTradeSegments,
    tradeFacets: tradeFacets.data,
    tradeAvailable: !tradeFacets.isError,
    tradeCount,
    useGroups,
    setUseGroups,
    groupIds,
    toggleGroup: (id) => setGroupIds((now) => toggle(now, id)),
    setGroupIds,
    groupList,
    groupsLoading: groupsQuery.isLoading,
    groupCount,
    contacts,
    setContacts,
    contactsCount,
    contactsLoading: contactsQuery.isLoading,
    // never the same template twice to a number
    skipSent,
    setSkipSent,
    preview,
    previewLoading,
    // tracked link
    trackedButton,
    linkUrl,
    setLinkUrl,
    quality: limits?.quality || null,
    // totals
    audience,
    audienceLoading,
    cost,
    perMessage,
    walletBalance,
    walletShort,
    // after staff add WhatsApp balance from the dialog
    refetchLimits: limitsQuery.refetch,
    // Meta's 24-hour limit, used and left (shown at the top of the pop-up)
    limits,
    overLimit,
    dailyLimit,
    duration,
    limitsKnown: Boolean(limits),
    missing: blocked,
    creating,
    submit,
    // "Send test"
    testBlocked,
    testTemplate: template && !testBlocked ? buildCampaignTemplate(template, values) : null,
    hid: tenant.hid,
    testLimits: limits?.test || { maxNumbers: 5, perHour: 30 },
    undoSeconds: limits?.undoSeconds ?? null,
  };
};
