import { Check, PencilLine, X } from "lucide-react";
import { useState } from "react";
import Icon from "../../../components/ui/Icon";
import { getLeadName, getLeadPhone } from "../leadUtils";

const stop = (e) => e.stopPropagation();

// the lead's own name, without the "—" getLeadName puts in for none
const ownName = (lead) => {
  const name = getLeadName(lead);
  return name === "—" ? "" : name;
};

const SIZES = {
  cell: { name: "font-medium text-app-text", input: "h-7 w-40 text-sm" },
  card: { name: "font-semibold text-app-text", input: "h-8 w-full text-sm" },
  header: { name: "text-xl font-semibold text-app-text", input: "h-9 w-64 text-base" },
};

// The lead's name. A lead without one (a guest who rang the Exotel number, a
// WhatsApp chat with no profile name) shows the number and "Add name". A name
// the guest gave (Meta, webform, WhatsApp ...) is shown as it is, with no pencil;
// only Exotel leads, whose name the team typed, can have it changed.
// `onSave(name)` resolves true once saved; the name then also shows on the Calls
// page for that number (gian keeps the two in step).
const LeadNameEditor = ({ lead, onSave, size = "cell", children }) => {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState("");
  const [saving, setSaving] = useState(false);
  const name = ownName(lead);
  const phone = getLeadPhone(lead);
  const styles = SIZES[size] || SIZES.cell;

  const start = (e) => {
    stop(e);
    setDraft(name);
    setEditing(true);
  };

  const submit = async () => {
    const value = draft.trim().replace(/\s+/g, " ");
    if (!value || value === name) return setEditing(false);
    setSaving(true);
    const saved = await onSave(value);
    setSaving(false);
    if (saved) setEditing(false);
  };

  if (editing) {
    return (
      <span className="flex min-w-0 items-center gap-1" onClick={stop}>
        <input
          autoFocus
          value={draft}
          maxLength={80}
          placeholder="Guest's name"
          aria-label="Lead name"
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") submit();
            if (e.key === "Escape") setEditing(false);
          }}
          disabled={saving}
          className={`min-w-0 rounded-md border border-blue-500! bg-app-surface px-2 text-app-text outline-none ${styles.input}`}
        />
        <button
          type="button"
          aria-label="Save name"
          onClick={submit}
          disabled={saving}
          className="rounded-md p-1 text-emerald-600 hover:bg-emerald-500/10 disabled:opacity-50"
        >
          <Icon icon={Check} size="sm" />
        </button>
        <button
          type="button"
          aria-label="Cancel"
          onClick={(e) => {
            stop(e);
            setEditing(false);
          }}
          className="rounded-md p-1 text-app-text-muted hover:bg-app-surface-secondary"
        >
          <Icon icon={X} size="sm" />
        </button>
      </span>
    );
  }

  // a name the guest gave stays as it is
  const canEdit = lead?.created_from === "exotel";

  if (!name) {
    return (
      <span className="block min-w-0 leading-tight">
        <span className={`flex items-center gap-2 tabular-nums ${styles.name}`}>
          <span className="truncate">{phone || "Unknown"}</span>
          {children}
        </span>
        <button
          type="button"
          onClick={start}
          className="inline-flex items-center gap-1 text-xs font-medium text-blue-600 hover:underline dark:text-blue-400"
        >
          <Icon icon={PencilLine} size="xs" />
          Add name
        </button>
      </span>
    );
  }

  return (
    <span className={`flex min-w-0 items-center gap-2 ${styles.name}`}>
      <span className="truncate" title={name}>
        {name}
      </span>
      {canEdit && (
        <button
          type="button"
          aria-label="Edit name"
          title="Edit name"
          onClick={start}
          className="shrink-0 rounded-md p-0.5 text-app-text-faint hover:bg-app-surface-secondary hover:text-app-text"
        >
          <Icon icon={PencilLine} size="xs" />
        </button>
      )}
      {children}
    </span>
  );
};

export default LeadNameEditor;
