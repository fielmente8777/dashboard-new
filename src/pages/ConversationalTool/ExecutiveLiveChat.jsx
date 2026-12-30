import { Headset } from "lucide-react";
import ExecutiveRequestPopup from "../../components/EazbotExecutive/ExecutiveRequestPopup";
import Icon from "../../components/ui/Icon";

const ExecutiveLiveChat = () => (
  <main className="flex h-full min-h-0 flex-col gap-4 p-3 sm:p-5">
    <header className="flex shrink-0 items-center gap-3">
      <span className="flex size-10 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
        <Icon icon={Headset} size="lg" />
      </span>
      <div>
        <h1 className="text-lg font-semibold text-app-text">Website live chat</h1>
        <p className="text-sm text-app-text-muted">Talk with visitors who ask to speak to your team.</p>
      </div>
    </header>
    <div className="min-h-0 flex-1">
      <ExecutiveRequestPopup inline />
    </div>
  </main>
);

export default ExecutiveLiveChat;
