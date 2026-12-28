import { BookOpen, Clock3, ListOrdered, MousePointerClick, Route, ShieldCheck, Smartphone, Target, UserRound, Zap } from "lucide-react";
import { useEffect, useRef } from "react";
import { useSearchParams } from "react-router-dom";
import ActionsHome from "../actions/ActionsHome";
import IntentsTab from "../intents/IntentsTab";
import WorkingHoursTab from "../actions/WorkingHoursTab";
import PromptRulesTab from "../prompt/PromptRulesTab";
import SkillsTab from "../skills/SkillsTab";
import DmSection from "./sections/DmSection";
import HandoffSection from "./sections/HandoffSection";
import KnowledgeSection from "./sections/KnowledgeSection";
import PersonaSection from "./sections/PersonaSection";
import WhatsAppSection from "./sections/WhatsAppSection";

// The builder's tabs, kept in the URL (?tab=skills) so a link opens the
// right one. "Skills" replaced "Goals & instructions"; its channel
// instructions moved to "Prompt & Rules", the welcome message to Personality
// and the fallback reply to Handover & Safety.
// WhatsApp agents get one more tab (test numbers, reply buttons), Instagram and
// Messenger agents another one (tap buttons).
const BASE_TABS = [
  { value: "personality", label: "Personality", icon: UserRound },
  { value: "skills", label: "Skills", icon: Target },
  { value: "intents", label: "Intents", icon: Route },
  { value: "prompt-rules", label: "Prompt & Rules", icon: ListOrdered },
  { value: "knowledge", label: "Knowledge", icon: BookOpen },
  { value: "actions", label: "Actions", icon: Zap },
  { value: "working-hours", label: "Working Hours", icon: Clock3 },
  { value: "handover-safety", label: "Handover & Safety", icon: ShieldCheck },
];
const WHATSAPP_TAB = { value: "whatsapp", label: "WhatsApp", icon: Smartphone };
const DM_TAB = { value: "tap-buttons", label: "Tap buttons", icon: MousePointerClick };
const CHANNEL_TAB = { whatsapp: WHATSAPP_TAB, instagram: DM_TAB, messenger: DM_TAB };
const tabsFor = (channel) => (CHANNEL_TAB[channel] ? [...BASE_TABS, CHANNEL_TAB[channel]] : BASE_TABS);

// old links -> new tabs
const REDIRECTS = {
  "goals-instructions": "skills",
  goals: "skills",
  overview: "personality",
  "memory-context": "knowledge",
  schedule: "working-hours",
  handoff: "handover-safety",
  prompt: "prompt-rules",
  rules: "prompt-rules",
};

const savedTimeFormat = new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" });

const AgentSetup = ({ agent, hid, channel }) => {
  const [params, setParams] = useSearchParams();
  const AGENT_TABS = tabsFor(channel);
  const requested = params.get("tab") || "personality";
  const tab = AGENT_TABS.some((t) => t.value === requested) ? requested : REDIRECTS[requested] || "personality";
  const tabList = useRef(null);
  const { draftSavedAt, revision } = agent.snapshot;

  useEffect(() => {
    if (requested !== tab) setParams((p) => { p.set("tab", tab); return p; }, { replace: true });
  }, [requested, tab, setParams]);

  const open = (value) => setParams((p) => {
    p.set("tab", value);
    if (value !== "actions") p.delete("action");
    if (value !== "skills") p.delete("skill");
    return p;
  });

  // arrow keys, Home and End move between tabs
  const onKeyDown = (e) => {
    const index = AGENT_TABS.findIndex((t) => t.value === tab);
    const next = { ArrowRight: index + 1, ArrowLeft: index - 1, Home: 0, End: AGENT_TABS.length - 1 }[e.key];
    if (next === undefined) return;
    e.preventDefault();
    const target = AGENT_TABS[(next + AGENT_TABS.length) % AGENT_TABS.length];
    open(target.value);
    tabList.current?.querySelector(`[data-tab="${target.value}"]`)?.focus();
  };

  const panel = (() => {
    const props = { draft: agent.draft, set: agent.set };
    switch (tab) {
      case "skills": return <SkillsTab agent={agent} channel={channel} hid={hid} />;
      case "intents": return <IntentsTab agent={agent} channel={channel} hid={hid} />;
      case "prompt-rules": return <PromptRulesTab agent={agent} channel={channel} hid={hid} />;
      case "knowledge": return <KnowledgeSection {...props} channel={channel} hid={hid} />;
      case "whatsapp": return <WhatsAppSection {...props} />;
      case "tap-buttons": return <DmSection {...props} channel={channel} />;
      case "actions": return <ActionsHome channel={channel} hid={hid} agentHours={agent.draft.workingHours} />;
      case "working-hours": return <WorkingHoursTab agent={agent} channel={channel} hid={hid} />;
      case "handover-safety": return <HandoffSection {...props} />;
      default: return <PersonaSection {...props} />;
    }
  })();
  // actions save themselves; the other tabs edit the agent draft (skills save
  // themselves too, but the main goal next to them is part of the draft)
  const editsAgentDraft = tab !== "actions";

  return (
    <div className="min-w-0 space-y-4">
      <div ref={tabList} role="tablist" aria-label="Agent builder" onKeyDown={onKeyDown} className="flex items-center gap-1 overflow-x-auto overscroll-x-contain rounded-xl border border-app-border! bg-app-surface p-2">
        {AGENT_TABS.map(({ value, label, icon: TabIcon }) => {
          const active = value === tab;
          return (
            <button
              key={value}
              type="button"
              role="tab"
              id={`agent-tab-${value}`}
              data-tab={value}
              aria-selected={active}
              aria-controls="agent-tab-panel"
              tabIndex={active ? 0 : -1}
              onClick={() => open(value)}
              className={`flex shrink-0 items-center gap-2 whitespace-nowrap rounded-lg px-3 py-2.5 text-sm outline-none transition focus-visible:ring-2 focus-visible:ring-app-focus ${active ? "bg-app-accent-soft font-semibold text-app-accent-text" : "text-app-text-muted hover:bg-app-surface-secondary hover:text-app-text"}`}
            >
              <TabIcon className="size-4 shrink-0" aria-hidden="true" />
              {label}
            </button>
          );
        })}
      </div>
      <div id="agent-tab-panel" role="tabpanel" aria-labelledby={`agent-tab-${tab}`} className="min-w-0 space-y-2">
        {editsAgentDraft ? <fieldset disabled={agent.saving} className="min-w-0">{panel}</fieldset> : panel}
        {editsAgentDraft && (
          <p className="px-1 text-xs text-app-text-muted">
            Revision {revision}{draftSavedAt && <> · Draft saved <time dateTime={draftSavedAt}>{savedTimeFormat.format(new Date(draftSavedAt))}</time></>}
          </p>
        )}
      </div>
    </div>
  );
};

export default AgentSetup;
