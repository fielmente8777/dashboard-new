import { Check, Copy, Eye, KeyRound, ListPlus, Plus, SlidersHorizontal, Trash2 } from "lucide-react";
import { useState } from "react";
import Badge from "../../../components/ui/Badge";
import Button from "../../../components/ui/Button";
import Card from "../../../components/ui/Card";
import DataTable from "../../../components/ui/DataTable";
import Dialog from "../../../components/ui/Dialog";
import { Field, Input } from "../../../components/ui/Field";
import Icon from "../../../components/ui/Icon";
import IconButton from "../../../components/ui/IconButton";
import Segmented from "../../../components/ui/Segmented";
import { ErrorState } from "../../../components/ui/States";
import Switch from "../../../components/ui/Switch";
import { useConfirm } from "../../../context/ConfirmContext";
import { useApiAction } from "../../../hooks/useApiAction";
import {
  describeViewerAccess,
  isAccessComplete,
  useCreateViewerMutation,
  useGetViewersQuery,
  useLazySuggestViewerLoginIdQuery,
  useRemoveViewerMutation,
  useResetViewerPasswordMutation,
  useUpdateViewerMutation,
} from "../../../redux/api/viewersApi";
import { formatDateTime, timeAgo } from "../../../utils/formateDate";
import { VIEWER_LOGIN_ID_MAX, viewerLoginIdProblem, viewerNameFor } from "../../../utils/viewerRules";
import BulkAddViewersDialog from "./BulkAddViewersDialog";
import ViewerAccessPicker from "./ViewerAccessPicker";

// gian-new: at most 10 view-only logins per client
const MAX_VIEWERS = 10;

const SIGN_IN_URL = "https://dashboard.eazotel.com";
const MIN_PASSWORD = 8;
const PASSWORD_MODES = [
  { value: "auto", label: "Make one for me" },
  { value: "typed", label: "I'll type one" },
];

const CopyText = ({ text, label }) => {
  const [copied, setCopied] = useState(false);
  return (
    <IconButton
      icon={copied ? Check : Copy}
      label={copied ? "Copied" : label}
      tone={copied ? "success" : "default"}
      onClick={() =>
        navigator.clipboard?.writeText(text).then(() => {
          setCopied(true);
          setTimeout(() => setCopied(false), 1500);
        }, () => {})
      }
    />
  );
};

// "Make one for me" or a typed password (8+ characters). value = { mode, password }.
const PasswordChoice = ({ value, onChange }) => (
  <div className="space-y-2">
    <Segmented
      label="Password"
      options={PASSWORD_MODES}
      value={value.mode}
      onChange={(mode) => onChange({ ...value, mode })}
    />
    {value.mode === "typed" ? (
      <Field
        label="Password"
        hint={`At least ${MIN_PASSWORD} characters. Share it with them yourself.`}
        error={value.password && value.password.length < MIN_PASSWORD ? `At least ${MIN_PASSWORD} characters` : ""}
      >
        <Input
          type="text"
          autoComplete="new-password"
          spellCheck={false}
          value={value.password}
          maxLength={100}
          onChange={(e) => onChange({ ...value, password: e.target.value })}
        />
      </Field>
    ) : (
      <p className="text-xs text-app-text-muted">A strong password is made and shown once, to copy.</p>
    )}
  </div>
);

const passwordReady = (choice) => choice.mode === "auto" || choice.password.length >= MIN_PASSWORD;
const typedPassword = (choice) => (choice.mode === "typed" ? choice.password : undefined);

