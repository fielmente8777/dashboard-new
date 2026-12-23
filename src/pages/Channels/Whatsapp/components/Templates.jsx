import { Eye, FileText, Pencil, Plus, RefreshCw, Search, Sparkles, Trash2 } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import Badge from "../../../../components/ui/Badge";
import Button from "../../../../components/ui/Button";
import Card from "../../../../components/ui/Card";
import DataTable from "../../../../components/ui/DataTable";
import { Input } from "../../../../components/ui/Field";
import Icon from "../../../../components/ui/Icon";
import IconButton from "../../../../components/ui/IconButton";
import { EmptyState, ErrorState } from "../../../../components/ui/States";
import { useConfirm } from "../../../../context/ConfirmContext";
import { useToast } from "../../../../context/ToastContext";
import {
  deleteWhatsAppMessageTemplate,
  getWhatsAppMessageTemplates,
} from "../../../../redux/api/whatsappBusinessApi";
import AiTemplateDialog from "./AiTemplateDialog";
import TemplatePreviewModal from "./TemplatePreviewModal";
import { CATEGORY_TONE, STATUS_TONE, uniqueTemplateName } from "./templateUtils";

const label = (value = "") => value.charAt(0) + value.slice(1).toLowerCase().replace(/_/g, " ");

// the status filters, in order; "In review" covers pending and appeals
const STATUS_FILTERS = [
  { id: "all", label: "All" },
  { id: "APPROVED", label: "Approved", match: ["APPROVED"] },
  { id: "PENDING", label: "In review", match: ["PENDING", "IN_APPEAL"] },
  { id: "REJECTED", label: "Rejected", match: ["REJECTED"] },
  { id: "OTHER", label: "Paused or disabled", match: ["PAUSED", "DISABLED"] },
];
const matches = (filter, t) => filter.id === "all" || filter.match.includes(t.status);

