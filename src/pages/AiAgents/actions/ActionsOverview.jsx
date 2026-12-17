import { Check, CircleAlert, CircleDashed, Folder, Pencil, Plus, Puzzle, Settings2, Sparkles, Target, Trash2, Upload, Workflow } from "lucide-react";
import { useEffect, useRef } from "react";
import Badge from "../../../components/ui/Badge";
import Button from "../../../components/ui/Button";
import Card from "../../../components/ui/Card";
import IconButton from "../../../components/ui/IconButton";
import Switch from "../../../components/ui/Switch";
import { connectionOf, groupActions } from "./intentModel";

const STATUS_STYLE = {
  connected: { icon: Check, className: "bg-app-success-soft text-app-success" },
  failed: { icon: CircleAlert, className: "bg-app-danger-soft text-app-danger" },
  checked: { icon: Check, className: "bg-app-surface-secondary text-app-text-muted" },
  untested: { icon: CircleDashed, className: "bg-app-surface-secondary text-app-text-muted" },
};
const METHOD_STYLE = { GET: "text-app-success", POST: "text-sky-600 dark:text-sky-400", PUT: "text-app-warning", PATCH: "text-app-warning", DELETE: "text-app-danger" };

const SectionLabel = ({ children, note }) => (
  <p className="mb-2 text-xs font-semibold tracking-wide text-app-text-muted uppercase">
    {children}{note && <span className="ml-1.5 font-normal normal-case tracking-normal">— {note}</span>}
  </p>
);

