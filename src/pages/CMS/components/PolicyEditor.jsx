import { Eraser, Save } from "lucide-react";
import { useEffect, useState } from "react";
import { useSelector } from "react-redux";
import Button from "../../../components/ui/Button";
import Card from "../../../components/ui/Card";
import Notice from "../../../components/ui/Notice";
import PageShell from "../../../components/ui/PageShell";
import RichTextEditor from "../../../components/ui/RichTextEditor";
import SaveBar from "../../../components/ui/SaveBar";
import { ErrorState, Skeleton } from "../../../components/ui/States";
import { useConfirm } from "../../../context/ConfirmContext";
import { getApiErrorMessage } from "../../../redux/api/baseApi";
import { useGetWebsitePoliciesQuery, useUpdateWebsitePoliciesMutation } from "../../../redux/api/websiteApi";
import { selectHid } from "../../../redux/slice/UserSlice";
import { stripHtml } from "../../../utils/text";
import { useCmsAction } from "../hooks/useCmsAction";

// One of the three policy texts, on gian-new /api/v1/website/policies (only this one is saved;
// the other two stay as they are). field: "privacy" | "cancellation" | "terms"
const PolicyEditor = ({ title, description, field }) => {
  const hid = useSelector(selectHid);
  const { confirm } = useConfirm();
  const run = useCmsAction();
  const policies = useGetWebsitePoliciesQuery(hid, { skip: !hid, refetchOnMountOrArgChange: true });
  const [save, { isLoading: isSaving }] = useUpdateWebsitePoliciesMutation();
  // null until the text is edited
  const [draft, setDraft] = useState(null);
  // a new editor after a save, a discard or a property switch (it takes its text once)
  const [editorKey, setEditorKey] = useState(0);

  const saved = policies.data?.[field] ?? "";
  const hasChanges = draft !== null && draft !== saved;
  const isEmpty = !stripHtml(saved).trim();

  useEffect(() => {
    setDraft(null);
    setEditorKey((k) => k + 1);
  }, [hid]);

  const write = async (text, success) => {
    const done = await run(save({ hid, [field]: text }), { success, error: `Could not save the ${title.toLowerCase()}.` });
    if (done) {
      setDraft(null);
      setEditorKey((k) => k + 1);
    }
  };

  const discard = async () => {
    if (!(await confirm("Throw away the changes you made?", { title: "Discard changes?", confirmText: "Discard" }))) return;
    setDraft(null);
    setEditorKey((k) => k + 1);
  };

  const clear = async () => {
    const ok = await confirm(`Do you really want to delete your ${title.toLowerCase()}? The page on your website will be empty.`, {
      title: `Delete ${title.toLowerCase()}?`,
      confirmText: "Yes, delete",
    });
    if (ok) write("", `${title} deleted`);
  };

  return (
    <PageShell
      title={title}
      description={description}
      actions={
        <div className="flex gap-2">
          <Button variant="secondary" icon={Eraser} disabled={!policies.data || isEmpty || isSaving} onClick={clear}>
            Delete text
          </Button>
          <Button icon={Save} loading={isSaving} disabled={!hasChanges} onClick={() => write(draft, `${title} saved`)}>
            Save changes
          </Button>
        </div>
      }
    >
      {policies.isError ? (
        <ErrorState message={getApiErrorMessage(policies.error, `Could not load the ${title.toLowerCase()}.`)} onRetry={policies.refetch} />
      ) : !policies.data ? (
        <Skeleton className="h-96" />
      ) : (
        <div className="space-y-4">
          {isEmpty && draft === null && (
            <Notice tone="warning" title="Nothing here yet">
              Your website shows an empty {title.toLowerCase()} page. Write it below and save.
            </Notice>
          )}
          <Card>
            <RichTextEditor key={editorKey} value={saved} onChange={setDraft} height={520} />
          </Card>
          <SaveBar show={hasChanges} onSave={() => write(draft, `${title} saved`)} onDiscard={discard} saving={isSaving} saveIcon={Save} />
        </div>
      )}
    </PageShell>
  );
};

export default PolicyEditor;
