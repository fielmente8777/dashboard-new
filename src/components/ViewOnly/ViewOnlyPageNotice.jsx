import { Eye } from "lucide-react";
import { EmptyState } from "../ui/States";

// Shown instead of an account-management page (plans, settings, team …) to a
// view-only login.
const ViewOnlyPageNotice = () => (
  <div className="p-6">
    <EmptyState
      icon={Eye}
      title="Not available with view-only access"
      description="This page manages the account. The account owner or an admin can open it."
    />
  </div>
);

export default ViewOnlyPageNotice;
