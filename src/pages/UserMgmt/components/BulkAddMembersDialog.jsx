import {
  CheckCircle2,
  ClipboardPaste,
  Copy,
  Download,
  KeyRound,
  ListChecks,
  Plus,
  ShieldCheck,
  Trash2,
  TriangleAlert,
} from "lucide-react";
import { useMemo, useState } from "react";
import Badge from "../../../components/ui/Badge";
import Button from "../../../components/ui/Button";
import Dialog from "../../../components/ui/Dialog";
import IconButton from "../../../components/ui/IconButton";
import { useToast } from "../../../context/ToastContext";
import { getApiErrorMessage } from "../../../redux/api/baseApi";
import { useAddTeamMembersMutation, useGetTeamAddOptionsQuery } from "../../../redux/api/teamApi";
import { useGetTeamPageQuery } from "../../../redux/api/usersApi";
import ChoiceMark from "../../../components/ui/ChoiceMark";

// no 0/O, 1/l/I: passwords are read out over the phone
const ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789";
const makePassword = () =>
  Array.from(crypto.getRandomValues(new Uint32Array(10)), (n) => ALPHABET[n % ALPHABET.length]).join("");

const FIELDS = [
  { key: "name", label: "Full name", placeholder: "Riya Sharma", type: "text" },
  { key: "email", label: "Login email", placeholder: "riya@hotel.com", type: "email" },
  { key: "phone", label: "Phone (WhatsApp)", placeholder: "+91 98765 43210", type: "tel" },
  { key: "password", label: "Password", placeholder: "8+ characters", type: "text" },
];

let nextKey = 1;
const copyLocations = (locations) => locations.map((l) => ({ hid: l.hid, areas: [...l.areas] }));
const emptyRow = (locations) => ({
  key: nextKey++,
  name: "",
  email: "",
  phone: "",
  password: "",
  locations: copyLocations(locations),
});
const isBlank = (row) => !row.name.trim() && !row.email.trim() && !row.phone.trim() && !row.password;

// Rows copied from Excel / Google Sheets (tabs) or typed with commas: name, email, phone, password.
const parseRows = (text) =>
  text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => (line.includes("\t") ? line.split("\t") : line.split(",")).map((c) => c.trim()))
    .filter((cells) => !cells.some((c) => /^(name|full name|e-?mail|phone|password)$/i.test(c)))
    .map((cells) => {
      const emailAt = cells.findIndex((c) => c.includes("@"));
      const email = emailAt >= 0 ? cells[emailAt] : "";
      const rest = cells.filter((_, i) => i !== emailAt);
      const phoneAt = rest.findIndex((c) => /^[+\d][\d\s\-().]{7,}$/.test(c));
      const phone = phoneAt >= 0 ? rest[phoneAt] : "";
      const left = rest.filter((_, i) => i !== phoneAt);
      return { name: left[0] || "", email, phone, password: left[1] || "" };
    });

// the saved flags are "on" as true or "true"
const isOn = (v) => v === true || v === "true";

// An existing member's access as { hid, areas }: an area counts when any of its flags is on.
// Only properties and areas this user may give are kept.
const accessOf = (user, options) => {
  const hids = new Set(options.properties.map((p) => String(p.hid)));
  return (user.assigned_location || [])
    .filter((l) => hids.has(String(l?.hid)))
    .map((l) => ({
      hid: String(l.hid),
      areas: options.areas.filter((a) => (a.keys || []).some((k) => isOn(l.accessScope?.[k]))).map((a) => a.id),
    }))
    .filter((l) => l.areas.length > 0);
};