// The details to share. `password` only when the server made it (a typed one is already known).
const CredentialsDialog = ({ result, onClose }) => {
  if (!result) return null;
  const { viewer, password } = result;
  const rows = [["Login ID", viewer.loginId], ...(password ? [["Password", password]] : [])];
  const message = `View-only access to the Eazotel dashboard\nSign in: ${SIGN_IN_URL}\nLogin ID: ${viewer.loginId}${password ? `\nPassword: ${password}` : ""}`;
  return (
    <Dialog
      open
      title="Share these sign-in details"
      description={
        password
          ? "The password is shown only now. Copy it before closing; you can always change it."
          : "Share the Login ID with the password you typed."
      }
      onClose={onClose}
      footer={<Button onClick={onClose}>Done</Button>}
    >
      <dl className="space-y-3">
        {rows.map(([label, value]) => (
          <div key={label} className="flex items-center gap-2 rounded-lg bg-app-surface-secondary/60 px-3 py-2">
            <div className="min-w-0 flex-1">
              <dt className="text-xs text-app-text-muted">{label}</dt>
              <dd className="truncate font-mono text-sm font-semibold text-app-text">{value}</dd>
            </div>
            <CopyText text={value} label={`Copy ${label.toLowerCase()}`} />
          </div>
        ))}
      </dl>
      <div className="mt-4 flex items-center justify-between gap-2 rounded-lg border border-app-border! px-3 py-2 text-xs text-app-text-muted">
        <span>They sign in at {SIGN_IN_URL}, typing the Login ID in the email box. Eazotel sends nothing to it.</span>
        <CopyText text={message} label="Copy all details" />
      </div>
    </Dialog>
  );
};

const CreateViewerDialog = ({ open, onClose, onCreated, properties, areas }) => {
  const run = useApiAction();
  const [name, setName] = useState("");
  const [loginId, setLoginId] = useState("");
  const [password, setPassword] = useState({ mode: "auto", password: "" });
  const [limit, setLimit] = useState(false);
  const [access, setAccess] = useState({ hids: null, areas: null });
  const [suggest, suggestion] = useLazySuggestViewerLoginIdQuery();
  const [createViewer, { isLoading }] = useCreateViewerMutation();

  const close = () => {
    setName("");
    setLoginId("");
    setPassword({ mode: "auto", password: "" });
    setLimit(false);
    setAccess({ hids: null, areas: null });
    onClose();
  };

  // a Login ID typed by hand (an email or name.hotel); the suggestion is used when none is typed
  const idProblem = loginId.trim() ? viewerLoginIdProblem(loginId) : null;
  const ready =
    (name.trim().length >= 2 || (loginId.trim() && !idProblem)) &&
    !idProblem &&
    passwordReady(password) &&
    (!limit || isAccessComplete(access));

  const submit = async () => {
    const body = {
      ...(name.trim() && { name: name.trim() }),
      ...(loginId.trim() && { loginId: loginId.trim() }),
      ...(typedPassword(password) && { password: typedPassword(password) }),
      ...(limit && { access }),
    };
    const result = await run(createViewer(body), { error: "Could not make the login." });
    if (result?.viewer) {
      close();
      onCreated(result);
    }
  };

  return (
    <Dialog
      open={open}
      size="lg"
      title="Make a view-only login"
      description="For someone outside the hotel, such as your agency. They can look and export leads with your code, change nothing, and get no notifications."
      onClose={close}
      footer={
        <>
          <Button variant="secondary" onClick={close}>
            Cancel
          </Button>
          <Button loading={isLoading} disabled={!ready} onClick={submit}>
            Make login
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Who will use it" hint="A company or person. Left empty, made from the Login ID.">
            <Input
              value={name}
              maxLength={60}
              placeholder={loginId.trim() ? viewerNameFor(loginId) : "Spectra"}
              onChange={(e) => setName(e.target.value)}
              onBlur={() => name.trim().length >= 2 && !loginId && suggest(name.trim())}
            />
          </Field>
          <Field
            label="Login ID"
            hint="Their email (name@company.com) or two words joined by a dot. Left empty, one is made."
            error={idProblem || ""}
          >
            <Input
              value={loginId || suggestion.data || ""}
              maxLength={VIEWER_LOGIN_ID_MAX}
              placeholder="name@company.com"
              onChange={(e) => setLoginId(e.target.value.toLowerCase().replace(/\s+/g, ""))}
            />
          </Field>
        </div>
        <PasswordChoice value={password} onChange={setPassword} />
        <div className="space-y-3 rounded-xl bg-app-surface-secondary/50 p-3">
          <label className="flex cursor-pointer items-center gap-2 text-sm font-medium text-app-text">
            <input type="checkbox" className="size-4 accent-primary" checked={limit} onChange={(e) => setLimit(e.target.checked)} />
            Limit what they can see
          </label>
          {limit ? (
            <ViewerAccessPicker value={access} onChange={setAccess} properties={properties} areas={areas} />
          ) : (
            <p className="text-xs text-app-text-muted">Off: every property and area (except Team management).</p>
          )}
        </div>
      </div>
    </Dialog>
  );
};

const AccessDialog = ({ viewer, properties, areas, onClose }) => {
  const run = useApiAction();
  const [access, setAccess] = useState(viewer?.access || { hids: null, areas: null });
  const [updateViewer, { isLoading }] = useUpdateViewerMutation();
  if (!viewer) return null;
  const save = async () => {
    const done = await run(updateViewer({ id: viewer.id, access }), {
      success: `Saved. ${viewer.loginId} sees only this from now on.`,
      error: "Could not change the access.",
    });
    if (done) onClose();
  };
  return (
    <Dialog
      open
      size="lg"
      title={`What ${viewer.name} can see`}
      description={`${viewer.loginId} is signed out when you save, and sees only this at the next sign-in.`}
      onClose={onClose}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button loading={isLoading} disabled={!isAccessComplete(access)} onClick={save}>
            Save access
          </Button>
        </>
      }
    >
      <ViewerAccessPicker value={access} onChange={setAccess} properties={properties} areas={areas} />
    </Dialog>
  );
};

