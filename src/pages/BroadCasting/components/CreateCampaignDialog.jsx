import {
  AlertTriangle,
  Bot,
  BookUser,
  ContactRound,
  Plus,
  CalendarCheck,
  Check,
  CircleDashed,
  Clock,
  Coins,
  ConciergeBell,
  Eye,
  Facebook,
  FlaskConical,
  Undo2,
  FileSpreadsheet,
  FileText,
  FolderOpen,
  Globe,
  Link2,
  IndianRupee,
  Instagram,
  Loader2,
  Mail,
  MessageCircle,
  Phone,
  ShieldCheck,
  Users,
} from "lucide-react";

import TemplateChooser from "../../../components/WhatsApp/TemplateChooser";
import WhatsAppMark from "../../../components/WhatsApp/WhatsAppMark";
import Button from "../../../components/ui/Button";
import Dialog from "../../../components/ui/Dialog";
import { Field, Input } from "../../../components/ui/Field";
import Segmented from "../../../components/ui/Segmented";
import { Skeleton } from "../../../components/ui/States";
import { Sources } from "../../../data/constant";
import { useTradeCategories } from "../../TradeDirectory/useTradeCategories";
import {
  DAILY_SEND_LIMIT,
  TEMPLATE_CATEGORIES,
  formatNumber,
  formatRupees,
} from "../broadcastUtils";
import { useCreateCampaign } from "../hooks/useCreateCampaign";
import { useState } from "react";
import { AudienceCheckList, AudienceRecap, LeadSourcePicker } from "./AudienceCheckList";
import { leadPickText } from "../utils/leadPick";
import CreateTemplate from "../../Channels/Whatsapp/components/CreateTemplate";
import TestSendDialog from "./TestSendDialog";
import { MetaDailyLimit, WrongNumbers } from "./NumberCheck";
import { StaffAddBalance } from "../../Channels/Whatsapp/components/WhatsAppCredits/StaffWalletPanel";
import Switch from "../../../components/ui/Switch";
import { formatMoney } from "../../../utils/currency/CurrencyConverter.js";

const SOURCE_ICON = {
  eazbot: Bot,
  webform: FileText,
  whatsapp: MessageCircle,
  facebook: Facebook,
  google: Globe,
  visitors: Eye,
  exotel: Phone,
  insta_ad_dm: Instagram,
  instagram: Instagram,
  front_desk: ConciergeBell,
  booking_engine: CalendarCheck,
  email: Mail,
};
const sourceLabel = (value) =>
  Sources.find((s) => s.value === value)?.label ||
  value.replace(/[_-]+/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());

const Step = ({ number, title, hint, children }) => (
  <section className="space-y-3">
    <div className="flex items-start gap-2.5">
      <span className="mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full bg-emerald-600 text-[11px] font-semibold text-white">
        {number}
      </span>
      <div className="min-w-0">
        <h3 className="text-sm font-semibold text-app-text">{title}</h3>
        {hint && <p className="text-xs text-app-text-muted">{hint}</p>}
      </div>
    </div>
    <div className="space-y-3 sm:pl-7.5">{children}</div>
  </section>
);

