import GuestCalls from "../../ConversationalTool/WhatsApp/components/GuestCalls";
import { getLeadPhone } from "../leadUtils";

// The lead's calls through Exotel (made from the dashboard or rung in by the
// guest), with their outcome and recording, whatever the lead's source. The
// same list the WhatsApp chat shows; the numbers are matched on their last 10
// digits.
const LeadCallHistory = ({ lead, hid }) => {
  const phone = getLeadPhone(lead);
  if (!phone) return null;

  return (
    <div className="rounded-xl border border-app-border! bg-app-surface">
      <GuestCalls
        hid={lead.hId || hid}
        phone={phone}
        shown={10}
        className="space-y-3 p-4 sm:p-5"
        emptyText="No calls with this lead yet. Calls made from the dashboard, and calls the guest makes to your Exotel number, show up here with their recording."
      />
    </div>
  );
};

export default LeadCallHistory;
