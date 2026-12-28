import { MousePointerClick } from "lucide-react";
import Card from "../../../../components/ui/Card";
import Switch from "../../../../components/ui/Switch";
import { SectionTitle } from "./PersonaSection";

const NAMES = { instagram: "Instagram", messenger: "Messenger" };
const EXAMPLES = ["Check availability", "See room types", "Talk to the team"];

// Instagram / Messenger only: tap buttons under the agent's messages. On unless switched off
// (agents saved before the setting existed have no value).
const DmSection = ({ draft, set, channel }) => {
  const tapButtons = draft.channelOptions?.tapButtons ?? true;

  return (
    <Card
      title={<SectionTitle icon={MousePointerClick}>Tap buttons</SectionTitle>}
      description={`Let the agent add up to 5 buttons under a message on ${NAMES[channel]}. Guests tap one instead of typing. The buttons go away once the guest answers.`}
      actions={
        <Switch
          label="Use tap buttons"
          checked={tapButtons}
          onChange={(value) => set("channelOptions.tapButtons", value)}
        />
      }
    >
      <div className="max-w-sm" aria-hidden="true">
        <p className="rounded-2xl rounded-bl-md border border-app-border! bg-app-surface-secondary p-3 text-sm text-app-text">
          Hello! I can help you plan your stay. What would you like to do?
        </p>
        {tapButtons && (
          <div className="mt-2 flex flex-wrap gap-1.5">
            {EXAMPLES.map((title) => (
              <span
                key={title}
                className="rounded-full border border-app-border! bg-app-surface px-3 py-1.5 text-xs font-medium text-sky-600 dark:text-sky-400"
              >
                {title}
              </span>
            ))}
          </div>
        )}
      </div>
      <p className="mt-3 text-xs text-app-text-muted">
        If {NAMES[channel]} can't show the buttons, the guest gets the message without them.
      </p>
    </Card>
  );
};

export default DmSection;
