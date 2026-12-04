import { ArrowLeft } from "lucide-react";
import { useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import Button from "../../../components/ui/Button";
import { ErrorState, Skeleton } from "../../../components/ui/States";
import { useConfirm } from "../../../context/ConfirmContext";
import { useToast } from "../../../context/ToastContext";
import { useBulkDeleteAiAgentActionsMutation, useDeleteAiAgentActionMutation, useGetAiAgentActionsQuery, useGetAiAgentSkillsQuery, useImportAiAgentActionsMutation, useToggleAiAgentActionMutation } from "../../../redux/api/aiAgentsApi";
import { getApiErrorMessage } from "../../../redux/api/baseApi";
import ActionsOverview from "./ActionsOverview";
import ActionsTab from "./ActionsTab";
import CustomActionDialog from "./CustomActionDialog";

// The Actions tab: the overview (business / custom API grouped into intents /
// system actions) with the "Edit custom action" dialog. A link with ?action=<id>
// (or "new") opens the full editor (Simple and Advanced forms) as before.
const ActionsHome = ({ channel, hid, agentHours }) => {
  const [params, setParams] = useSearchParams();
  const { confirm } = useConfirm();
  const { showToast } = useToast();
  const query = useGetAiAgentActionsQuery({ channel, hid }, { refetchOnMountOrArgChange: true });
  const [toggleAction] = useToggleAiAgentActionMutation();
  const { data: skillsData } = useGetAiAgentSkillsQuery({ channel, hid });
  const [deleteAction] = useDeleteAiAgentActionMutation();
  const [importActions, { isLoading: importing }] = useImportAiAgentActionsMutation();
  const [dialog, setDialog] = useState(null); // { action } | { action: null } (new)
  const [bulkDelete, { isLoading: deleting }] = useBulkDeleteAiAgentActionsMutation();
  const [picked, setPicked] = useState(() => new Set());
  // only ids that still exist (a deleted or re-imported action drops out of the selection)
  const selectedIds = useMemo(() => {
    const ids = new Set((query.currentData?.actions || []).map((a) => a.id));
    return new Set([...picked].filter((id) => ids.has(id)));
  }, [picked, query.currentData]);

  const deleteSelected = async (actions) => {
    if (deleting || !actions.length) return;
    const usedBy = [...new Set(actions.flatMap((a) => (query.currentData?.usedBySkills?.[a.key] || []).map((s) => s.name)))];
    const names = actions.slice(0, 5).map((a) => `"${a.draft.name}"`).join(", ") + (actions.length > 5 ? ` and ${actions.length - 5} more` : "");
    const ok = await confirm(
      `Delete ${actions.length} action${actions.length > 1 ? "s" : ""}: ${names}? This can't be undone, and the agent stops using them straight away.${usedBy.length ? ` They are also removed from these skills: ${usedBy.join(", ")}.` : ""}`,
      { title: `Delete ${actions.length} action${actions.length > 1 ? "s" : ""}`, confirmText: "Delete", variant: "danger" }
    );
    if (!ok) return;
    try {
      const result = await bulkDelete({ channel, hid, ids: actions.map((a) => a.id) }).unwrap();
      setPicked(new Set());
      showToast({ message: `${result.deleted.length} action${result.deleted.length === 1 ? "" : "s"} deleted.${result.skippedBuiltIns ? ` ${result.skippedBuiltIns} built-in skipped.` : ""}` });
    } catch (error) {
      showToast({ message: getApiErrorMessage(error, "Could not delete the actions."), type: "error" });
    }
  };

  // "Import from JSON": an Eazotel actions export file (one request for the whole file)
  const importFile = async (file) => {
    if (importing) return;
    try {
      const parsed = JSON.parse(await file.text());
      const { results } = await importActions({ channel, hid, file: parsed }).unwrap();
      const added = results.filter((r) => r.ok && !r.updated).length;
      const updated = results.filter((r) => r.ok && r.updated).length;
      const failed = results.filter((r) => !r.ok);
      showToast({
        message: `${[added && `${added} new action(s) added (switched off: turn them on)`, updated && `${updated} existing action(s) updated`].filter(Boolean).join(", ") || "Nothing imported"}. Publish to make the changes live.${failed.length ? ` ${failed.length} skipped: ${failed.map((f) => `${f.key} (${Object.values(f.errors || {})[0]})`).join(", ")}` : ""}`,
        type: failed.length ? "warning" : "success",
      });
    } catch (error) {
      showToast({ message: error instanceof SyntaxError ? "That file is not valid JSON." : getApiErrorMessage(error, "Could not import."), type: "error" });
    }
  };

  const openEditor = (id) => setParams((p) => { p.set("action", id); return p; });
  // a skill chip on a row opens that skill in the Skills tab
  const openSkill = (skillKey) => setParams((p) => {
    const skill = skillsData?.skills?.find((s) => s.key === skillKey);
    p.set("tab", "skills");
    p.delete("action");
    if (skill) p.set("skill", skill.id);
    return p;
  });

  if (params.get("action")) {
    return (
      <div className="space-y-3">
        <Button variant="ghost" size="sm" icon={ArrowLeft} onClick={() => setParams((p) => { p.delete("action"); return p; })}>All actions</Button>
        <ActionsTab channel={channel} hid={hid} agentHours={agentHours} />
      </div>
    );
  }

  if (query.isError) return <ErrorState message="Could not load the actions." onRetry={query.refetch} />;
  const data = query.currentData;
  if (!data) return <Skeleton className="h-96" />;

  const toggle = async (action, enabled) => {
    try {
      await toggleAction({ channel, hid, id: action.id, enabled }).unwrap();
    } catch (error) {
      showToast({ message: getApiErrorMessage(error, "Could not change the action."), type: "error" });
    }
  };

  const remove = async (action) => {
    const usedBy = (data.usedBySkills?.[action.key] || []).map((s) => s.name);
    const skillsNote = usedBy.length ? ` It is also removed from these skills: ${usedBy.join(", ")}.` : "";
    if (!(await confirm(`Delete "${action.draft.name}"? This can't be undone, and the agent stops using it straight away.${skillsNote}`, { title: "Delete action", confirmText: "Delete", variant: "danger" }))) return;
    try {
      await deleteAction({ channel, hid, id: action.id }).unwrap();
      showToast({ message: usedBy.length ? `Action deleted and removed from ${usedBy.length} skill${usedBy.length > 1 ? "s" : ""}.` : "Action deleted." });
    } catch (error) {
      showToast({ message: getApiErrorMessage(error, "Could not delete the action."), type: "error" });
    }
  };

  return (
    <>
      <ActionsOverview
        actions={data.actions}
        usedBySkills={data.usedBySkills || {}}
        onOpenSkills={openSkill}
        unpublished={data.counts?.unpublished || 0}
        onAddApi={() => setDialog({ action: null })}
        onEditApi={(action) => setDialog({ action })}
        onOpen={openEditor}
        onNewBusiness={() => openEditor("new")}
        onCreateWithAi={() => openEditor("new")}
        onToggle={toggle}
        onDelete={remove}
        onImport={importFile}
        importing={importing}
        selectedIds={selectedIds}
        onSelectionChange={setPicked}
        onDeleteSelected={deleteSelected}
        deleting={deleting}
      />
      {dialog && (
        <CustomActionDialog
          key={dialog.action?.id || "new"}
          open
          onClose={() => setDialog(null)}
          channel={channel}
          hid={hid}
          timezone={agentHours.timezone}
          action={dialog.action}
          existingActions={data.actions}
          onOpenEditor={(id) => { setDialog(null); if (id) openEditor(id); }}
        />
      )}
    </>
  );
};

export default ActionsHome;
