import { CheckCircle2, ClipboardPaste, Copy, Download, KeyRound, ListChecks, Plus, Trash2, TriangleAlert } from "lucide-react";
import { useMemo, useState } from "react";
import Button from "../../../components/ui/Button";
import Dialog from "../../../components/ui/Dialog";
import IconButton from "../../../components/ui/IconButton";
import { useToast } from "../../../context/ToastContext";
import { getApiErrorMessage } from "../../../redux/api/baseApi";
import { isAccessComplete, useAddViewersMutation } from "../../../redux/api/viewersApi";
import { parseViewerRows, VIEWER_LOGIN_ID_MAX, viewerLoginIdProblem, viewerNameFor } from "../../../utils/viewerRules";
import ViewerAccessPicker from "./ViewerAccessPicker";

const SIGN_IN_URL = "https://dashboard.eazotel.com";
const MIN_PASSWORD = 8;
// gian-new: at most 10 logins per client, and per "Add several"
const MAX_ROWS = 10;

// no 0/O, 1/l/I: passwords are read out over the phone
const ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789";
const makePassword = () =>
  Array.from(crypto.getRandomValues(new Uint32Array(12)), (n) => ALPHABET[n % ALPHABET.length]).join("");

const FIELDS = [
  { key: "loginId", label: "Login ID (email or name.hotel)", placeholder: "name@company.com", mono: true },
  { key: "name", label: "Name (optional)", placeholder: "Made from the login ID" },
  { key: "password", label: "Password (optional)", placeholder: "Left empty: one is made", mono: true },
];

let nextKey = 1;
const emptyRow = () => ({ key: nextKey++, loginId: "", name: "", password: "" });
const isBlank = (row) => !row.loginId.trim() && !row.name.trim() && !row.password;

