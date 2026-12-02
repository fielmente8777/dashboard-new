import { Eye } from "lucide-react";
import Icon from "../ui/Icon";
import { getViewerSession } from "../../utils/session";

// The strip over every page while signed in with a view-only Login ID.
const ViewOnlyBanner = () => {
  const viewer = getViewerSession();
  if (!viewer) return null;
  return (
    <div
      role="status"
      className="flex items-center gap-2 border-b border-amber-500/30! bg-amber-500/10 px-4 py-1.5 text-xs text-amber-800 dark:text-amber-200 sm:text-sm"
    >
      <Icon icon={Eye} size="sm" />
      <span className="min-w-0 truncate">
        <span className="font-semibold">View only</span>
        {viewer.name ? ` · ${viewer.name}` : ""}
        {viewer.loginId ? ` (${viewer.loginId})` : ""}
        <span className="max-sm:hidden"> · You can look around and export leads. Changes are made by the account owner.</span>
      </span>
    </div>
  );
};

export default ViewOnlyBanner;
