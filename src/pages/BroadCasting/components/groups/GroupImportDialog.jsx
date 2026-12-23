import { AlertTriangle, CheckCircle2, FileSpreadsheet, Loader2 } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { useSelector } from "react-redux";
import Button from "../../../../components/ui/Button";
import Dialog from "../../../../components/ui/Dialog";
import { Field, Input, Select } from "../../../../components/ui/Field";
import FileDropZone from "../../../../components/ui/FileDropZone";
import { useToast } from "../../../../context/ToastContext";
import { useTenant } from "../../../../hooks/useTenant";
import { getApiErrorMessage } from "../../../../redux/api/baseApi";
import {
  useCreateWhatsAppGroupMutation,
  useImportIntoWhatsAppGroupMutation,
} from "../../../../redux/api/broadcastApi";
import { formatNumber } from "../../broadcastUtils";
import { selectCurrentLocation } from "../../../../redux/slice/UserSlice";
import { COUNTRY_CODES, GroupFileReader } from "../../utils/groupFileReader";
import { PhoneCountry } from "../../utils/phoneCountry";

const AUTO = "auto";

// gian takes at most this many numbers per call (whatsappGroups MAX_IMPORT_BATCH)
const BATCH = 5000;

/**
 * Make a group from an Excel / CSV file, or add another file to a group (group given). The
 * numbers stay in the group only: they are not added to Contacts. A number already in the
 * group is skipped, so the same file can be imported twice safely. Big files go in parts of
 * 5,000. Numbers written without a country code get one detected for each number (the hotel's
 * country first), or the one code the hotel picks for all.
 */
export default function GroupImportDialog({ open, group = null, onClose }) {
  const { hid } = useTenant();
  const { showToast } = useToast();
  const [createGroup] = useCreateWhatsAppGroupMutation();
  const [importInto] = useImportIntoWhatsAppGroupMutation();

  const [name, setName] = useState("");
  const [reader, setReader] = useState(null); // GroupFileReader of the picked file
  const location = useSelector(selectCurrentLocation);
  // the hotel's own country: the first guess for a number without a code
  const home = PhoneCountry.codeOf(location?.country) ?? "91";
  const [choice, setChoice] = useState(AUTO);
  const [reading, setReading] = useState(false);
  const [progress, setProgress] = useState(null); // { done, total }
  const [result, setResult] = useState(null);

  useEffect(() => {
    if (!open) return;
    setName("");
    setReader(null);
    setChoice(AUTO);
    setProgress(null);
    setResult(null);
  }, [open]);

  const pick = async ([picked]) => {
    if (!picked) return;
    setReading(true);
    try {
      setReader(await GroupFileReader.load(picked));
    } catch (error) {
      setReader(null);
      showToast({ message: error.message || "Could not read this file.", type: "error" });
    } finally {
      setReading(false);
    }
  };

  // the numbers again whenever the choice changes
  const file = useMemo(() => (reader ? reader.numbers(choice, home) : null), [reader, choice, home]);
  const choices = useMemo(
    () => [
      { value: AUTO, label: `Detect for each number (${PhoneCountry.nameOf(home)} first)` },
      ...COUNTRY_CODES.map((c) => ({ value: c.value, label: `Always ${c.label}` })),
    ],
    [home],
  );
  const busy = Boolean(progress) && !result;
  const missing =
    !group && !name.trim()
      ? "Give the group a name"
      : !file
        ? "Pick a file"
        : !file.contacts.length
          ? "No phone numbers in this file"
          : null;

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
              <p className="text-sm font-medium text-app-text">{reader ? reader.fileName : "Click or drop an Excel / CSV file"}</p>
              <p className="text-xs text-app-text-muted">
                {reader
                  ? "Click to pick another file"
                  : "Any column called Phone, Mobile, WhatsApp or Contact (title rows above it are fine); Name is optional."}
              </p>
            </div>
          </FileDropZone>

          <Field
            label="Country code for numbers without one"
            hint={
              choice === AUTO
                ? `Like 98765 43210. Each number gets the code that fits it: ${PhoneCountry.nameOf(home)} (your hotel) when it fits, else the country its shape matches or a Country column says.`
                : "Like 98765 43210. Every number without a code gets this one."
            }
          >
            <Select value={choice} onChange={(e) => setChoice(e.target.value)} options={choices} disabled={busy} />
          </Field>

          {file && <FileSummary file={file} />}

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

/** What was read from the file: the column, the numbers, the code added, the rows left out. */
function FileSummary({ file }) {
  const [showSkipped, setShowSkipped] = useState(false);
  const [showUnsure, setShowUnsure] = useState(false);
  const columns = file.columns
    .map((c) => (c.header ? `"${c.header}"` : "the numbers column") + (file.columns.length > 1 ? ` (${c.sheet})` : ""))
    .join(", ");
  return (
    <div className="space-y-1.5 rounded-lg bg-app-surface-secondary px-3 py-2.5 text-sm">
      <p className="font-medium text-app-text">
        {formatNumber(file.contacts.length)} numbers ready
        <span className="font-normal text-app-text-muted"> · read from {columns}</span>
      </p>
      {file.codeAdded > 0 && (
        <p className="text-xs text-app-text-muted">
          Country code added to {formatNumber(file.codeAdded)} numbers:{" "}
          {file.addedBy.map(([code, n]) => `+${code} ${PhoneCountry.nameOf(code)} ${formatNumber(n)}`).join(" · ")}
        </p>
      )}
      {file.unsureCount > 0 && (
        <div className="text-xs text-app-text-muted">
          <button type="button" className="underline underline-offset-2" onClick={() => setShowUnsure((v) => !v)}>
            {formatNumber(file.unsureCount)} numbers could be from more than one country: check them
          </button>
          {showUnsure && (
            <ul className="mt-1 max-h-32 space-y-0.5 overflow-y-auto">
              {file.unsure.map((u) => (
                <li key={`${u.sheet}-${u.row}-${u.value}`}>
                  Row {u.row}: "{u.value}" → {u.phone}
                </li>
              ))}
              {file.unsureCount > file.unsure.length && <li>…and {formatNumber(file.unsureCount - file.unsure.length)} more</li>}
            </ul>
          )}
          <p className="mt-0.5">To be sure, add a Country column to the file, or pick one code above.</p>
        </div>
      )}
      {file.skippedCount > 0 && (
        <div className="text-xs text-amber-700 dark:text-amber-400">
          <button type="button" className="underline underline-offset-2" onClick={() => setShowSkipped((v) => !v)}>
            {formatNumber(file.skippedCount)} rows left out (not a phone number)
          </button>
          {showSkipped && (
            <ul className="mt-1 max-h-32 space-y-0.5 overflow-y-auto text-app-text-muted">
              {file.skipped.map((s) => (
                <li key={`${s.sheet}-${s.row}`}>
                  Row {s.row}
                  {file.columns.length > 1 ? ` (${s.sheet})` : ""}: "{s.value}"
                </li>
              ))}
              {file.skippedCount > file.skipped.length && <li>…and {formatNumber(file.skippedCount - file.skipped.length)} more</li>}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
