import { AlertTriangle, CheckCircle2, FileSpreadsheet, Loader2 } from "lucide-react";
import { useEffect, useState } from "react";
import Button from "../../../../components/ui/Button";
import Dialog from "../../../../components/ui/Dialog";
import { Field, Input } from "../../../../components/ui/Field";
import FileDropZone from "../../../../components/ui/FileDropZone";
import { useToast } from "../../../../context/ToastContext";
import { useTenant } from "../../../../hooks/useTenant";
import { getApiErrorMessage } from "../../../../redux/api/baseApi";
import {
  useCreateWhatsAppGroupMutation,
  useImportIntoWhatsAppGroupMutation,
} from "../../../../redux/api/broadcastApi";
import { formatNumber } from "../../broadcastUtils";
import { importWhatsAppContacts } from "../../utils/importWhatsAppContacts";

// gian takes at most this many numbers per call (whatsappGroups MAX_IMPORT_BATCH)
const BATCH = 5000;

/**
 * Make a group from an Excel / CSV file, or add another file to a group (group given). The
 * numbers stay in the group only: they are not added to Contacts. A number already in the
 * group is skipped, so the same file can be imported twice safely. Big files go in parts of
 * 5,000.
 */
export default function GroupImportDialog({ open, group = null, onClose }) {
  const { hid } = useTenant();
  const { showToast } = useToast();
  const [createGroup] = useCreateWhatsAppGroupMutation();
  const [importInto] = useImportIntoWhatsAppGroupMutation();

  const [name, setName] = useState("");
  const [file, setFile] = useState(null); // { name, contacts, valid, invalid }
  const [reading, setReading] = useState(false);
  const [progress, setProgress] = useState(null); // { done, total }
  const [result, setResult] = useState(null);

  useEffect(() => {
    if (!open) return;
    setName("");
    setFile(null);
    setProgress(null);
    setResult(null);
  }, [open]);

  const pick = async ([picked]) => {
    if (!picked) return;
    if (!/\.(csv|xlsx|xls)$/i.test(picked.name)) {
      showToast({ message: "Pick a CSV, XLS or XLSX file.", type: "error" });
      return;
    }
    setReading(true);
    try {
      const read = await importWhatsAppContacts(picked);
      setFile({ name: picked.name, contacts: read.contacts, invalid: read.invalidRows?.length ?? read.invalid ?? 0 });
    } catch (error) {
      showToast({ message: error.message || "Could not read this file.", type: "error" });
    } finally {
      setReading(false);
    }
  };

  const busy = Boolean(progress) && !result;
  const missing = !group && !name.trim() ? "Give the group a name" : !file ? "Pick a file" : null;

  const upload = async () => {
    if (missing || busy) return;
    const contacts = file.contacts;
    const total = { added: 0, already: 0, invalidCount: 0, overLimit: 0, count: 0 };
    setProgress({ done: 0, total: contacts.length });
    try {
      let target = group;
      for (let i = 0; i < contacts.length; i += BATCH) {
        const part = contacts.slice(i, i + BATCH).map((c) => ({ phone: c.phone, name: c.name || "" }));
        let res;
        if (!target) {
          const made = await createGroup({ hid, name: name.trim(), members: part }).unwrap();
          target = made.group;
          res = made.imported;
        } else {
          res = await importInto({ hid, id: target.id, members: part }).unwrap();
        }
        total.added += res.added;
        total.already += res.already;
        total.invalidCount += res.invalidCount;
        total.overLimit += res.overLimit;
        total.count = res.count;
        setProgress({ done: Math.min(contacts.length, i + BATCH), total: contacts.length });
      }
      setResult({ ...total, group: target });
      showToast({ message: `${formatNumber(total.added)} new numbers in "${target.name}"` });
    } catch (error) {
      setProgress(null);
      showToast({ message: getApiErrorMessage(error, "Could not import the numbers."), type: "error" });
    }
  };

  return (
    <Dialog
      open={open}
      onClose={busy ? () => undefined : onClose}
      size="md"
      title={group ? `Import into "${group.name}"` : "New WhatsApp group"}
      description={
        group
          ? "Add numbers from another Excel or CSV file. Numbers already in the group are skipped."
          : "Name the group and import its numbers from Excel or CSV. The numbers stay in this group only, not in Contacts."
      }
      footer={
        result ? (
          <Button onClick={onClose}>Done</Button>
        ) : (
          <>
            <p className="mr-auto self-center truncate text-xs text-app-text-muted">{missing || ""}</p>
            <Button variant="secondary" disabled={busy} onClick={onClose}>
              Cancel
            </Button>
            <Button icon={FileSpreadsheet} loading={busy} disabled={Boolean(missing)} onClick={upload}>
              {group ? "Import numbers" : "Create group"}
            </Button>
          </>
        )
      }
    >
      {result ? (
        <div className="space-y-3">
          <p className="flex items-center gap-2 text-sm font-medium text-app-text">
            <CheckCircle2 className="size-4 text-emerald-600" aria-hidden />
            "{result.group.name}" now has {formatNumber(result.count)} numbers
          </p>
          <ul className="space-y-1 text-sm text-app-text-muted">
            <li>{formatNumber(result.added)} added</li>
            {result.already > 0 && <li>{formatNumber(result.already)} were already in the group (skipped)</li>}
            {result.invalidCount > 0 && <li>{formatNumber(result.invalidCount)} were not phone numbers</li>}
            {result.overLimit > 0 && (
              <li className="text-amber-700 dark:text-amber-400">
                {formatNumber(result.overLimit)} left out: a group holds up to 50,000 numbers
              </li>
            )}
          </ul>
        </div>
      ) : (
        <div className="space-y-4">
          {!group && (
            <Field label="Group name" hint="e.g. Guests, Corporate, Wedding enquiries">
              <Input value={name} onChange={(e) => setName(e.target.value)} maxLength={60} autoFocus disabled={busy} />
            </Field>
          )}

          <FileDropZone accept=".csv,.xlsx,.xls" disabled={busy || reading} onFiles={pick}>
            <div className="flex flex-col items-center gap-1.5 rounded-xl border border-dashed border-app-border! px-4 py-6 text-center">
              {reading ? (
                <Loader2 className="size-5 animate-spin text-app-text-muted" aria-hidden />
              ) : (
                <FileSpreadsheet className="size-5 text-emerald-600" aria-hidden />
              )}
              <p className="text-sm font-medium text-app-text">{file ? file.name : "Click or drop an Excel / CSV file"}</p>
              <p className="text-xs text-app-text-muted">
                {file
                  ? `${formatNumber(file.contacts.length)} numbers found${file.invalid ? `, ${formatNumber(file.invalid)} rows skipped (not a phone number)` : ""}`
                  : 'Needs a "Phone" (or Mobile / WhatsApp) column; "Name" is optional. 10-digit numbers are read as India (+91).'}
              </p>
            </div>
          </FileDropZone>

          {progress && (
            <div className="space-y-1.5">
              <div className="h-2 overflow-hidden rounded-full bg-app-surface-secondary">
                <div
                  className="h-full bg-emerald-600 transition-all"
                  style={{ width: `${(progress.done / (progress.total || 1)) * 100}%` }}
                />
              </div>
              <p className="text-xs text-app-text-muted">
                {formatNumber(progress.done)} of {formatNumber(progress.total)} sent
              </p>
            </div>
          )}

          {file && file.contacts.length > 50000 && (
            <p className="flex items-start gap-2 rounded-lg bg-amber-500/10 px-3 py-2 text-xs text-amber-700 dark:text-amber-400">
              <AlertTriangle className="mt-px size-4 shrink-0" aria-hidden />A group holds up to 50,000 numbers. Split this
              file into two groups.
            </p>
          )}
        </div>
      )}
    </Dialog>
  );
}