/** One audience: a tick card; its options open below it when ticked. */
const AudienceCard = ({
  checked,
  onChange,
  icon: CardIcon,
  tint,
  title,
  sub,
  count,
  counting,
  disabled,
  children,
}) => (
  <div
    className={`overflow-hidden rounded-xl border transition ${
      checked
        ? "border-emerald-500/60! bg-emerald-500/[0.04] ring-1 ring-emerald-500/30"
        : "border-app-border!"
    } ${disabled ? "opacity-50" : ""}`}
  >
    <button
      type="button"
      role="checkbox"
      aria-checked={checked}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className="flex w-full items-center gap-3 px-3 py-3 text-left enabled:hover:bg-app-surface-secondary/50 disabled:cursor-not-allowed"
    >
      <span
        className={`flex size-4 shrink-0 items-center justify-center rounded border ${
          checked
            ? "border-emerald-600! bg-emerald-600 text-white"
            : "border-app-border!"
        }`}
      >
        {checked && <Check className="size-3" />}
      </span>
      <span
        className={`flex size-9 shrink-0 items-center justify-center rounded-lg ${tint}`}
      >
        <CardIcon className="size-4.5" aria-hidden />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-medium text-app-text">{title}</span>
        {sub && (
          <span className="block text-xs text-app-text-muted">{sub}</span>
        )}
      </span>
      {count != null && (
        <span className="shrink-0 rounded-full bg-app-surface-secondary px-2.5 py-0.5 text-xs font-semibold tabular-nums text-app-text">
          {counting ? (
            <Loader2 className="size-3.5 animate-spin" />
          ) : (
            formatNumber(count)
          )}
        </span>
      )}
    </button>
    {checked && children && (
      <div className="border-t border-app-border! px-3 py-3">{children}</div>
    )}
  </div>
);

const segmentItems = (facets, categories) =>
  categories.map((s) => ({
    ...s,
    count: facets?.segments?.find((x) => x.segment === s.value)?.count || 0,
  })).filter((s) => s.count > 0);

// One fact about the campaign: the icon and label on top, the value under them, and an
// optional smaller line under the value (so long text doesn't squeeze the value).
const Summary = ({ icon: SumIcon, label, children, sub, tone = "" }) => (
  <div className="flex min-w-0 flex-col gap-1.5 rounded-xl bg-app-surface-secondary px-3.5 py-3">
    <p className="flex items-center gap-1.5 text-xs text-app-text-muted">
      <SumIcon className={`size-3.5 shrink-0 ${tone || "text-app-text-muted"}`} aria-hidden />
      <span className="truncate">{label}</span>
    </p>
    <p className={`text-lg font-semibold leading-tight tabular-nums ${tone.includes("red") ? tone : "text-app-text"}`}>
      {children}
    </p>
    {sub && <p className="text-xs leading-snug text-app-text-muted">{sub}</p>}
  </div>
);

// "about 3 days: 1,800 today, then 1,800 a day" → ["~3 days", "1,800 today, then 1,800 a day"]
const splitDuration = (text = "") => {
  const [head, ...rest] = text.replace(/^about /, "~").split(": ");
  return [head, rest.join(": ")];
};

/**
 * "New WhatsApp campaign": a name, who gets it (guests & leads by source, an imported file, trade
 * partners) and an approved template. Everything goes from the hotel's own WhatsApp number
 * (gian). Only contacts with a WhatsApp-able number are ever counted or sent to.
 */
