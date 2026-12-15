import { ShieldCheck } from "lucide-react";
import Card from "../../../../components/ui/Card";
import { Field, Input, Textarea } from "../../../../components/ui/Field";
import Switch from "../../../../components/ui/Switch";
import TagInput from "../../../../components/ui/TagInput";
import { SectionTitle } from "./PersonaSection";

const number = (value, fallback) => {
  const n = Number(value);
  return Number.isFinite(n) ? n : fallback;
};

// When the AI steps back for your team, and topics it must not handle.
const HandoffSection = ({ draft, set }) => {
  const { handoff, guardrails } = draft;
  return (
    <Card
      title={<SectionTitle icon={ShieldCheck}>Handover & safety</SectionTitle>}
      description="When the AI stops and lets your team take over, and what it must never discuss."
    >
      <Field
        label="Hand over when the guest says"
        as="div"
        hint="Any of these words hands the chat to your team straight away."
      >
        <TagInput
          value={handoff.keywords}
          onChange={(value) => set("handoff.keywords", value)}
          placeholder="Add a word, e.g. manager"
        />
      </Field>

      <Field
        label="When it doesn't know"
        className="mt-4"
        hint="What it says instead of guessing. It adapts this to the guest's language."
      >
        <Textarea
          rows={2}
          maxLength={1000}
          value={draft.behaviour.fallbackMessage}
          onChange={(e) => set("behaviour.fallbackMessage", e.target.value)}
        />
      </Field>

      <Field label="Message on handover" className="mt-4">
        <Textarea
          rows={2}
          maxLength={1000}
          value={handoff.message}
          onChange={(e) => set("handoff.message", e.target.value)}
        />
      </Field>

      <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Field
          label="Hand back to the AI after (hours)"
          hint="0 = the AI takes the chat back on the guest's next message. Otherwise it waits this many hours after a handover or a reply from your team, then handles intents normally again."
        >
          <Input
            type="number"
            min={0}
            max={168}
            value={handoff.pauseHours}
            onChange={(e) => set("handoff.pauseHours", number(e.target.value, 0))}
          />
        </Field>
        <Field label="Max AI replies per chat" hint="0 = no limit. Stops endless loops.">
          <Input
            type="number"
            min={0}
            max={200}
            value={handoff.maxRepliesPerConversation}
            onChange={(e) => set("handoff.maxRepliesPerConversation", number(e.target.value, 25))}
          />
        </Field>
        <Field label="Reply after (seconds)" hint="Waits, so several quick messages get one answer.">
          <Input
            type="number"
            min={0}
            max={30}
            value={draft.replyDelaySeconds}
            onChange={(e) => set("replyDelaySeconds", number(e.target.value, 4))}
          />
        </Field>
        <Field
          label="Max AI thinking time (seconds)"
          hint="If the AI hasn't answered by then, the guest gets your handover message and the chat goes to your team. 0 = no limit; otherwise 10-120."
        >
          <Input
            type="number"
            min={0}
            max={120}
            value={handoff.maxReplySeconds ?? 30}
            onChange={(e) => set("handoff.maxReplySeconds", number(e.target.value, 30))}
          />
        </Field>
      </div>

      <div className="mt-4">
        <Switch
          label="Notify my team on handover"
          checked={handoff.notifyTeam}
          onChange={(value) => set("handoff.notifyTeam", value)}
        />
        <span className="ml-2 text-sm text-app-text">Notify my team on handover</span>
      </div>

      <Field
        label="Topics the AI must not handle"
        as="div"
        className="mt-4"
        hint="It politely declines and offers your team instead, e.g. discounts, refunds, legal matters."
      >
        <TagInput
          value={guardrails.restrictedTopics}
          onChange={(value) => set("guardrails.restrictedTopics", value)}
          placeholder="Add a topic"
        />
      </Field>
    </Card>
  );
};

export default HandoffSection;
