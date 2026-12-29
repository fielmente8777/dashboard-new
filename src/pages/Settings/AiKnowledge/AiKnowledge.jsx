import {
  BookOpen,
  Building2,
  ExternalLink,
  Instagram,
  Link2,
  MessageCircle,
  MessagesSquare,
  RotateCcw,
  Save,
  Tag,
} from "lucide-react";
import { useEffect, useState } from "react";
import { FaWhatsapp } from "react-icons/fa";
import { useNavigate } from "react-router-dom";
import Badge from "../../../components/ui/Badge";
import Button from "../../../components/ui/Button";
import { Field, Input } from "../../../components/ui/Field";
import Icon from "../../../components/ui/Icon";
import Notice from "../../../components/ui/Notice";
import SettingsCard from "../../../components/ui/SettingsCard";
import { ErrorState, Skeleton } from "../../../components/ui/States";
import { useConfirm } from "../../../context/ConfirmContext";
import { useApiAction } from "../../../hooks/useApiAction";
import { useTenant } from "../../../hooks/useTenant";
import {
  useClaimSharedKnowledgeBaseMutation,
  useGetAiKnowledgeSettingsQuery,
  useSaveAiKnowledgeSettingsMutation,
} from "../../../redux/api/aiKnowledgeApi";
import { getApiErrorMessage } from "../../../redux/api/baseApi";
import { PAGES, dashboardPath, integrationPath } from "../../../routes/paths";
import { isViewerSession } from "../../../utils/session";

const MAX_NAME = 80;

const NAME_SOURCE = {
  setting: "Set on this page",
  knowledge_base: "From the knowledge base",
  property: "This property's name",
  account: "Account name",
  default: "No name found",
};

const KB_STATE = {
  property: { tone: "green", label: "This property's own", dot: "bg-emerald-500" },
  account: { tone: "amber", label: "Shared by the whole account", dot: "bg-amber-500" },
  none: { tone: "red", label: "Not set up", dot: "bg-red-500" },
};

const CHANNELS = [
  { id: "instagram", label: "Instagram", icon: Instagram },
  { id: "messenger", label: "Messenger", icon: MessageCircle },
  { id: "whatsapp", label: "WhatsApp", icon: FaWhatsapp },
];

const dateFormat = new Intl.DateTimeFormat(undefined, { dateStyle: "medium" });

const Tile = ({ label, icon, dot, value, hint }) => (
  <div className="rounded-xl border border-app-border! bg-app-surface p-4">
    <p className="flex items-center justify-between gap-2 text-xs font-medium uppercase tracking-wide text-app-text-muted">
      {label}
      <Icon icon={icon} tone="faint" />
    </p>
    <p className="mt-2 flex min-w-0 items-center gap-2 text-base font-semibold text-app-text">
      <span className={`size-2 shrink-0 rounded-full ${dot}`} aria-hidden />
      <span className="truncate">{value}</span>
    </p>
    {hint && <p className="mt-1 text-xs leading-5 text-app-text-muted">{hint}</p>}
  </div>
);

const ReplyNameCard = ({ data, hid, viewOnly }) => {
  const run = useApiAction();
  const [save, { isLoading: saving }] = useSaveAiKnowledgeSettingsMutation();
  const [draft, setDraft] = useState(data.replyName || "");

  useEffect(() => setDraft(data.replyName || ""), [data.replyName]);

  const value = draft.replace(/\s+/g, " ").trim();
  const isLink = /https?:\/\/|www\./i.test(value);
  const error = value.length > MAX_NAME ? `Keep it under ${MAX_NAME} characters.` : isLink ? "Use a name, not a link." : "";
  const changed = value !== (data.replyName || "");

  const submit = (replyName) =>
    run(save({ hid, replyName }), {
      success: replyName ? "Name saved. The AI uses it from the next message." : "Name cleared",
      error: "Could not save the name.",
    });

  return (
    <SettingsCard
      icon={Tag}
      title="Hotel name in AI replies"
      description="The name the AI uses when it talks to guests on Instagram, Messenger, WhatsApp and the website chat."
      footer={
        <>
          <span>Leave it empty to use the name from your knowledge base.</span>
          {data.replyName && (
            <Button variant="ghost" size="sm" icon={RotateCcw} disabled={saving || viewOnly} onClick={() => submit("")}>
              Clear
            </Button>
          )}
          <Button
            size="sm"
            icon={Save}
            loading={saving}
            disabled={!changed || Boolean(error) || viewOnly}
            onClick={() => submit(value)}
          >
            Save
          </Button>
        </>
      }
    >
      <Field label="Name" error={error} hint={`Now the AI says: “${data.nameUsed}” (${NAME_SOURCE[data.nameSource] || ""}).`}>
        <Input
          value={draft}
          maxLength={MAX_NAME + 20}
          placeholder={data.property.name || data.nameUsed}
          disabled={viewOnly}
          onChange={(event) => setDraft(event.target.value)}
        />
      </Field>
    </SettingsCard>
  );
};

