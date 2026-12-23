import { UserCheck, UserPlus, X } from "lucide-react";
import { useEffect, useState } from "react";
import Button from "../../../components/ui/Button";
import Dialog from "../../../components/ui/Dialog";
import IconButton from "../../../components/ui/IconButton";
import { isAssignedTo } from "../../../hooks/useCurrentMember";

// The "Are you working on this lead?" pop-up is hidden for now (owner, 2026-12-21).
// To bring it back, change this to true: nothing else is needed.
const SHOW_ASSIGN_POPUP = false;

const dismissKey = (id) => `lead:attempted-by-dismissed:${id}`;
const wasDismissed = (id) => {
  try {
    return sessionStorage.getItem(dismissKey(id)) === "1";
  } catch {
    return false;
  }
};
const rememberDismissed = (id) => {
  try {
    sessionStorage.setItem(dismissKey(id), "1");
  } catch {
    // storage blocked: hidden for now only
  }
};

// "Attempted by" on a lead, so the team always knows who is following it up:
//   - nobody set:        a pop-up the first time the lead is opened: set yourself
//                        (only while SHOW_ASSIGN_POPUP is true)
//   - someone else set:  a banner: if you are working on it now, change it to you
//   - you:               nothing
// "Not now" hides it for this lead until the browser tab is closed.
//   me            the signed-in team member ({ userName, emailId, phone })
//   onAssign(me)  saves Attempted by (the lead and its WhatsApp chat); true when saved
const AttemptedByPrompt = ({ lead, me, onAssign }) => {
  const id = lead?._id;
  const [hidden, setHidden] = useState(() => wasDismissed(id));
  const [saving, setSaving] = useState(false);

  // another lead opened in the same page (Next / Previous)
  useEffect(() => setHidden(wasDismissed(id)), [id]);

  const assignee = String(lead?.assignee || "").trim();
  if (!id || !me?.userName || hidden || isAssignedTo(me, assignee, lead?.assigneeEmail)) return null;

  const dismiss = () => {
    rememberDismissed(id);
    setHidden(true);
  };

  const assign = async () => {
    setSaving(true);
    const saved = await onAssign(me);
    setSaving(false);
    if (saved !== false) dismiss();
  };

  if (!assignee) {
    if (!SHOW_ASSIGN_POPUP) return null;
    return (
      <Dialog
        open
        onClose={dismiss}
        title="Are you working on this lead?"
        description="Nobody is set as Attempted by yet."
        icon={
          <span className="flex size-10 items-center justify-center rounded-full bg-blue-500/15 text-blue-600 dark:text-blue-400">
            <UserPlus className="size-5" />
          </span>
        }
      >
        <p className="text-sm text-app-text-muted">
          Set yourself as <b className="font-semibold text-app-text">Attempted by</b> so the team knows who is
          following up {lead.Name ? <b className="font-semibold text-app-text">{lead.Name}</b> : "this guest"}, and
          the follow-up reminders reach you. Every change is kept in the team activity log.
        </p>
        <div className="mt-5 grid grid-cols-1 gap-2 sm:flex sm:justify-end">
          <Button variant="secondary" onClick={dismiss} disabled={saving}>
            Not now
          </Button>
          <Button icon={UserCheck} loading={saving} onClick={assign}>
            Set me as Attempted by
          </Button>
        </div>
      </Dialog>
    );
  }

  return (
    <div
      role="status"
      className="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-xl border border-amber-500/25! bg-amber-500/10 px-4 py-3 text-sm text-app-text"
    >
      <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-amber-500/15 text-amber-600 dark:text-amber-400">
        <UserPlus className="size-4" />
      </span>
      <p className="min-w-0 flex-1 basis-56 leading-snug">
        <b className="font-semibold">{assignee}</b> is set as Attempted by. If you are working on this lead now,
        change it to you for better tracking.
      </p>
      <div className="ml-auto flex items-center gap-1.5">
        <Button size="sm" icon={UserCheck} loading={saving} onClick={assign}>
          Change to me
        </Button>
        <IconButton icon={X} label={`Keep ${assignee}`} onClick={dismiss} disabled={saving} />
      </div>
    </div>
  );
};

export default AttemptedByPrompt;