const CreateCampaignDialog = ({
  open,
  onClose,
  importedContacts = [],
  presetGroupIds = [],
  campaignMode = "default",
  // after Undo: the settings it had, to open with
  restore = null,
  // (result of the create call) the page shows the toast with Undo
  onCreated,
}) => {
  const f = useCreateCampaign({
    open,
    onCreated: (result) => {
      onCreated?.(result);
      onClose();
    },
    importedContacts,
    presetGroupIds,
    campaignMode,
    restore,
  });
  const [testing, setTesting] = useState(false);
  const groupItems = f.groupList.map((g) => ({ value: g.id, label: g.name, icon: FolderOpen, count: g.count }));
  const sourceItems = f.sourceList.map((s) => ({
    value: s.source,
    label: sourceLabel(s.source),
    icon: SOURCE_ICON[s.source] || CircleDashed,
    count: s.count,
    campaigns: s.campaigns || [],
  }));
  const [makingTemplate, setMakingTemplate] = useState(false);
  const { categories } = useTradeCategories();
  const tradeItems = segmentItems(f.tradeFacets, categories);
  const names = (list, picked) => list.filter((item) => picked.includes(item.value)).map((item) => item.label).join(", ");
  const recap = [
    f.crm && {
      key: "crm",
      title: "Guests & leads",
      detail: leadPickText(sourceItems, { sources: f.sources, campaigns: f.campaigns }),
    },
    f.contacts && { key: "contacts", title: "Contacts", detail: `${formatNumber(f.contactsCount)} with a phone` },
    f.useGroups && {
      key: "groups",
      title: f.groupIds.length === 1 ? "WhatsApp group" : "WhatsApp groups",
      detail: f.groupIds.length ? names(groupItems, f.groupIds) : "none ticked yet",
    },
    f.hasImported && f.useImported && { key: "file", title: "Imported file", detail: `${formatNumber(f.importedCount)} numbers` },
    f.trade && {
      key: "trade",
      title: "Trade partners",
      detail: [
        { mine: "my contacts", directory: "Eazotel's directory", both: "my contacts + directory" }[f.tradePool],
        f.tradeSegments.length ? names(tradeItems, f.tradeSegments) : "all categories",
      ]
        .filter(Boolean)
        .join(" · "),
    },
  ].filter(Boolean);

  return (
    <Dialog
      open={open}
      onClose={onClose}
      size="lg"
      sheetOnPhone
      title="New WhatsApp campaign"
      icon={
        <span className="flex size-10 items-center justify-center rounded-full bg-emerald-500 text-white shadow-sm shadow-emerald-500/30">
          <WhatsAppMark className="size-5.5" />
        </span>
      }
      description={
        restore
          ? "Undone: nothing was sent. Everything is as you left it, change what you need and send again."
          : "Pick who gets it and an approved template. Only contacts with a WhatsApp number are counted."
      }
      footer={
        <>
          <p className="mr-auto min-w-0 self-center truncate text-xs text-app-text-muted">
            {f.missing ||
              `Ready to send to ${formatNumber(f.audience)} ${f.audience === 1 ? "contact" : "contacts"}`}
          </p>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button
            variant="secondary"
            icon={FlaskConical}
            onClick={() => setTesting(true)}
            disabled={Boolean(f.testBlocked)}
            title={f.testBlocked || "Send this message to your own WhatsApp first"}
          >
            Send test
          </Button>
          <Button
            onClick={f.submit}
            loading={f.creating}
            disabled={Boolean(f.missing)}
          >
            <WhatsAppMark className="size-4" />
            Send campaign
          </Button>
        </>
      }
    >
      <div className="space-y-6">
        {/* first thing seen: Meta's daily limit, and the numbers that can't get it (left out) */}
        {(f.limits || f.preview?.wrong > 0 || f.preview?.fixed > 0) && (
          <div className="space-y-2">
            <MetaDailyLimit limits={f.limits} />
            {f.preview && <WrongNumbers wrong={f.preview.wrong} list={f.preview.wrongNumbers} fixed={f.preview.fixed} />}
          </div>
        )}
        <Field label="Campaign name" hint="Only you see this.">
          <Input
            autoFocus
            value={f.name}
            onChange={(e) => f.setName(e.target.value)}
            placeholder="e.g. Diwali weekend offer"
            maxLength={80}
          />
        </Field>

        <Step
          number={1}
          title="Who gets it?"
          hint="Tick one or more. A number in two lists gets it once."
        >
          <AudienceCard
            checked={f.crm}
            onChange={f.setCrm}
            icon={Users}
            tint="bg-blue-500/10 text-blue-600 dark:text-blue-400"
            title="Guests & leads"
            sub="Your leads with a phone number: all, some sources, or single Google / Meta ad campaigns"
            count={f.crm ? f.crmCount : f.crmTotal}
            counting={f.crm && f.audienceLoading}
          >
            {f.sourcesLoading ? (
              <Skeleton className="h-8" />
            ) : sourceItems.length ? (
              <LeadSourcePicker
                items={sourceItems}
                value={{ sources: f.sources, campaigns: f.campaigns }}
                onChange={(next) => {
                  f.setSources(next.sources);
                  f.setCampaigns(next.campaigns);
                }}
                onNone={() => {
                  f.clearSources();
                  f.setCampaigns([]);
                  f.setCrm(false);
                }}
              />
            ) : (
              <p className="text-xs text-app-text-muted">
                No leads with a phone number yet.
              </p>
            )}
          </AudienceCard>

          <AudienceCard
            checked={f.contacts}
            onChange={f.setContacts}
            icon={ContactRound}
            tint="bg-sky-500/10 text-sky-600 dark:text-sky-400"
            title="Contacts"
            sub="Everyone in your Contacts list with a phone number"
            count={f.contactsLoading ? null : f.contactsCount}
          />

          <AudienceCard
            checked={f.useGroups}
            onChange={f.setUseGroups}
            icon={FolderOpen}
            tint="bg-amber-500/10 text-amber-600 dark:text-amber-400"
            title="WhatsApp groups"
            sub="Numbers you imported into groups on the Groups tab (not in Contacts)"
            count={f.useGroups ? f.groupCount : null}
          >
            {f.groupsLoading ? (
              <Skeleton className="h-8" />
            ) : groupItems.length ? (
              <AudienceCheckList
                allLabel="All groups"
                items={groupItems}
                selected={f.groupIds}
                onChange={f.setGroupIds}
              />
            ) : (
              <p className="text-xs text-app-text-muted">
                No groups yet. Make one on the Groups tab from an Excel or CSV file.
              </p>
            )}
          </AudienceCard>

          {f.hasImported && (
            <AudienceCard
              checked={f.useImported}
              onChange={f.setUseImported}
              icon={FileSpreadsheet}
              tint="bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"
              title="Imported file"
              sub="The numbers you just imported from Excel / CSV"
              count={f.importedCount}
            />
          )}

          <AudienceCard
            checked={f.trade}
            onChange={f.setTrade}
            disabled={!f.tradeAvailable}
            icon={BookUser}
            tint="bg-violet-500/10 text-violet-600 dark:text-violet-300"
            title="Trade partners"
            sub={
              f.approved
                ? "Travel agents, MICE, wedding planners… with a mobile: your contacts, Eazotel's directory, or both"
                : "Your own travel agents, MICE, wedding planners… with a mobile number"
            }
            count={f.trade ? f.tradeCount : null}
            counting={f.trade && f.audienceLoading}
          >
            {f.approved && (
              <Segmented
                label="Trade list"
                value={f.tradePool}
                onChange={f.setTradePool}
                className="mb-3"
                options={[
                  { value: "mine", label: "My contacts" },
                  { value: "directory", label: "Eazotel's directory" },
                  { value: "both", label: "Both" },
                ]}
              />
            )}
            {tradeItems.length ? (
              <AudienceCheckList
                allLabel="All categories"
                items={tradeItems}
                selected={f.tradeSegments}
                onChange={f.setTradeSegments}
                emptyMeansAll
                onNone={() => {
                  f.clearTradeSegments();
                  f.setTrade(false);
                }}
              />
            ) : (
              <p className="text-xs text-app-text-muted">
                {f.tradePool === "mine"
                  ? "No trade contacts yet. Add or import them on the Trade Directory page."
                  : "No partners in this list yet."}
              </p>
            )}
          </AudienceCard>

          <AudienceRecap lines={recap} />
        </Step>

        <Step
          number={2}
          title="Message"
          hint="Only templates WhatsApp has approved can start a conversation."
        >
          <>
            <div className="flex flex-wrap items-center gap-2">
              <Segmented
                label="Template type"
                options={TEMPLATE_CATEGORIES}
                value={f.category}
                onChange={f.changeCategory}
              />
              <Button variant="secondary" size="sm" icon={Plus} className="ml-auto" onClick={() => setMakingTemplate(true)}>
                Create template
              </Button>
            </div>
            {f.templatesLoading ? (
              <Skeleton className="h-40" />
            ) : (
              <TemplateChooser
                templates={f.templates}
                selected={f.template}
                values={f.values}
                onSelect={f.chooseTemplate}
                onValuesChange={f.setValues}
              />
            )}
            {f.template && (
              <div className="space-y-2 rounded-xl border border-app-border! px-3 py-2.5">
                <label className="flex cursor-pointer items-start gap-3">
                  <span className="mt-0.5">
                    <Switch checked={f.skipSent} onChange={f.setSkipSent} label="Skip numbers that already got this template" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-medium text-app-text">Skip numbers that already got this template</span>
                    <span className="block text-xs text-app-text-muted">
                      Nobody gets "{f.template.name}" twice from this property. Failed sends still get it.
                    </span>
                  </span>
                </label>
                {f.previewLoading && !f.preview ? (
                  <p className="flex items-center gap-1.5 text-xs text-app-text-muted">
                    <Loader2 className="size-3.5 animate-spin" aria-hidden /> Checking every number…
                  </p>
                ) : f.preview ? (
                  <p className="text-xs text-app-text-muted">
                    {formatNumber(f.preview.found)} different numbers
                    {f.preview.wrong > 0 && (
                      <>
                        {" · "}
                        <span className="font-medium text-amber-700 dark:text-amber-400">{formatNumber(f.preview.wrong)} wrong (left out)</span>
                      </>
                    )}
                    {f.preview.alreadySent > 0 && (
                      <>
                        {" · "}
                        <span className="font-medium text-amber-700 dark:text-amber-400">
                          {formatNumber(f.preview.alreadySent)} already got it{f.skipSent ? " (skipped)" : " (will get it again)"}
                        </span>
                      </>
                    )}
                    {" · "}
                    <span className="font-medium text-app-text">{formatNumber(f.preview.willSend)} will get it</span>
                    {" · "}
                    {formatMoney(f.preview.cost)}
                  </p>
                ) : null}
              </div>
            )}
            {f.trackedButton && (
              <Field
                label={`Page the "${f.trackedButton.text || "website"}" button opens`}
                hint="Each person gets their own link, so you can see who tapped it. They land on this page."
              >
                <div className="relative">
                  <Link2 className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-app-text-faint" aria-hidden />
                  <Input
                    type="url"
                    value={f.linkUrl}
                    onChange={(e) => f.setLinkUrl(e.target.value)}
                    placeholder="https://yourhotel.com/offers/diwali"
                    maxLength={2000}
                    className="pl-9"
                  />
                </div>
              </Field>
            )}
          </>
        </Step>

        <div className="grid grid-cols-2 gap-2 lg:grid-cols-4">
          <Summary icon={Users} label="Contacts reached" sub="Different WhatsApp numbers">
            {f.audienceLoading ? (
              <Loader2 className="size-4 animate-spin" />
            ) : (
              formatNumber(f.audience)
            )}
          </Summary>
          <Summary
            icon={IndianRupee}
            label="Cost"
            tone={f.walletShort ? "text-red-600 dark:text-red-400" : ""}
            sub={f.walletShort ? "More than the wallet has" : "From the WhatsApp wallet"}
          >
            {f.audienceLoading ? <Loader2 className="size-4 animate-spin" /> : formatRupees(f.cost)}
          </Summary>
          <Summary icon={Clock} label="Takes" sub={f.duration ? splitDuration(f.duration.text)[1] : null}>
            {f.duration ? splitDuration(f.duration.text)[0] : "—"}
          </Summary>
          <Summary icon={ShieldCheck} label="Sent from" tone="text-emerald-600" sub="Your own number, so replies come to you">
            Your WhatsApp
          </Summary>
        </div>
        {f.walletBalance != null && (
          <p
            className={`flex items-center gap-1.5 text-xs ${f.walletShort ? "text-red-600 dark:text-red-400" : "text-app-text-muted"}`}
          >
            <Coins className="size-3.5" aria-hidden />
            {formatMoney(f.perMessage, { digits: 4 })}{" "}
            a message, paid from your WhatsApp wallet (balance{" "}
            {formatRupees(f.walletBalance)}).
            {f.walletShort
              ? " Recharge it before sending."
              : " Messages that fail are not charged."}
          </p>
        )}
        {/* Eazotel staff switched into the client: top up the wallet here (hotels never see it) */}
        {f.walletShort && <StaffAddBalance onChanged={() => f.refetchLimits?.()} />}
        {f.limitsKnown && (
          <p className="text-xs text-app-text-muted">
            We send at a steady pace and stay
            under that limit, so nothing is blocked by Meta. A template, wallet
            or account problem stops the campaign straight away instead of
            failing everyone.
          </p>
        )}

        {f.quality === "RED" && (
          <p className="flex items-start gap-2 rounded-lg bg-red-500/10 px-3 py-2.5 text-xs text-red-700 dark:text-red-400">
            <AlertTriangle className="mt-px size-4 shrink-0" />
            Meta rates your number's quality red (many people blocked or reported it). Campaigns are paused until it
            is green or yellow again in WhatsApp Manager, so your normal WhatsApp chats keep working.
          </p>
        )}
        {f.quality === "YELLOW" && (
          <p className="flex items-start gap-2 rounded-lg bg-amber-500/10 px-3 py-2.5 text-xs text-amber-700 dark:text-amber-400">
            <AlertTriangle className="mt-px size-4 shrink-0" />
            Meta rates your number's quality yellow. Send only to people who expect your messages; if it turns red,
            campaigns pause.
          </p>
        )}

        {f.overLimit && (
          <p className="flex items-start gap-2 rounded-lg bg-amber-500/10 px-3 py-2.5 text-xs text-amber-700 dark:text-amber-400">
            <AlertTriangle className="mt-px size-4 shrink-0" />
            This is more than your number may message in one day, so it goes out
            over {f.duration?.days || "several"} days ({f.duration?.text}).
            Nothing extra to do: the next part starts by itself every 24 hours.
          </p>
        )}
        {f.undoSeconds > 0 && (
          <p className="flex items-start gap-2 rounded-lg border border-app-border! px-3 py-2.5 text-xs text-app-text-muted">
            <Undo2 className="mt-px size-3.5 shrink-0" aria-hidden />
            <span>
              After you press Send, the campaign waits{" "}
              <b className="font-medium text-app-text">
                {f.undoSeconds >= 60 ? `${Math.round(f.undoSeconds / 60)} minute${f.undoSeconds >= 120 ? "s" : ""}` : `${f.undoSeconds} seconds`}
              </b>{" "}
              before the first message, so you can still Undo it. Not sure how it looks? Use{" "}
              <button
                type="button"
                onClick={() => setTesting(true)}
                disabled={Boolean(f.testBlocked)}
                className="font-medium text-blue-600 hover:underline disabled:cursor-not-allowed disabled:text-app-text-muted disabled:no-underline dark:text-blue-400"
              >
                Send test
              </button>{" "}
              first.
            </span>
          </p>
        )}
        {[f.crm, f.useImported, f.trade, f.useGroups].filter(Boolean).length > 1 && (
          <p className="text-xs text-app-text-muted">
            The total is an estimate: a number that is in more than one list is
            sent to once.
          </p>
        )}
      </div>
      <TestSendDialog open={testing && open} onClose={() => setTesting(false)} f={f} />
      <Dialog
        open={makingTemplate}
        onClose={() => setMakingTemplate(false)}
        size="xl"
        title="Create a WhatsApp template"
        description="Meta reviews new templates, usually within minutes. Once approved it shows up in this list."
      >
        <CreateTemplate
          onClose={() => setMakingTemplate(false)}
          onSaved={() => setMakingTemplate(false)}
        />
      </Dialog>
    </Dialog>
  );
};

export default CreateCampaignDialog;
