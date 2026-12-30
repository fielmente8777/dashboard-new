import { Link } from "react-router-dom";
import Icon from "../../../../components/ui/Icon";

// A link that looks like a secondary button (the same look AgentWorkspace uses for "Open inbox").
const LinkButton = ({ to, icon, children }) => (
  <Link
    to={to}
    className="inline-flex h-9 shrink-0 items-center gap-2 rounded-lg border border-app-border! bg-app-surface px-3 text-sm font-medium text-app-text hover:bg-app-surface-secondary focus-visible:outline-2 focus-visible:outline-app-focus"
  >
    {children}
    {icon && <Icon icon={icon} className="size-4" />}
  </Link>
);

export default LinkButton;
