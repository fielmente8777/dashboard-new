import { FileSpreadsheet, FolderOpen, Pencil, Plus, Send, Trash2, Users } from "lucide-react";
import { useState } from "react";
import Button from "../../../../components/ui/Button";
import Dialog from "../../../../components/ui/Dialog";
import { Field, Input } from "../../../../components/ui/Field";
import IconButton from "../../../../components/ui/IconButton";
import { EmptyState, ErrorState, Skeleton } from "../../../../components/ui/States";
import { useApiAction } from "../../../../hooks/useApiAction";
import { hasTenant, useTenant } from "../../../../hooks/useTenant";
import { getApiErrorMessage } from "../../../../redux/api/baseApi";
import {
  useDeleteWhatsAppGroupMutation,
  useGetWhatsAppGroupsQuery,
  useRenameWhatsAppGroupMutation,
} from "../../../../redux/api/broadcastApi";
import { timeAgo } from "../../../../utils/formateDate";
import { formatNumber } from "../../broadcastUtils";
import GroupImportDialog from "./GroupImportDialog";
import GroupMembersDialog from "./GroupMembersDialog";

/**
 * WhatsApp marketing → Groups: named lists of numbers imported from Excel / CSV (e.g. "Guests").
 * Import again into the same group to add more; numbers already there are skipped. Groups are
 * kept here only (not in Contacts) and are picked as the audience of a campaign.
 *   onSend(group) - opens "New campaign" with this group ticked
 */
export default function WhatsAppGroups({ onSend }) {
  const tenant = useTenant();
  const { hid } = tenant;
  const run = useApiAction();
  const groups = useGetWhatsAppGroupsQuery(hid, { skip: !hasTenant(tenant) });
  const [rename, { isLoading: renaming }] = useRenameWhatsAppGroupMutation();
  const [remove, { isLoading: removing }] = useDeleteWhatsAppGroupMutation();

  const [importing, setImporting] = useState(null); // null closed, {} new group, a group to add to
  const [viewing, setViewing] = useState(null);
  const [renameOf, setRenameOf] = useState(null);
  const [newName, setNewName] = useState("");
  const [deleteOf, setDeleteOf] = useState(null);

  if (groups.isError) {
    return <ErrorState message={getApiErrorMessage(groups.error, "Could not load your groups.")} onRetry={groups.refetch} />;
  }
  if (groups.isLoading) {
    return (
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {[0, 1, 2].map((i) => (
          <Skeleton key={i} className="h-36 rounded-xl" />
        ))}
      </div>
    );
  }
  const list = groups.data || [];

  const saveRename = async () => {
    const done = await run(rename({ hid, id: renameOf.id, name: newName.trim() }), { success: "Group renamed" });
    if (done) setRenameOf(null);
  };
  const confirmDelete = async () => {
    const done = await run(remove({ hid, id: deleteOf.id }), { success: `Group "${deleteOf.name}" deleted` });
    if (done) setDeleteOf(null);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3 rounded-xl border border-app-border! bg-app-surface p-4">
        <div className="max-w-2xl">
          <h2 className="text-sm font-semibold text-app-text">Send to the same people again and again</h2>
          <p className="mt-1 text-sm text-app-text-muted">
            Make a group, for example "Guests", from an Excel or CSV file. Got more numbers later? Use Import from Excel
            on the group to add them: numbers already in it are skipped. Groups stay here and are not added to Contacts.
          </p>
        </div>
        <Button icon={Plus} onClick={() => setImporting({})}>
          New group
        </Button>
      </div>

      {list.length === 0 ? (
        <EmptyState
          icon={FolderOpen}
          title="No WhatsApp groups yet"
          description="Make your first group from an Excel or CSV file of phone numbers."
          action={
            <Button icon={Plus} onClick={() => setImporting({})}>
              New group
            </Button>
          }
        />
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {list.map((g) => (
            <li key={g.id} className="flex flex-col rounded-xl border border-app-border! bg-app-surface p-4">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0 flex-1">
                  <h3 className="truncate text-base font-semibold text-app-text" title={g.name}>
                    {g.name}
                  </h3>
                  <p className="mt-0.5 text-sm text-app-text-muted">
                    <span className="font-semibold tabular-nums text-app-text">{formatNumber(g.count)}</span>{" "}
                    {g.count === 1 ? "number" : "numbers"}
                    {g.lastImportAt && <> · last import {timeAgo(g.lastImportAt)}</>}
                  </p>
                </div>
                <div className="flex shrink-0">
                  <IconButton
                    icon={Pencil}
                    label={`Rename ${g.name}`}
                    onClick={() => {
                      setRenameOf(g);
                      setNewName(g.name);
                    }}
                  />
                  <IconButton icon={Trash2} label={`Delete ${g.name}`} onClick={() => setDeleteOf(g)} />
                </div>
              </div>
              <div className="mt-4 flex flex-wrap gap-2">
                <Button size="sm" icon={Send} disabled={!g.count} onClick={() => onSend(g)}>
                  Send campaign
                </Button>
                <Button size="sm" variant="secondary" icon={FileSpreadsheet} onClick={() => setImporting(g)}>
                  Import from Excel
                </Button>
                <Button size="sm" variant="ghost" icon={Users} onClick={() => setViewing(g)}>
                  View numbers
                </Button>
              </div>
            </li>
          ))}
        </ul>
      )}

      <GroupImportDialog open={importing !== null} group={importing?.id ? importing : null} onClose={() => setImporting(null)} />
      <GroupMembersDialog group={viewing} onClose={() => setViewing(null)} />

      <Dialog
        open={Boolean(renameOf)}
        title="Rename group"
        onClose={() => setRenameOf(null)}
        footer={
          <>
            <Button variant="secondary" onClick={() => setRenameOf(null)}>
              Cancel
            </Button>
            <Button loading={renaming} disabled={!newName.trim() || newName.trim() === renameOf?.name} onClick={saveRename}>
              Rename
            </Button>
          </>
        }
      >
        <Field label="Name">
          <Input value={newName} onChange={(e) => setNewName(e.target.value)} maxLength={60} autoFocus />
        </Field>
      </Dialog>

      <Dialog
        open={Boolean(deleteOf)}
        title={`Delete the group "${deleteOf?.name}"?`}
        description={`Its ${formatNumber(deleteOf?.count)} numbers are deleted with it. Campaigns already sent keep their results.`}
        onClose={() => setDeleteOf(null)}
        footer={
          <>
            <Button variant="secondary" onClick={() => setDeleteOf(null)}>
              Cancel
            </Button>
            <Button variant="danger" icon={Trash2} loading={removing} onClick={confirmDelete}>
              Delete group
            </Button>
          </>
        }
      />
    </div>
  );
}
