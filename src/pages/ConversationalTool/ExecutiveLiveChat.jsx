import { Headset } from "lucide-react";
import { useState } from "react";
import ExecutiveRequestPopup from "../../components/EazbotExecutive/ExecutiveRequestPopup";
import LiveChatHistory from "../../components/EazbotExecutive/LiveChatHistory";
import Icon from "../../components/ui/Icon";
import Tabs from "../../components/ui/Tabs";
import { isViewerSession } from "../../utils/session";

const TABS = [
  { value: "live", label: "Live" },
  { value: "history", label: "History" },
];

const ExecutiveLiveChat = () => {
  const [tab, setTab] = useState("live");
  const live = tab === "live";
  return (
    <main className="flex h-full min-h-0 flex-col gap-4 p-3 sm:p-5">
      <header className="flex shrink-0 flex-wrap items-center gap-3">
        <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
          <Icon icon={Headset} size="lg" />
        </span>
        <div className="min-w-0 flex-1">
          <h1 className="text-lg font-semibold text-app-text">Website live chat</h1>
          <p className="text-sm text-app-text-muted">Talk with visitors who ask to speak to your team.</p>
        </div>
        {/* a view-only login can't read guests' chats */}
        {!isViewerSession() && <Tabs tabs={TABS} value={tab} onChange={setTab} className="max-sm:w-full" />}
      </header>
      <div className="min-h-0 flex-1">
        {/* stays mounted under History: visitors keep ringing and open chats stay open */}
        <div className={live ? "h-full" : "hidden"}>
          <ExecutiveRequestPopup inline visible={live} onAccepted={() => setTab("live")} />
        </div>
        {!live && <LiveChatHistory />}
      </div>
    </main>
  );
};

export default ExecutiveLiveChat;