// The account's message templates and their Meta approval status.
// onLoaded(list) hears every change, so the parent can show the count.
// onAiDraft(draft, checkNumbers) gets a template written by AI, to check and submit.
export default function WhatsAppMessageTemplate({ onCreate, onEdit, onAiDraft, onLoaded }) {
  const { confirm } = useConfirm();
  const { showToast } = useToast();
  const [templates, setTemplates] = useState([]);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("all");
  const [previewing, setPreviewing] = useState(null);
  const [aiOpen, setAiOpen] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setFailed(false);
    try {
      const response = await getWhatsAppMessageTemplates();
      if (!response?.success) throw new Error();
      setTemplates(response?.result?.docs?.data || []);
    } catch {
      setFailed(true);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    if (!loading && !failed) onLoaded?.(templates);
  }, [templates, loading, failed, onLoaded]);

  const remove = async (template) => {
    const confirmed = await confirm(
      `“${template.name}” will be deleted from WhatsApp. Campaigns and auto replies using it will stop sending it.`,
      { title: "Delete template", confirmText: "Delete" },
    );
    if (!confirmed) return;

    try {
      const response = await deleteWhatsAppMessageTemplate({
        templateName: template.name,
        language: template.language,
      });
      if (response?.success === false) throw new Error(response?.responseMessage);
      setTemplates((prev) => prev.filter((t) => t.name !== template.name));
      showToast({ message: "Template deleted" });
    } catch (error) {
      showToast({ message: error?.message || "Could not delete the template.", type: "error" });
    }
  };

  const term = search.trim().toLowerCase();
  const filter = STATUS_FILTERS.find((f) => f.id === status) || STATUS_FILTERS[0];
  const shown = templates.filter(
    (t) => matches(filter, t) && (!term || t.name?.toLowerCase().includes(term)),
  );
  // filters with no templates stay hidden, except "All"
  const filters = STATUS_FILTERS.map((f) => ({
    ...f,
    count: templates.filter((t) => matches(f, t)).length,
  })).filter((f) => f.id === "all" || f.count > 0);

  const takeAiDraft = ({ draft, checkNumbers }) => {
    setAiOpen(false);
    const name = uniqueTemplateName(draft.name, templates.map((t) => t.name));
    onAiDraft({ ...draft, name }, checkNumbers);
  };

  const columns = [
    {
      key: "name",
      header: "Template",
      render: (t) => <span className="font-medium">{t.name}</span>,
    },
    {
      key: "category",
      header: "Category",
      render: (t) => <Badge tone={CATEGORY_TONE[t.category]}>{label(t.category)}</Badge>,
    },
    { key: "language", header: "Language", render: (t) => t.language },
    {
      key: "status",
      header: "Status",
      render: (t) => <Badge tone={STATUS_TONE[t.status] || "gray"}>{label(t.status)}</Badge>,
    },
    {
      key: "actions",
      header: "",
      className: "text-right",
      render: (t) => (
        <div className="flex justify-end gap-1" onClick={(e) => e.stopPropagation()}>
          <IconButton icon={Eye} label="Preview" onClick={() => setPreviewing(t)} />
          {/* a carousel's cards can't be changed after creation: make a new one */}
          {onEdit && !(t.components || []).some((c) => c.type === "CAROUSEL") && (
            <IconButton icon={Pencil} label="Edit" onClick={() => onEdit(t)} />
          )}
          <IconButton icon={Trash2} label="Delete" tone="danger" onClick={() => remove(t)} />
        </div>
      ),
    },
  ];

  return (
    <Card
      title={loading ? "Message templates" : `Message templates (${templates.length})`}
      description="Every template on your WhatsApp account. Approved ones can be used in campaigns, auto replies and chats."
      actions={
        <div className="flex flex-wrap gap-2">
          <IconButton icon={RefreshCw} label="Refresh" onClick={load} disabled={loading} />
          {onAiDraft && (
            <Button size="sm" variant="secondary" icon={Sparkles} onClick={() => setAiOpen(true)}>
              Create with AI
            </Button>
          )}
          {onCreate && (
            <Button size="sm" icon={Plus} onClick={onCreate}>
              New template
            </Button>
          )}
        </div>
      }
    >
      {failed ? (
        <ErrorState message="Could not load your templates." onRetry={load} />
      ) : !loading && templates.length === 0 ? (
        <EmptyState
          icon={FileText}
          title="No templates yet"
          description="Create your first template, or start from one of our ready-made hotel templates."
          action={
            onCreate && (
              <Button size="sm" icon={Plus} onClick={onCreate}>
                Create template
              </Button>
            )
          }
        />
      ) : (
        <div className="space-y-3">
          {!loading && templates.length > 0 && (
            <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filter by status">
              {filters.map((f) => (
                <button
                  key={f.id}
                  type="button"
                  aria-pressed={status === f.id}
                  onClick={() => setStatus(f.id)}
                  className={`rounded-full border px-3 py-1 text-xs font-medium transition-colors ${
                    status === f.id
                      ? "border-primary! bg-primary text-white dark:border-blue-600! dark:bg-blue-600"
                      : "border-app-border! text-app-text-muted hover:bg-app-surface-secondary hover:text-app-text"
                  }`}
                >
                  {f.label} <span className="opacity-75">{f.count}</span>
                </button>
              ))}
            </div>
          )}
          {templates.length > 5 && (
            <div className="relative sm:w-72">
              <Icon
                icon={Search}
                size="sm"
                tone="faint"
                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2"
              />
              <Input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search templates"
                className="pl-9"
              />
            </div>
          )}
          <DataTable
            columns={columns}
            rows={shown}
            rowKey={(t) => `${t.name}-${t.language}`}
            loading={loading}
            onRowClick={setPreviewing}
            emptyMessage="No templates match this filter."
          />
        </div>
      )}

      {onAiDraft && (
        <AiTemplateDialog open={aiOpen} onClose={() => setAiOpen(false)} onDraft={takeAiDraft} />
      )}

      {previewing && (
        <TemplatePreviewModal
          components={previewing.components || []}
          onClose={() => setPreviewing(null)}
        />
      )}
    </Card>
  );
}