const KnowledgeBaseCard = ({ data, hid, viewOnly }) => {
  const navigate = useNavigate();
  const run = useApiAction();
  const { confirm } = useConfirm();
  const [claim, { isLoading: claiming }] = useClaimSharedKnowledgeBaseMutation();
  const kb = data.knowledgeBase;
  const state = KB_STATE[kb?.source || "none"];

  const claimIt = async () => {
    const ok = await confirm(
      `The other properties in this account will stop using it, and their AI will answer without a knowledge base until they have their own.`,
      { title: `Use this knowledge base only for ${data.property.name || "this property"}?`, confirmText: "Use only here", variant: "primary" },
    );
    if (!ok) return;
    await run(claim(hid), { success: "The knowledge base now belongs to this property", error: "Could not change it." });
  };

  return (
    <SettingsCard
      icon={BookOpen}
      title="Knowledge base"
      description="What the AI answers from for this property."
      actions={<Badge tone={state.tone}>{state.label}</Badge>}
      footer={
        <>
          <span>{kb?.updatedAt ? `Last changed ${dateFormat.format(new Date(kb.updatedAt))}` : "Each property keeps its own knowledge base."}</span>
          <Button variant="secondary" size="sm" icon={ExternalLink} onClick={() => navigate(dashboardPath(PAGES.KNOWLEDGE_BASE))}>
            {kb ? "Open knowledge base" : "Create knowledge base"}
          </Button>
        </>
      }
    >
      {kb ? (
        <dl className="divide-y divide-app-border!">
          <div className="flex flex-col gap-0.5 py-2 sm:flex-row sm:items-center sm:gap-4">
            <dt className="w-44 shrink-0 text-sm text-app-text-muted">Business name in it</dt>
            <dd className="text-sm font-medium text-app-text">{kb.brand || "—"}</dd>
          </div>
          {kb.sourceUrl && (
            <div className="flex flex-col gap-0.5 py-2 sm:flex-row sm:items-center sm:gap-4">
              <dt className="w-44 shrink-0 text-sm text-app-text-muted">Made from</dt>
              <dd className="break-all text-sm font-medium text-app-text">{kb.sourceUrl}</dd>
            </div>
          )}
        </dl>
      ) : (
        <p className="text-sm text-app-text-muted">
          This property has no knowledge base yet, so the AI can only use your website facts and quick replies.
          It never uses another property's knowledge base.
        </p>
      )}

      {kb?.shared && (
        <Notice
          tone="warning"
          className="mt-4"
          title="Every property in this account uses this knowledge base"
          actions={
            !viewOnly && (
              <Button size="sm" variant="secondary" loading={claiming} onClick={claimIt}>
                Use only for this property
              </Button>
            )
          }
        >
          If your properties are different hotels, give each one its own knowledge base so guests never see the
          wrong hotel's details.
        </Notice>
      )}
    </SettingsCard>
  );
};

