import { PhoneCall, Smartphone } from "lucide-react";
import { useEffect, useState } from "react";
import Button from "./ui/Button";
import Dialog from "./ui/Dialog";
import { Field, Input, Select } from "./ui/Field";

// Calls a guest through the calling provider: the chosen team member's phone
// rings first and is then connected to the guest. onCall(fromNumber, toNumber).
// `lead` only needs { Contact, assignee?, assigneeNumber? }.
// Without onDirectCall, "Call from this device" hands the number to the
// device's phone app (tel:); pass onDirectCall(number) to do something else.
const CallLeadDialog = ({ open, lead, users, calling, onCall, onClose, onDirectCall }) => {
  const [fromNumber, setFromNumber] = useState("");
  const [toNumber, setToNumber] = useState("");

  // start from whoever is working the lead
  useEffect(() => {
    if (!open) return;
    setFromNumber(lead?.assigneeNumber || "");
    setToNumber(lead?.Contact || "");
  }, [open, lead]);

  const teamOptions = users
    .filter((user) => user.phone)
    .map((user) => ({ value: user.phone, label: user.userName }));
  const agentOptions = [
    { value: "", label: "Select team member" },
    ...teamOptions,
    // the assignee's number stays selectable even if they left the team
    ...(fromNumber && !teamOptions.some((option) => option.value === fromNumber)
      ? [{ value: fromNumber, label: lead?.assignee || fromNumber }]
      : []),
  ];

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={lead?.Name ? `Call ${lead.Name}` : "Call this guest"}
      description="Through Exotel: the team member's phone rings first, then it is connected to the guest and the call shows on the Calls page."
    >
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          onCall(fromNumber, toNumber.trim());
        }}
      >
        <Field label="From">
          <Select
            options={agentOptions}
            value={fromNumber}
            onChange={(e) => setFromNumber(e.target.value)}
          />
        </Field>
        <Field label="To">
          <Input
            type="tel"
            value={toNumber}
            onChange={(e) => setToNumber(e.target.value)}
            placeholder="Guest number"
          />
        </Field>

        <div className="flex flex-col-reverse gap-2 pt-1 sm:flex-row sm:items-center sm:justify-between">
          <Button
            variant="ghost"
            icon={Smartphone}
            disabled={!toNumber.trim()}
            onClick={() => {
              const number = toNumber.trim();
              if (onDirectCall) onDirectCall(number);
              else window.location.assign(`tel:${number.replace(/[^\d+]/g, "")}`);
              onClose();
            }}
          >
            Call from this device
          </Button>
          <div className="flex justify-end gap-2">
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button
            type="submit"
            icon={PhoneCall}
            loading={calling}
            disabled={!fromNumber || !toNumber.trim()}
          >
            Call through Exotel
          </Button>
          </div>
        </div>
      </form>
    </Dialog>
  );
};

export default CallLeadDialog;