// The properties a member may open and what they may use in each. Areas show as chips.
// copyFrom: existing members; picking one copies their access ("inherit").
const AccessPicker = ({ options, value, onChange, copyFrom = [] }) => (
  <div className="space-y-2">
    {copyFrom.length > 0 && (
      <label className="flex flex-wrap items-center gap-2 rounded-lg border border-dashed border-app-border! bg-app-surface-secondary px-3 py-2 text-sm">
        <span className="font-medium">Copy access from</span>
        <select
          value=""
          onChange={(e) => {
            const source = copyFrom.find((s) => s.id === e.target.value);
            if (source) onChange(source.locations.map((l) => ({ hid: l.hid, areas: [...l.areas] })));
          }}
          className="h-8 min-w-48 flex-1 rounded-md border border-app-border! bg-app-surface px-2 text-sm outline-none focus:border-primary!"
        >
          <option value="">An existing team member...</option>
          {copyFrom.map((s) => (
            <option key={s.id} value={s.id}>
              {s.label}
            </option>
          ))}
        </select>
      </label>
    )}
    {options.properties.map((property) => {
      const location = value.find((l) => l.hid === property.hid);
      return (
        <div
          key={property.hid}
          className={`rounded-lg border p-3 ${location ? "border-primary/40! bg-primary/5" : "border-app-border!"}`}
        >
          <label className="flex cursor-pointer items-center gap-2 text-sm font-medium">
            <input
              type="checkbox"
              className="size-4 accent-primary"
              checked={Boolean(location)}
              onChange={(e) =>
                onChange(
                  e.target.checked
                    ? [...value, { hid: property.hid, areas: [] }]
                    : value.filter((l) => l.hid !== property.hid),
                )
              }
            />
            {property.name || `Property ${property.hid}`}
          </label>
          {location && (
            <div className="mt-2 flex flex-wrap gap-1.5 pl-6">
              {options.areas.map((area) => {
                const on = location.areas.includes(area.id);
                return (
                  <button
                    key={area.id}
                    type="button"
                    aria-pressed={on}
                    onClick={() =>
                      onChange(
                        value.map((l) =>
                          l.hid === property.hid
                            ? { ...l, areas: on ? l.areas.filter((a) => a !== area.id) : [...l.areas, area.id] }
                            : l,
                        ),
                      )
                    }
                    className={`inline-flex items-center gap-1.5 rounded-full border py-1 pl-1.5 pr-2.5 text-xs font-medium ${
                      on ? "border-primary! bg-primary text-white" : "border-app-border! text-app-text-muted hover:text-app-text"
                    }`}
                  >
                    <ChoiceMark checked={on} type="checkbox" size="sm" />
                    {area.label}
                  </button>
                );
              })}
            </div>
          )}
        </div>
      );
    })}
  </div>
);

const summary = (locations, options) => {
  if (!locations.length) return "Choose properties";
  const label = Object.fromEntries(options.areas.map((a) => [a.id, a.label]));
  return locations
    .map((l) => {
      const name = options.properties.find((p) => p.hid === l.hid)?.name || l.hid;
      return `${name}: ${l.areas.map((a) => label[a] || a).join(", ") || "nothing"}`;
    })
    .join(" · ");
};

