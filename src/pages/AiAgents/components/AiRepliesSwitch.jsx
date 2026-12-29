import { useConfirm } from "../../../context/ConfirmContext";
import Switch from "../../../components/ui/Switch";
import { channelMeta } from "../channelMeta";
import { aiRepliesSwitch } from "../aiRepliesSwitch";
import { useHasKnowledge } from "../useHasKnowledge";

// The on / off button for a channel's AI replies, for this location only. Off is always one click;
// on asks first, because real guests get the replies from then on.
const AiRepliesSwitch = ({ channel, hid, snapshot, busy, onWrite }) => {
  const { confirm } = useConfirm();
  const meta = channelMeta(channel);
  const { on, locked, hint } = aiRepliesSwitch(snapshot, meta, useHasKnowledge(hid));

  const change = async (next) => {
    if (!next) return onWrite("pause");
    const ok = await confirm(`The AI will reply to guests in ${meta.surface} for this location, using this hotel's own knowledge base. You can turn it off any time.`, {
      title: `Turn on AI replies for ${meta.name}?`,
      confirmText: "Turn on",
      variant: "primary",
    });
    if (ok) onWrite("resume");
  };

  return (
    <div className="flex items-center justify-between gap-3 rounded-lg border border-app-border! p-2.5">
      <div className="min-w-0">
        <p className="text-sm font-medium text-app-text">AI replies: {on ? "On" : "Off"}</p>
        <p className="text-xs text-app-text-muted">{hint}</p>
      </div>
      <Switch checked={on} disabled={locked || busy} onChange={change} label={`AI replies on ${meta.name}`} />
    </div>
  );
};

export default AiRepliesSwitch;
