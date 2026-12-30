import { Bot, LayoutDashboard, Link2, MapPin, MessageCircleQuestion, Users } from "lucide-react";
import { useCallback, useState } from "react";
import { EmptyState } from "../../../components/ui/States";
import { useMessengerEnabled } from "../../../hooks/useMessengerEnabled";
import { useTenant } from "../../../hooks/useTenant";
import { isViewerSession } from "../../../utils/session";
import WhatsAppMenu from "../../Channels/Whatsapp/components/WhatsAppMenu";
import { INSTAGRAM, MESSENGER } from "../../ConversationalTool/InstagramDM/dmChannels";
import { buildMenu, readSection } from "./channelSettings";
import AiRepliesSection from "./components/AiRepliesSection";
import ChannelOverviewCard from "./components/ChannelOverviewCard";
import ConnectionSection from "./components/ConnectionSection";
import LeadsSection from "./components/LeadsSection";
import StarterQuestionsSection from "./components/StarterQuestionsSection";
import { useChannelStatus, useConnectFacebook } from "./useChannelSettings";

const ICONS = { overview: LayoutDashboard, connection: Link2, starters: MessageCircleQuestion, ai: Bot, leads: Users };
const CHANNELS = { instagram: INSTAGRAM, messenger: MESSENGER };

// Settings › Instagram & Messenger, laid out like the WhatsApp settings: a side menu, one section at a
// time. `section` comes from the address (settings/instagram-messenger/<section>), `onSectionChange`
// puts the chosen one there, so a refresh opens the same section.
const InstagramMessenger = ({ section = null, onSectionChange }) => {
  const { hid } = useTenant();
  const messengerOn = useMessengerEnabled();
  const viewOnly = isViewerSession();
  const connect = useConnectFacebook();
  const statuses = {
    instagram: useChannelStatus(INSTAGRAM, hid),
    messenger: useChannelStatus(MESSENGER, hid),
  };

  const menu = buildMenu({ messengerOn }).map((group) => ({
    ...group,
    items: group.items.map((item) => ({ ...item, icon: ICONS[item.icon] })),
  }));
  const [shown, setShown] = useState(section);
  // inside Settings the address decides (so Back works); on its own, the last choice
  const active = readSection(onSectionChange ? section : shown, menu);
  const open = useCallback(
    (id) => {
      setShown(id);
      onSectionChange?.(id);
    },
    [onSectionChange],
  );

  if (!hid) {
    return (
      <div className="px-3 py-4 sm:px-5 sm:py-5">
        <EmptyState icon={MapPin} title="Select a location" description="Choose a hotel location to manage its Instagram and Messenger." />
      </div>
    );
  }

  const channel = CHANNELS[active.channel];
  const shared = channel && { channel, hid, status: statuses[active.channel], connect, viewOnly, onOpen: open };

  return (
    <div className="flex h-full min-h-0 flex-col md:flex-row">
      <WhatsAppMenu
        groups={menu}
        active={active.id}
        onSelect={open}
        label="Instagram and Messenger settings"
        storageKey="dmSettingsMenuCollapsed"
      />

      <div className="min-w-0 flex-1 overflow-y-auto px-3 py-4 scrollbar-hidden sm:px-5 sm:py-5">
        {active.id === "overview" && (
          <div className="grid w-full max-w-5xl gap-4 lg:grid-cols-2">
            <ChannelOverviewCard channel={INSTAGRAM} status={statuses.instagram} onOpen={open} connect={connect} viewOnly={viewOnly} />
            {messengerOn && (
              <ChannelOverviewCard channel={MESSENGER} status={statuses.messenger} onOpen={open} connect={connect} viewOnly={viewOnly} />
            )}
          </div>
        )}

        {/* key: a new channel starts fresh (its own agent, its own check) */}
        {active.part === "connection" && <ConnectionSection key={active.id} {...shared} />}
        {active.part === "starters" && <StarterQuestionsSection key={active.id} {...shared} />}
        {active.part === "ai" && <AiRepliesSection key={active.id} {...shared} />}
        {active.id === "leads" && <LeadsSection />}
      </div>
    </div>
  );
};

export default InstagramMessenger;