const PagesCard = ({ data }) => {
  const navigate = useNavigate();
  const pages = data.pages || [];

  return (
    <SettingsCard
      icon={Link2}
      title="Pages linked to this property"
      description="The AI only replies to messages that come through these pages."
      footer={
        <>
          <span>A page linked to another property is never answered here.</span>
          <Button variant="secondary" size="sm" icon={ExternalLink} onClick={() => navigate(integrationPath("meta-lead-ads"))}>
            Manage pages
          </Button>
        </>
      }
    >
      {pages.length ? (
        <ul className="divide-y divide-app-border!">
          {pages.map((page) => (
            <li key={`${page.platform}:${page.id}`} className="flex items-center gap-3 py-2.5">
              <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-app-surface-secondary text-app-text-muted">
                <Icon icon={page.platform === "instagram" ? Instagram : MessageCircle} size="sm" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-medium text-app-text">{page.name || page.id}</span>
                <span className="block truncate text-xs text-app-text-muted">
                  {page.platform === "instagram" ? `Instagram${page.username ? ` · @${page.username}` : ""}` : "Facebook Messenger"}
                </span>
              </span>
              <Badge tone={page.linked ? "green" : "amber"}>{page.linked ? "Linked" : "Not linked"}</Badge>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-sm text-app-text-muted">No Instagram or Facebook page is linked to this property yet.</p>
      )}
    </SettingsCard>
  );
};

const AgentsCard = ({ data }) => {
  const navigate = useNavigate();
  return (
    <SettingsCard icon={MessagesSquare} title="AI replies" description="Where the AI answers guests for this property.">
      <ul className="flex flex-col gap-2">
        {CHANNELS.map((channel) => {
          const on = Boolean(data.agents?.[channel.id]?.enabled);
          return (
            <li key={channel.id} className="flex items-center gap-3">
              <Icon icon={channel.icon} size="sm" tone="muted" />
              <span className="flex-1 text-sm text-app-text">{channel.label}</span>
              <Badge tone={on ? "green" : "gray"}>{on ? "On" : "Off"}</Badge>
            </li>
          );
        })}
      </ul>
      <Button
        variant="ghost"
        size="sm"
        icon={ExternalLink}
        className="mt-3 -ml-2"
        onClick={() => navigate(dashboardPath(PAGES.AI_AGENTS))}
      >
        AI agent settings
      </Button>
    </SettingsCard>
  );
};

const OtherPropertiesCard = ({ data }) => {
  if (!data.otherProperties?.length) return null;
  return (
    <SettingsCard icon={Building2} title="Other properties in this account" description="Each one has its own knowledge base and name.">
      <ul className="divide-y divide-app-border!">
        {data.otherProperties.map((property) => (
          <li key={property.hid} className="flex items-center gap-3 py-2">
            <span className="min-w-0 flex-1 truncate text-sm text-app-text">{property.name || property.hid}</span>
            <Badge tone={property.hasOwnKnowledgeBase ? "green" : "gray"}>
              {property.hasOwnKnowledgeBase ? "Own knowledge base" : "None yet"}
            </Badge>
          </li>
        ))}
      </ul>
    </SettingsCard>
  );
};

const AiKnowledge = () => {
  const { hid } = useTenant();
  const viewOnly = isViewerSession();
  const query = useGetAiKnowledgeSettingsQuery(hid, { skip: !hid, refetchOnMountOrArgChange: true });
  const data = query.data;

  if (query.isLoading || query.isUninitialized) {
    return (
      <div className="flex w-full max-w-6xl flex-col gap-4">
        <Skeleton className="h-20 rounded-xl" />
        <div className="grid gap-3 sm:grid-cols-3">
          <Skeleton className="h-28 rounded-xl" />
          <Skeleton className="h-28 rounded-xl" />
          <Skeleton className="h-28 rounded-xl" />
        </div>
        <Skeleton className="h-64 rounded-xl" />
      </div>
    );
  }

  if (query.isError || !data) {
    return <ErrorState message={getApiErrorMessage(query.error, "Could not load the AI settings.")} onRetry={query.refetch} />;
  }

  const kbState = KB_STATE[data.knowledgeBase?.source || "none"];
  const linkedPages = (data.pages || []).filter((page) => page.linked).length;

  return (
    <div className="flex w-full max-w-6xl flex-col gap-4">
      <section className="flex flex-wrap items-center gap-4 rounded-xl border border-app-border! bg-app-surface p-4 sm:p-5">
        <span className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-app-accent-soft text-app-accent-text">
          <Icon icon={BookOpen} size="lg" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-xl font-semibold text-app-text">{data.property.name || data.nameUsed}</p>
          <p className="mt-0.5 text-sm text-app-text-muted">
            What the AI knows and calls itself for this property
            {data.property.count > 1 ? ` · ${data.property.count} properties in this account` : ""}
          </p>
        </div>
      </section>

      <div className="grid gap-3 sm:grid-cols-3">
        <Tile label="Name in replies" icon={Tag} dot="bg-emerald-500" value={data.nameUsed} hint={NAME_SOURCE[data.nameSource]} />
        <Tile
          label="Knowledge base"
          icon={BookOpen}
          dot={kbState.dot}
          value={kbState.label}
          hint={data.knowledgeBase?.brand ? `Says “${data.knowledgeBase.brand}”` : "Nothing to answer from yet"}
        />
        <Tile
          label="Linked pages"
          icon={Link2}
          dot={linkedPages ? "bg-emerald-500" : "bg-gray-400"}
          value={linkedPages ? `${linkedPages} page${linkedPages === 1 ? "" : "s"}` : "None"}
          hint="Instagram and Messenger"
        />
      </div>

      <div className="grid items-start gap-4 lg:grid-cols-3">
        <div className="flex min-w-0 flex-col gap-4 lg:col-span-2">
          <ReplyNameCard data={data} hid={hid} viewOnly={viewOnly} />
          <KnowledgeBaseCard data={data} hid={hid} viewOnly={viewOnly} />
          <PagesCard data={data} />
        </div>
        <div className="flex min-w-0 flex-col gap-4">
          <AgentsCard data={data} />
          <OtherPropertiesCard data={data} />
        </div>
      </div>
    </div>
  );
};

export default AiKnowledge;