const PasswordDialog = ({ viewer, onClose, onDone }) => {
  const run = useApiAction();
  const [choice, setChoice] = useState({ mode: "auto", password: "" });
  const [resetPassword, { isLoading }] = useResetViewerPasswordMutation();
  if (!viewer) return null;
  const save = async () => {
    const result = await run(resetPassword({ id: viewer.id, password: typedPassword(choice) }), {
      success: typedPassword(choice) ? "Password changed" : undefined,
      error: "Could not change the password.",
    });
    if (result?.viewer) {
      onClose();
      if (result.password) onDone(result);
    }
  };
  return (
    <Dialog
      open
      title={`Change the password of ${viewer.loginId}`}
      description="The current password stops working at once, and anyone signed in with it is signed out."
      onClose={onClose}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button loading={isLoading} disabled={!passwordReady(choice)} onClick={save}>
            Change password
          </Button>
        </>
      }
    >
      <PasswordChoice value={choice} onChange={setChoice} />
    </Dialog>
  );
};

// The account's view-only logins: make, change password, choose what they see, on/off,
// remove. Owners and admins only.
const ViewerLogins = () => {
  const run = useApiAction();
  const { confirm } = useConfirm();
  const page = useGetViewersQuery();
  const [dialog, setDialog] = useState(null); // { kind: "create" | "bulk" | "access" | "password", viewer? }
  const [shown, setShown] = useState(null); // { viewer, password } to share
  const [updateViewer] = useUpdateViewerMutation();
  const [removeViewer] = useRemoveViewerMutation();
  const { properties = [], areas = [], viewers = [] } = page.data || {};

  const remove = async (viewer) => {
    const ok = await confirm(`Remove ${viewer.loginId}? They can no longer sign in.`, { title: "Remove view-only login" });
    if (ok) await run(removeViewer(viewer.id), { success: "Login removed", error: "Could not remove the login." });
  };

  const columns = [
    {
      key: "who",
      header: "Login",
      render: (v) => (
        <span className="block leading-tight">
          <span className="block font-medium text-app-text">{v.name}</span>
          <span className="font-mono text-xs text-app-text-muted">{v.loginId}</span>
        </span>
      ),
    },
    {
      key: "access",
      header: "Can see",
      render: (v) => {
        const { where, what } = describeViewerAccess(v.access, properties, areas);
        return (
          <span className="block max-w-72 leading-tight" title={`${where} · ${what}`}>
            <span className="block truncate text-app-text">{where}</span>
            <span className="block truncate text-xs text-app-text-muted">{what}</span>
          </span>
        );
      },
    },
    {
      key: "status",
      header: "Status",
      render: (v) => <Badge tone={v.enabled ? "green" : "gray"}>{v.enabled ? "On" : "Off"}</Badge>,
    },
    {
      key: "last",
      header: "Last sign-in",
      className: "whitespace-nowrap",
      render: (v) => (v.lastLoginAt ? <span title={formatDateTime(v.lastLoginAt)}>{timeAgo(v.lastLoginAt)}</span> : "Never"),
    },
    {
      key: "actions",
      header: "",
      className: "w-px whitespace-nowrap",
      render: (v) => (
        <span className="flex items-center justify-end gap-1">
          <Switch
            checked={v.enabled}
            label={v.enabled ? "Switch off" : "Switch on"}
            onChange={(enabled) =>
              run(updateViewer({ id: v.id, enabled }), {
                success: enabled ? "Login switched on" : "Login switched off",
                error: "Could not change the login.",
              })
            }
          />
          <IconButton icon={SlidersHorizontal} label="What they can see" onClick={() => setDialog({ kind: "access", viewer: v })} />
          <IconButton icon={KeyRound} label="Change password" onClick={() => setDialog({ kind: "password", viewer: v })} />
          <IconButton icon={Trash2} label="Remove" tone="danger" onClick={() => remove(v)} />
        </span>
      ),
    },
  ];

  return (
    <Card
      title="View-only logins"
      description="Sign-ins for people outside the hotel (an agency, an auditor). Choose what each one sees. They can export leads with your code, but change nothing and get no notifications. What they do shows in Activity."
      actions={
        <div className="flex flex-wrap gap-2">
          <Button
            variant="secondary"
            icon={ListPlus}
            disabled={viewers.length >= MAX_VIEWERS}
            onClick={() => setDialog({ kind: "bulk" })}
          >
            Make several
          </Button>
          <Button icon={Plus} disabled={viewers.length >= MAX_VIEWERS} onClick={() => setDialog({ kind: "create" })}>
            Make a view-only login
          </Button>
        </div>
      }
    >
      {page.isError ? (
        <ErrorState message="Could not load the view-only logins." onRetry={page.refetch} />
      ) : (
        <DataTable
          columns={columns}
          rows={viewers}
          rowKey={(v) => v.id}
          loading={page.isLoading}
          skeletonRows={2}
          emptyMessage={
            <span className="inline-flex items-center gap-2">
              <Icon icon={Eye} tone="faint" /> No view-only logins yet
            </span>
          }
        />
      )}
      <CreateViewerDialog
        open={dialog?.kind === "create"}
        properties={properties}
        areas={areas}
        onClose={() => setDialog(null)}
        onCreated={setShown}
      />
      <BulkAddViewersDialog
        open={dialog?.kind === "bulk"}
        properties={properties}
        areas={areas}
        room={MAX_VIEWERS - viewers.length}
        onClose={() => setDialog(null)}
      />
      {dialog?.kind === "access" && (
        <AccessDialog viewer={dialog.viewer} properties={properties} areas={areas} onClose={() => setDialog(null)} />
      )}
      {dialog?.kind === "password" && (
        <PasswordDialog viewer={dialog.viewer} onClose={() => setDialog(null)} onDone={setShown} />
      )}
      <CredentialsDialog result={shown} onClose={() => setShown(null)} />
    </Card>
  );
};

export default ViewerLogins;
