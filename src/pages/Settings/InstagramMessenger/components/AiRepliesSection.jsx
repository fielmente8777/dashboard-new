import { ArrowUpRight, Bot } from "lucide-react";
import Badge from "../../../../components/ui/Badge";
import Notice from "../../../../components/ui/Notice";
import SettingsCard from "../../../../components/ui/SettingsCard";
import { ErrorState, Skeleton } from "../../../../components/ui/States";
import { PAGES, dashboardPath, settingsPath } from "../../../../routes/paths";
import AiRepliesSwitch from "../../../AiAgents/components/AiRepliesSwitch";
import { useAgentDraft } from "../../../AiAgents/hooks/useAgentDraft";
import LinkButton from "./LinkButton";

const STATE_TEXT = {
  live: { tone: "green", text: "Live" },
  paused: { tone: "gray", text: "Off" },
  draft: { tone: "amber", text: "Draft" },
  uncreated: { tone: "gray", text: "Not set up" },
};

// Settings › Instagram & Messenger › <channel> › AI replies: the same switch as the AI Agents page,
// for this location only. Everything else about the agent (tone, skills, tests) stays there.
const AiRepliesSection = ({ channel, hid, viewOnly }) => {
  const agent = useAgentDraft({ channel: channel.id, hid });
  const snapshot = agent.snapshot;
  const state = snapshot?.status?.state;
  const agentLink = dashboardPath(PAGES.AI_AGENTS, { query: { channel: channel.id } });

  return (
    <div className="flex w-full max-w-4xl flex-col gap-4">
      <SettingsCard
        icon={Bot}
        title={`AI replies on ${channel.name}`}
        description={`When it is on, the AI agent answers guests' ${channel.name} messages on its own, from this hotel's knowledge base.`}
        actions={state && STATE_TEXT[state] && <Badge tone={STATE_TEXT[state].tone}>{STATE_TEXT[state].text}</Badge>}
        footer={
          <>
            <span>Tone, skills and test chats are in the AI agent builder.</span>
            <LinkButton to={agentLink} icon={ArrowUpRight}>
              {state === "uncreated" ? "Set up the AI agent" : "Open AI agent builder"}
            </LinkButton>
          </>
        }
      >
        {agent.query.isError && !snapshot ? (
          <ErrorState message={`Could not load the ${channel.name} AI agent.`} onRetry={agent.query.refetch} />
        ) : !snapshot ? (
          <Skeleton className="h-14" />
        ) : (
          <AiRepliesSwitch
            channel={channel.id}
            hid={hid}
            snapshot={snapshot}
            busy={agent.saving || viewOnly}
            onWrite={(action) => agent.write(action)}
          />
        )}
      </SettingsCard>

      <Notice
        actions={
          <LinkButton to={settingsPath("ai-knowledge")} icon={ArrowUpRight}>
            AI knowledge
          </LinkButton>
        }
      >
        The AI only answers from what is in this property&apos;s knowledge base. Keep rooms, prices and
        policies there up to date.
      </Notice>
    </div>
  );
};

export default AiRepliesSection;