const ConnectionChip = ({ action }) => {
  const { state, label } = connectionOf(action);
  const { icon: StatusIcon, className } = STATUS_STYLE[state];
  const when = action.lastTest?.at ? new Date(action.lastTest.at).toLocaleString() : null;
  return (
    <span title={action.lastTest?.error || (when ? `Last tested ${when}` : "Test it from the edit dialog")} className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium ${className}`}>
      <StatusIcon className="size-3" aria-hidden="true" /> {label}
    </span>
  );
};

// Which skills use the action, and whether it waits for one ("Only with skills")
export const SkillUse = ({ action, skills = [], onOpenSkills }) => {
  if (!skills.length && !action.draft.onlyWithSkills) return null;
  const anyOn = skills.some((s) => s.enabled);
  return (
    <p className="mt-1 flex flex-wrap items-center gap-1 text-xs text-app-text-muted">
      <Target className="size-3 shrink-0" aria-hidden="true" />
      {skills.length ? (
        <>
          <span>Used by</span>
          {skills.map((s) => (
            <button key={s.key} type="button" onClick={() => onOpenSkills?.(s.key)} className={`rounded-full px-2 py-0.5 font-medium hover:underline ${s.enabled ? "bg-app-accent-soft text-app-accent-text" : "bg-app-surface-secondary text-app-text-muted"}`} title={s.enabled ? "Skill is on" : "Skill is off"}>
              {s.name}{!s.enabled && " (off)"}
            </button>
          ))}
        </>
      ) : (
        <span>No skill uses it yet</span>
      )}
      {action.draft.onlyWithSkills && (
        <Badge tone={anyOn ? "purple" : "amber"}>{anyOn ? "Only with skills" : "Only with skills · not used now"}</Badge>
      )}
    </p>
  );
};

// One custom API action: name + method, the tool name the agent sees, URL, status
// Checkbox for "Delete selected" (custom actions only; built-ins can't be deleted)
const SelectBox = ({ action, selected, onSelect }) => (
  <input
    type="checkbox"
    className="size-4 shrink-0 cursor-pointer accent-app-accent"
    checked={selected}
    onChange={(e) => onSelect(action.id, e.target.checked)}
    aria-label={`Select ${action.draft.name}`}
  />
);

const ApiActionRow = ({ action, skills, onOpenSkills, onEdit, onToggle, onDelete, selected = false, onSelect }) => {
  const http = action.draft.executor?.http || {};
  return (
    <li className={`flex flex-wrap items-center gap-3 rounded-xl border bg-app-surface p-3 sm:flex-nowrap ${selected ? "border-app-accent!" : "border-app-border!"}`}>
      {onSelect && <SelectBox action={action} selected={selected} onSelect={onSelect} />}
      <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-app-accent-soft text-app-accent-text" aria-hidden="true"><Puzzle className="size-5" /></span>
      <div className="min-w-0 flex-1 basis-[calc(100%-3.25rem)] sm:basis-0">
        <p className="flex flex-wrap items-center gap-2 text-sm font-semibold text-app-text">
          {action.draft.name}
          <span className={`rounded bg-app-surface-secondary px-1.5 py-0.5 font-mono text-[11px] font-bold ${METHOD_STYLE[http.method] || ""}`}>{http.method}</span>
          {action.status === "draft" && <Badge tone="purple">Not published</Badge>}
        </p>
        <p className="truncate font-mono text-xs text-app-text-muted" title={action.toolName}>{action.toolName || action.key}</p>
        <p className="truncate font-mono text-xs text-app-text-muted" title={http.url}>{http.url}</p>
        <SkillUse action={action} skills={skills} onOpenSkills={onOpenSkills} />
      </div>
      <div className="flex w-full shrink-0 items-center justify-end gap-1.5 sm:w-auto">
        <IconButton icon={Pencil} label={`Edit ${action.draft.name}`} onClick={() => onEdit(action)} />
        <ConnectionChip action={action} />
        <Switch label={`${action.draft.enabled ? "Turn off" : "Turn on"} ${action.draft.name}`} checked={Boolean(action.draft.enabled)} onChange={(enabled) => onToggle(action, enabled)} />
        <IconButton icon={Trash2} tone="danger" label={`Delete ${action.draft.name}`} onClick={() => onDelete(action)} />
      </div>
    </li>
  );
};

// A business action (Simple actions, n8n, built-in handlers with your settings)
// or a predefined (system) action
const BusinessRow = ({ action, skills, onOpenSkills, onOpen, onToggle, system = false, selected = false, onSelect }) => (
  <li className={`flex items-center gap-3 rounded-xl border bg-app-surface p-3 ${selected ? "border-app-accent!" : "border-app-border!"}`}>
    {onSelect && !system && <SelectBox action={action} selected={selected} onSelect={onSelect} />}
    <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-app-surface-secondary text-app-text-muted" aria-hidden="true">{system ? <Settings2 className="size-4" /> : <Workflow className="size-4" />}</span>
    <div className="min-w-0 flex-1">
      <p className="flex flex-wrap items-center gap-2 text-sm font-medium text-app-text">
        {action.draft.name}
        {system && <span className="font-mono text-xs font-normal text-app-text-muted">{action.toolName || action.key}</span>}
        {action.draft.requiresConfirmation && <Badge tone="sky">Asks the guest first</Badge>}
        {action.status === "draft" && <Badge tone="purple">Not published</Badge>}
      </p>
      <p className="truncate text-xs text-app-text-muted" title={action.draft.description}>{action.draft.description}</p>
      <SkillUse action={action} skills={skills} onOpenSkills={onOpenSkills} />
    </div>
    <IconButton icon={Pencil} label={`Edit ${action.draft.name}`} onClick={() => onOpen(action.id)} />
    <Switch label={`${action.draft.enabled ? "Turn off" : "Turn on"} ${action.draft.name}`} checked={Boolean(action.draft.enabled)} onChange={(enabled) => onToggle(action, enabled)} />
  </li>
);

// The Actions tab's home (AiSensy-style): business actions, custom API actions
// grouped into intents, and the built-in system actions.
const ActionsOverview = ({ actions, usedBySkills = {}, unpublished, onAddApi, onEditApi, onOpen, onOpenSkills, onNewBusiness, onCreateWithAi, onToggle, onDelete, onImport, importing = false, selectedIds, onSelectionChange, onDeleteSelected, deleting = false }) => {
  const { business, intents, system } = groupActions(actions);
  const importInput = useRef(null);
  // "Delete selected": only custom actions (business + API); built-ins can't be deleted
  const deletable = [...business, ...intents.flatMap((g) => g.actions)].filter((a) => !a.isBuiltIn);
  const selecting = Boolean(onSelectionChange);
  const selected = selecting ? deletable.filter((a) => selectedIds?.has(a.id)) : [];
  const allSelected = deletable.length > 0 && selected.length === deletable.length;
  const selectAll = useRef(null);
  useEffect(() => { if (selectAll.current) selectAll.current.indeterminate = selected.length > 0 && !allSelected; }, [selected.length, allSelected]);
  const toggleOne = (id, on) => {
    const next = new Set(selectedIds);
    if (on) next.add(id); else next.delete(id);
    onSelectionChange(next);
  };
  const rowSelect = selecting ? toggleOne : undefined;

  return (
    <Card
      title={<span className="flex items-center gap-3"><span className="grid size-10 place-items-center rounded-xl bg-app-accent-soft text-app-accent-text" aria-hidden="true"><Puzzle className="size-5" /></span><span><span className="block text-base">Actions</span><span className="block text-xs font-normal text-app-text-muted">Tools and custom API calls the agent can use.</span></span></span>}
      actions={
        <div className="flex flex-wrap items-center gap-2">
          {onImport && (
            <>
              <input ref={importInput} type="file" accept="application/json,.json" className="hidden" aria-hidden="true" tabIndex={-1} onChange={(e) => { const file = e.target.files?.[0]; e.target.value = ""; if (file) onImport(file); }} />
              <Button variant="ghost" size="sm" icon={Upload} loading={importing} disabled={importing} onClick={() => importInput.current?.click()}>Import from JSON</Button>
            </>
          )}
          <Button variant="secondary" size="sm" icon={Sparkles} onClick={onCreateWithAi}>Create with AI</Button>
        </div>
      }
    >
      {unpublished > 0 && <p className="mb-4 rounded-lg bg-app-warning-soft px-3 py-2 text-xs text-app-warning" role="status">{unpublished} action change{unpublished > 1 ? "s are" : " is"} saved but not live yet. Publish the agent to apply {unpublished > 1 ? "them" : "it"}.</p>}

      {selecting && deletable.length > 0 && (
        <div className={`mb-4 flex flex-wrap items-center gap-3 rounded-lg border px-3 py-2 ${selected.length ? "border-app-accent! bg-app-accent-soft/40" : "border-app-border!"}`}>
          <label className="flex cursor-pointer items-center gap-2 text-sm text-app-text">
            <input ref={selectAll} type="checkbox" className="size-4 cursor-pointer accent-app-accent" checked={allSelected} onChange={(e) => onSelectionChange(e.target.checked ? new Set(deletable.map((a) => a.id)) : new Set())} aria-label="Select all custom actions" />
            Select all ({deletable.length})
          </label>
          <span className="text-xs text-app-text-muted" role="status">{selected.length ? `${selected.length} selected` : "Tick actions to delete several at once. Built-in actions can't be deleted."}</span>
          {selected.length > 0 && (
            <span className="ml-auto flex items-center gap-2">
              <Button variant="ghost" size="sm" onClick={() => onSelectionChange(new Set())} disabled={deleting}>Clear</Button>
              <Button variant="danger" size="sm" icon={Trash2} loading={deleting} disabled={deleting} onClick={() => onDeleteSelected(selected)}>Delete selected ({selected.length})</Button>
            </span>
          )}
        </div>
      )}

      <section aria-labelledby="business-actions" className="border-b border-app-border! pb-4">
        <div id="business-actions"><SectionLabel>Business actions</SectionLabel></div>
        {business.length ? (
          <ul className="space-y-2">{business.map((a) => <BusinessRow key={a.id} action={a} skills={usedBySkills[a.key]} onOpenSkills={onOpenSkills} onOpen={onOpen} onToggle={onToggle} selected={Boolean(selectedIds?.has(a.id))} onSelect={a.isBuiltIn ? undefined : rowSelect} />)}</ul>
        ) : (
          <p className="text-sm text-app-text-muted">No actions yet. Tell your team, reply with a template or save lead details, no API needed.</p>
        )}
        <Button variant="ghost" size="sm" icon={Plus} className="mt-2" onClick={onNewBusiness}>Add business action</Button>
      </section>

      <section aria-labelledby="api-actions" className="border-b border-app-border! py-4">
        <div id="api-actions"><SectionLabel note="grouped into intents">Custom API actions</SectionLabel></div>
        <div className="space-y-4">
          {intents.map(({ group, actions: items }) => (
            <div key={group || "ungrouped"}>
              <p className="mb-2 flex items-center gap-1.5 font-mono text-xs font-semibold text-app-text">
                <Folder className="size-3.5 fill-current text-app-text-muted" aria-hidden="true" />
                {group ? group.toUpperCase() : "NO INTENT GROUP"}
                <span className="font-sans font-normal text-app-text-muted">{items.length} action{items.length > 1 ? "s" : ""}</span>
              </p>
              <ul className="space-y-2">{items.map((a) => <ApiActionRow key={a.id} action={a} skills={usedBySkills[a.key]} onOpenSkills={onOpenSkills} onEdit={onEditApi} onToggle={onToggle} onDelete={onDelete} selected={Boolean(selectedIds?.has(a.id))} onSelect={a.isBuiltIn ? undefined : rowSelect} />)}</ul>
            </div>
          ))}
          <button type="button" onClick={onAddApi} className="flex w-full items-center justify-center gap-2 rounded-xl border-2 border-dashed border-app-accent/40! bg-app-accent-soft/40 py-4 text-sm font-semibold text-app-accent-text transition hover:bg-app-accent-soft focus-visible:outline-2 focus-visible:outline-app-focus">
            <Plus className="size-4" aria-hidden="true" /> Add custom API action
          </button>
        </div>
      </section>

      <section aria-labelledby="system-actions" className="pt-4">
        <div id="system-actions"><SectionLabel note="ready to use, no setup needed">Predefined actions</SectionLabel></div>
        <ul className="space-y-2">
          {system.map((a) => (
            <BusinessRow key={a.id} system action={a} skills={usedBySkills[a.key]} onOpenSkills={onOpenSkills} onOpen={onOpen} onToggle={onToggle} />
          ))}
        </ul>
        <p className="mt-2 text-xs text-app-text-muted">Built in: the agent can use one while it is switched on. Link them to skills in the Skills tab so the agent knows when to use them.</p>
      </section>
    </Card>
  );
};

export default ActionsOverview;