// Make many view-only logins at once, e.g. the emails a client sent, one per line. The Login ID
// can be an email (name@company.com) or name.hotel. Everyone gets the same access. gian-new
// checks every row before making anything, so a typo never leaves half of them made.
const BulkAddViewersDialog = ({ open, onClose, properties, areas, room }) => {
  const { showToast } = useToast();
  const [addViewers, { isLoading }] = useAddViewersMutation();
  const [rows, setRows] = useState(() => [emptyRow(), emptyRow()]);
  const [problems, setProblems] = useState({}); // { [rowKey]: { field: message } }
  const [limit, setLimit] = useState(false);
  const [access, setAccess] = useState({ hids: null, areas: null });
  const [made, setMade] = useState([]); // [{ name, loginId, password }]
  const [pasteOpen, setPasteOpen] = useState(false);
  const [pasteText, setPasteText] = useState("");

  const filled = useMemo(() => rows.filter((r) => !isBlank(r)), [rows]);
  const maxRows = Math.min(MAX_ROWS, Math.max(0, room));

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
    const parsed = parseViewerRows(text);
    if (!parsed.length) return false;
    setRows((current) => {
      const start = startKey == null ? current.findIndex(isBlank) : current.findIndex((r) => r.key === startKey);
      const from = start < 0 ? current.length : start;
      const next = [...current];
      parsed.forEach((values, i) => {
        next[from + i] = { ...(next[from + i] || emptyRow()), ...values };
      });
      return next;
    });
    showToast({ message: `Filled ${parsed.length} row${parsed.length === 1 ? "" : "s"}`, type: "success" });
    return true;
  };

  // what the browser can tell before asking gian-new
  const localProblems = () => {
    const byRow = {};
    const seen = new Map();
    filled.forEach((r, i) => {
      const id = r.loginId.trim().toLowerCase();
      const issue = {};
      if (!id) issue.loginId = "Type a login ID";
      else if (viewerLoginIdProblem(id)) issue.loginId = viewerLoginIdProblem(id);
      else if (seen.has(id)) issue.loginId = `Same login ID as row ${seen.get(id) + 1}`;
      else seen.set(id, i);
      if (r.password && r.password.length < MIN_PASSWORD) issue.password = `At least ${MIN_PASSWORD} characters`;
      if (Object.keys(issue).length) byRow[r.key] = issue;
    });
    return byRow;
  };

  const submit = async (checkOnly) => {
    const local = localProblems();
    if (Object.keys(local).length) {
      setProblems(local);
      showToast({ message: `${Object.keys(local).length} row(s) need a fix. Nothing was made.`, type: "error" });
      return;
    }
    try {
      const result = await addViewers({
        viewers: filled.map((r) => ({
          loginId: r.loginId.trim().toLowerCase(),
          ...(r.name.trim() && { name: r.name.trim() }),
          ...(r.password && { password: r.password }),
        })),
        ...(limit && { access }),
        checkOnly,
      }).unwrap();

      const byRow = {};
      result.problems.forEach((p) => {
        const key = filled[p.row]?.key;
        const field = p.field === "access" ? "loginId" : p.field;
        byRow[key] = { ...byRow[key], [field]: p.message };
      });
      result.failed.forEach((f) => {
        const key = filled[f.row]?.key;
        byRow[key] = { ...byRow[key], loginId: f.message };
      });
      setProblems(byRow);

      if (result.rejected) {
        showToast({ message: `${Object.keys(byRow).length} row(s) need a fix. Nothing was made.`, type: "error" });
        return;
      }
      if (checkOnly) {
        showToast({ message: `All ${filled.length} rows look good`, type: "success" });
        return;
      }
      const createdKeys = new Set(result.created.map((c) => filled[c.row]?.key));
      setMade((current) => [
        ...current,
        ...result.created.map((c) => ({
          name: c.viewer.name,
          loginId: c.viewer.loginId,
          // a typed password is only in this browser; one made by gian-new is in the answer
          password: c.password || filled[c.row]?.password || "",
        })),
      ]);
      setRows((current) => {
        const left = current.filter((r) => !createdKeys.has(r.key) && !isBlank(r));
        return left.length ? left : [emptyRow()];
      });
      showToast({
        message: `Made ${result.created.length} view-only login${result.created.length === 1 ? "" : "s"}${
          result.failed.length ? `, ${result.failed.length} could not be made` : ""
        }`,
        type: result.failed.length ? "error" : "success",
      });
    } catch (error) {
      showToast({ message: getApiErrorMessage(error, "Could not make the logins."), type: "error" });
    }
  };

  const copyLogins = async () => {
    const lines = made.map((m) => `${m.name}\t${m.loginId}\t${m.password}`);
    await navigator.clipboard.writeText([`Sign in at ${SIGN_IN_URL}`, "Name\tLogin ID\tPassword", ...lines].join("\n"));
    showToast({ message: "Logins copied", type: "success" });
  };
  const downloadLogins = () => {
    const cell = (v) => `"${String(v).replace(/"/g, '""')}"`;
    const csv = ["Name,Login ID,Password,Sign in at", ...made.map((m) => [m.name, m.loginId, m.password, SIGN_IN_URL].map(cell).join(","))].join("\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
    Object.assign(document.createElement("a"), { href: url, download: "view-only-logins.csv" }).click();
    URL.revokeObjectURL(url);
  };

  const close = () => {
    if (isLoading) return;
    setRows([emptyRow(), emptyRow()]);
    setProblems({});
    setMade([]);
    setLimit(false);
    setAccess({ hids: null, areas: null });
    onClose();
  };

  const tooMany = filled.length > maxRows;

  return (
    <Dialog
      open={open}
      // Escape in the paste window closes only that window
      onClose={pasteOpen ? () => {} : close}
      size="xl"
      title="Make several view-only logins"
      description="One row per person. The Login ID can be their email (name@company.com) or a short ID such as spectra.yourhotel. Paste a list of emails, one per line, to fill the table. Every row is checked before anything is made."
    >
      <div className="space-y-4">
        <div className="flex flex-wrap items-center gap-2">
          <Button size="sm" variant="secondary" icon={ClipboardPaste} onClick={() => setPasteOpen(true)}>
            Paste emails
          </Button>
          <Button
            size="sm"
            variant="secondary"
            icon={KeyRound}
            onClick={() => setRows((current) => current.map((r) => (isBlank(r) || r.password ? r : { ...r, password: makePassword() })))}
          >
            Make missing passwords
          </Button>
          <span className={`ml-auto text-xs ${tooMany ? "text-red-500" : "text-app-text-muted"}`}>
            {filled.length} of {maxRows} {maxRows === 1 ? "login" : "logins"} left for this account
          </span>
        </div>

        <div className="max-h-[45vh] overflow-auto rounded-lg border border-app-border!">
          <table className="w-full text-sm">
            <thead className="sticky top-0 z-10 bg-app-surface-secondary text-left text-xs text-app-text-muted">
              <tr>
                <th className="w-10 px-3 py-2 text-center">#</th>
                {FIELDS.map((f) => (
                  <th key={f.key} className={`px-2 py-2 ${f.key === "loginId" ? "min-w-64" : "min-w-40"}`}>
                    {f.label}
                  </th>
                ))}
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
                            type="text"
                            value={row[f.key]}
                            placeholder={f.key === "name" && row.loginId.trim() ? viewerNameFor(row.loginId) : f.placeholder}
                            aria-label={`Row ${index + 1} ${f.label}`}
                            aria-invalid={Boolean(rowProblems[f.key])}
                            autoComplete="off"
                            spellCheck={false}
                            maxLength={f.key === "loginId" ? VIEWER_LOGIN_ID_MAX : f.key === "name" ? 60 : 100}
                            onChange={(e) =>
                              update(row.key, {
                                [f.key]: f.key === "loginId" ? e.target.value.replace(/\s+/g, "") : e.target.value,
                              })
                            }
                            onPaste={
                              f.key === "loginId"
                                ? (e) => {
                                    const text = e.clipboardData.getData("text");
                                    if (/[\t\n,;\s]/.test(text.trim()) && fillFrom(row.key, text)) e.preventDefault();
                                  }
                                : undefined
                            }
                            className={`h-8 w-full rounded-md border bg-transparent px-2 text-sm outline-none focus:border-primary! ${
                              rowProblems[f.key] ? "border-red-400!" : "border-transparent hover:border-app-border!"
                            } ${f.mono ? "font-mono" : ""}`}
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

        <Button size="sm" variant="ghost" icon={Plus} disabled={rows.length >= MAX_ROWS} onClick={() => setRows((c) => [...c, emptyRow()])}>
          Add a row
        </Button>

        <div className="space-y-3 rounded-xl bg-app-surface-secondary/50 p-3">
          <label className="flex cursor-pointer items-center gap-2 text-sm font-medium text-app-text">
            <input type="checkbox" className="size-4 accent-primary" checked={limit} onChange={(e) => setLimit(e.target.checked)} />
            Limit what they can see (same for everyone here)
          </label>
          {limit ? (
            <ViewerAccessPicker value={access} onChange={setAccess} properties={properties} areas={areas} />
          ) : (
            <p className="text-xs text-app-text-muted">Off: every property and area (except Team management).</p>
          )}
        </div>

        {made.length > 0 && (
          <div className="rounded-lg border border-emerald-300! bg-emerald-500/5 p-4">
            <div className="flex flex-wrap items-center gap-2">
              <CheckCircle2 size={18} className="text-emerald-600" />
              <p className="font-medium">
                {made.length} view-only {made.length === 1 ? "login" : "logins"} made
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
              Eazotel sends nothing to these emails. Copy or download the logins now and share them yourself: the passwords
              are not shown again after you close this window. They sign in at {SIGN_IN_URL}.
            </p>
            <ul className="mt-2 space-y-1 text-sm">
              {made.map((m) => (
                <li key={m.loginId} className="flex flex-wrap items-center gap-2">
                  <span className="font-medium">{m.name}</span>
                  <span className="font-mono text-app-text-muted">{m.loginId}</span>
                  <span className="ml-auto font-mono">{m.password}</span>
                </li>
              ))}
            </ul>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-end gap-2 border-t border-app-border! pt-4">
          {made.length > 0 && filled.length === 0 ? (
            <Button onClick={close}>Done</Button>
          ) : (
            <>
              <Button variant="secondary" icon={ListChecks} disabled={!filled.length || isLoading} onClick={() => submit(true)}>
                Check rows
              </Button>
              <Button
                disabled={!filled.length || tooMany || (limit && !isAccessComplete(access))}
                loading={isLoading}
                onClick={() => submit(false)}
              >
                Make {filled.length || ""} {filled.length === 1 ? "login" : "logins"}
              </Button>
            </>
          )}
        </div>
      </div>

      <Dialog
        open={pasteOpen}
        onClose={() => setPasteOpen(false)}
        title="Paste emails"
        description="One person per line: their email (or name.hotel), and if you like a name and a password after a comma. Copy the cells from Excel or Google Sheets, or paste the list as it came."
      >
        <textarea
          autoFocus
          rows={8}
          value={pasteText}
          onChange={(e) => setPasteText(e.target.value)}
          placeholder={"ashoo.bhatnaggar@spectrahospitality.com\nnavneet.nagpal@spectrahospitality.com"}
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
              } else showToast({ message: "No login IDs found in that text", type: "error" });
            }}
          >
            Fill the table
          </Button>
        </div>
      </Dialog>
    </Dialog>
  );
};

export default BulkAddViewersDialog;