// Add many team members at once, like filling a sheet: type rows or paste them from
// Excel / Google Sheets. One "Same access for everyone" sets properties and areas for all rows.
// gian-new checks every row before saving anything, so a typo never leaves half a team.
const BulkAddMembersDialog = ({ open, onClose }) => {
  const { showToast } = useToast();
  const options = useGetTeamAddOptionsQuery(undefined, { skip: !open });
  // copying access from someone needs their access: the team page list, not the names list
  const teamPage = useGetTeamPageQuery(undefined, { skip: !open });
  const teamUsers = { data: teamPage.data?.users };
  const [addMembers, { isLoading }] = useAddTeamMembersMutation();

  const [template, setTemplate] = useState([]);
  const [rows, setRows] = useState(() => [emptyRow([]), emptyRow([]), emptyRow([])]);
  const [problems, setProblems] = useState({}); // { [rowKey]: { field: message } }
  const [sendWelcome, setSendWelcome] = useState(true);
  const [added, setAdded] = useState([]);
  const [accessFor, setAccessFor] = useState(null); // row key | "all"
  const [draftAccess, setDraftAccess] = useState([]);
  const [pasteOpen, setPasteOpen] = useState(false);
  const [pasteText, setPasteText] = useState("");

  const filled = useMemo(() => rows.filter((r) => !isBlank(r)), [rows]);
  const opts = options.data;
  // team members (not admins) whose access can be copied
  const copyFrom = useMemo(
    () =>
      opts
        ? (teamUsers.data || [])
            .filter((u) => !isOn(u.isAdmin))
            .map((u) => ({
              id: String(u._id?.$oid || u._id || u.emailId),
              label: u.displayName || u.userName || u.emailId,
              locations: accessOf(u, opts),
            }))
            .filter((s) => s.locations.length > 0)
        : [],
    [teamUsers.data, opts],
  );

  const update = (key, patch) => {
    setRows((current) => current.map((r) => (r.key === key ? { ...r, ...patch } : r)));
    setProblems((current) => {
      if (!current[key]) return current;
      const left = { ...current[key] };
      Object.keys(patch).forEach((f) => delete left[f]);
      return { ...current, [key]: left };
    });
  };

  const fillFrom = (startKey, text) => {
    const parsed = parseRows(text);
    if (!parsed.length) return false;
    setRows((current) => {
      const start = startKey == null ? current.findIndex(isBlank) : current.findIndex((r) => r.key === startKey);
      const from = start < 0 ? current.length : start;
      const next = [...current];
      parsed.forEach((values, i) => {
        const base = next[from + i] || emptyRow(template);
        next[from + i] = { ...base, ...values, password: values.password || base.password };
      });
      return next;
    });
    showToast({ message: `Filled ${parsed.length} row${parsed.length === 1 ? "" : "s"}`, type: "success" });
    return true;
  };

  const openAccess = (target) => {
    setAccessFor(target);
    setDraftAccess(copyLocations(target === "all" ? template : rows.find((r) => r.key === target)?.locations || []));
  };

  const saveAccess = () => {
    if (accessFor === "all") {
      setTemplate(copyLocations(draftAccess));
      setRows((current) => current.map((r) => ({ ...r, locations: copyLocations(draftAccess) })));
    } else update(accessFor, { locations: copyLocations(draftAccess) });
    setAccessFor(null);
  };

  const submit = async (checkOnly) => {
    try {
      const result = await addMembers({
        rows: filled.map(({ name, email, phone, password, locations }) => ({ name, email, phone, password, locations })),
        sendWelcome,
        checkOnly,
      }).unwrap();

      const byRow = {};
      result.problems.forEach((p) => {
        const key = filled[p.row]?.key;
        byRow[key] = { ...byRow[key], [p.field]: p.message };
      });
      result.failed.forEach((f) => {
        const key = filled[f.row]?.key;
        byRow[key] = { ...byRow[key], email: f.message };
      });
      setProblems(byRow);

      if (result.rejected) {
        showToast({ message: `${Object.keys(byRow).length} row(s) need a fix. Nothing was saved.`, type: "error" });
        return;
      }
      if (checkOnly) {
        showToast({ message: `All ${filled.length} rows look good`, type: "success" });
        return;
      }
      const createdKeys = new Set(result.created.map((c) => filled[c.row]?.key));
      setAdded((current) => [
        ...current,
        ...result.created.map((c) => ({ ...filled[c.row], email: c.email, welcomeEmail: c.welcomeEmail })),
      ]);
      setRows((current) => {
        const left = current.filter((r) => !createdKeys.has(r.key) && !isBlank(r));
        return left.length ? left : [emptyRow(template)];
      });
      showToast({
        message: `Added ${result.created.length} ${result.created.length === 1 ? "person" : "people"}${
          result.failed.length ? `, ${result.failed.length} could not be saved` : ""
        }`,
        type: result.failed.length ? "error" : "success",
      });
    } catch (error) {
      showToast({ message: getApiErrorMessage(error, "Could not add the team members."), type: "error" });
    }
  };

  const logins = added.map((a) => [a.name, a.email, a.password]);
  const copyLogins = async () => {
    await navigator.clipboard.writeText(["Name\tEmail\tPassword", ...logins.map((l) => l.join("\t"))].join("\n"));
    showToast({ message: "Logins copied", type: "success" });
  };
  const downloadLogins = () => {
    const csv = ["Name,Email,Password", ...logins.map((l) => l.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(","))].join("\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
    Object.assign(document.createElement("a"), { href: url, download: "team-logins.csv" }).click();
    URL.revokeObjectURL(url);
  };

  const close = () => {
    if (isLoading) return;
    setRows([emptyRow([]), emptyRow([]), emptyRow([])]);
    setTemplate([]);
    setProblems({});
    setAdded([]);
    onClose();
  };

  return (
    <Dialog
      open={open}
      // Escape in the access or paste window closes only that window, never the table
      onClose={accessFor !== null || pasteOpen ? () => {} : close}
      size="xl"
      title="Add several team members"
      description="Type one row per person, or copy rows from Excel or Google Sheets and paste them into a name cell (name, email, phone, password). Every row is checked before anything is saved."
    >
      {options.isLoading && <p className="py-10 text-center text-sm text-app-text-muted">Loading...</p>}
      {options.isError && (
        <p className="py-10 text-center text-sm text-red-500">
          {getApiErrorMessage(options.error, "Could not load the properties you can give access to.")}
        </p>
      )}
      {opts && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            <Button size="sm" variant="secondary" icon={ShieldCheck} onClick={() => openAccess("all")}>
              Same access for everyone
            </Button>
            <Button size="sm" variant="secondary" icon={ClipboardPaste} onClick={() => setPasteOpen(true)}>
              Paste rows
            </Button>
            <Button
              size="sm"
              variant="secondary"
              icon={KeyRound}
              onClick={() =>
                setRows((current) => current.map((r) => (isBlank(r) || r.password ? r : { ...r, password: makePassword() })))
              }
            >
              Make missing passwords
            </Button>
            <span className="ml-auto text-xs text-app-text-muted">
              {filled.length} of {opts.maxRows} people
            </span>
          </div>

          <div className="max-h-[50vh] overflow-auto rounded-lg border border-app-border!">
            <table className="w-full text-sm">
              <thead className="sticky top-0 z-10 bg-app-surface-secondary text-left text-xs text-app-text-muted">
                <tr>
                  <th className="w-10 px-3 py-2 text-center">#</th>
                  {FIELDS.map((f) => (
                    <th key={f.key} className="min-w-40 px-2 py-2">
                      {f.label}
                    </th>
                  ))}
                  <th className="min-w-56 px-2 py-2">Properties and access</th>
                  <th className="w-10" />
                </tr>
              </thead>
              <tbody>
                {rows.map((row, index) => {
                  const rowProblems = problems[row.key] || {};
                  const hasIssue = Object.values(rowProblems).some(Boolean);
                  return (
                    <tr key={row.key} className={`border-t border-app-border! align-top ${hasIssue ? "bg-red-500/5" : ""}`}>
                      <td className="px-3 py-2 text-center text-xs text-app-text-muted">
                        {hasIssue ? <TriangleAlert size={14} className="mx-auto text-red-500" /> : index + 1}
                      </td>
                      {FIELDS.map((f) => (
                        <td key={f.key} className="px-1.5 py-1.5">
                          <div className="flex gap-1">
                            <input
                              type={f.type}
                              value={row[f.key]}
                              placeholder={f.placeholder}
                              aria-label={`Row ${index + 1} ${f.label}`}
                              aria-invalid={Boolean(rowProblems[f.key])}
                              autoComplete="off"
                              onChange={(e) => update(row.key, { [f.key]: e.target.value })}
                              onPaste={
                                f.key === "name" || f.key === "email"
                                  ? (e) => {
                                      const text = e.clipboardData.getData("text");
                                      if (/[\t\n]/.test(text.trim()) && fillFrom(row.key, text)) e.preventDefault();
                                    }
                                  : undefined
                              }
                              className={`h-8 w-full rounded-md border bg-transparent px-2 text-sm outline-none focus:border-primary! ${
                                rowProblems[f.key] ? "border-red-400!" : "border-transparent hover:border-app-border!"
                              } ${f.key === "password" ? "font-mono" : ""}`}
                            />
                            {f.key === "password" && (
                              <IconButton
                                icon={KeyRound}
                                label={`Make a password for row ${index + 1}`}
                                onClick={() => update(row.key, { password: makePassword() })}
                              />
                            )}
                          </div>
                          {rowProblems[f.key] && <p className="px-2 pt-1 text-xs text-red-500">{rowProblems[f.key]}</p>}
                        </td>
                      ))}
                      <td className="px-1.5 py-1.5">
                        <button
                          type="button"
                          onClick={() => openAccess(row.key)}
                          title={summary(row.locations, opts)}
                          className={`flex h-8 w-full items-center gap-1.5 truncate rounded-md border px-2 text-left text-xs ${
                            rowProblems.locations ? "border-red-400!" : "border-app-border!"
                          }`}
                        >
                          <ShieldCheck size={13} className="shrink-0 text-app-text-muted" />
                          <span className="truncate">{summary(row.locations, opts)}</span>
                        </button>
                        {rowProblems.locations && <p className="px-2 pt-1 text-xs text-red-500">{rowProblems.locations}</p>}
                      </td>
                      <td className="px-1 py-1.5">
                        <IconButton
                          icon={Trash2}
                          label={`Remove row ${index + 1}`}
                          tone="danger"
                          disabled={rows.length === 1}
                          onClick={() => setRows((current) => current.filter((r) => r.key !== row.key))}
                        />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <div className="flex gap-2">
            <Button size="sm" variant="ghost" icon={Plus} onClick={() => setRows((c) => [...c, emptyRow(template)])}>
              Add a row
            </Button>
            <Button
              size="sm"
              variant="ghost"
              icon={Plus}
              onClick={() => setRows((c) => [...c, ...Array.from({ length: 5 }, () => emptyRow(template))])}
            >
              5 rows
            </Button>
          </div>

          {added.length > 0 && (
            <div className="rounded-lg border border-emerald-300! bg-emerald-500/5 p-4">
              <div className="flex flex-wrap items-center gap-2">
                <CheckCircle2 size={18} className="text-emerald-600" />
                <p className="font-medium">
                  {added.length} {added.length === 1 ? "person" : "people"} added
                </p>
                <div className="ml-auto flex gap-2">
                  <Button size="sm" variant="secondary" icon={Copy} onClick={copyLogins}>
                    Copy logins
                  </Button>
                  <Button size="sm" variant="secondary" icon={Download} onClick={downloadLogins}>
                    Download CSV
                  </Button>
                </div>
              </div>
              <p className="mt-1 text-xs text-app-text-muted">
                The sign-in email never holds the password. Copy or download the logins now and share the passwords: they
                are not shown again after you close this window.
              </p>
              <ul className="mt-2 space-y-1 text-sm">
                {added.map((a) => (
                  <li key={a.email} className="flex flex-wrap items-center gap-2">
                    <span className="font-medium">{a.name}</span>
                    <span className="text-app-text-muted">{a.email}</span>
                    <Badge tone={a.welcomeEmail === "queued" ? "green" : "gray"} className="ml-auto">
                      {a.welcomeEmail === "queued" ? "Sign-in email on its way" : a.welcomeEmail === "off" ? "No email" : a.welcomeEmail}
                    </Badge>
                  </li>
                ))}
              </ul>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-app-border! pt-4">
            <label className="flex items-start gap-2 text-sm">
              <input
                type="checkbox"
                className="mt-0.5 size-4 accent-primary"
                checked={sendWelcome}
                onChange={(e) => setSendWelcome(e.target.checked)}
              />
              <span>
                Email each person that their account is ready
                <span className="block text-xs text-app-text-muted">Sign-in link and login email only, never the password.</span>
              </span>
            </label>
            <div className="flex gap-2">
              {added.length > 0 && filled.length === 0 ? (
                <Button onClick={close}>Done</Button>
              ) : (
                <>
                  <Button variant="secondary" icon={ListChecks} disabled={!filled.length || isLoading} onClick={() => submit(true)}>
                    Check rows
                  </Button>
                  <Button disabled={!filled.length || filled.length > opts.maxRows} loading={isLoading} onClick={() => submit(false)}>
                    Add {filled.length || ""} {filled.length === 1 ? "person" : "people"}
                  </Button>
                </>
              )}
            </div>
          </div>
        </div>
      )}

      {opts && (
        <Dialog
          open={accessFor !== null}
          onClose={() => setAccessFor(null)}
          size="lg"
          title={accessFor === "all" ? "Same access for everyone" : "Properties and access"}
          description={
            accessFor === "all"
              ? "Replaces the access of every row; new rows start with it. You can still change single rows."
              : "The properties this person works on and what they can use in each."
          }
        >
          <AccessPicker options={opts} value={draftAccess} onChange={setDraftAccess} copyFrom={copyFrom} />
          <div className="mt-4 flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setAccessFor(null)}>
              Cancel
            </Button>
            <Button disabled={!draftAccess.length || draftAccess.some((l) => !l.areas.length)} onClick={saveAccess}>
              {accessFor === "all" ? "Apply to every row" : "Save access"}
            </Button>
          </div>
        </Dialog>
      )}

      <Dialog
        open={pasteOpen}
        onClose={() => setPasteOpen(false)}
        title="Paste rows"
        description="One person per line: name, email, phone and (optional) password. Copy the cells from Excel or Google Sheets, or type them with commas."
      >
        <textarea
          autoFocus
          rows={8}
          value={pasteText}
          onChange={(e) => setPasteText(e.target.value)}
          placeholder={"Riya Sharma, riya@hotel.com, +91 98765 43210\nAman Verma, aman@hotel.com, 9876501234"}
          className="w-full rounded-lg border border-app-border! bg-transparent p-2 font-mono text-xs outline-none focus:border-primary!"
        />
        <div className="mt-3 flex justify-end gap-2">
          <Button variant="secondary" onClick={() => setPasteOpen(false)}>
            Cancel
          </Button>
          <Button
            disabled={!pasteText.trim()}
            onClick={() => {
              if (fillFrom(null, pasteText)) {
                setPasteText("");
                setPasteOpen(false);
              } else showToast({ message: "No rows found in that text", type: "error" });
            }}
          >
            Fill the table
          </Button>
        </div>
      </Dialog>
    </Dialog>
  );
};

export default BulkAddMembersDialog;
