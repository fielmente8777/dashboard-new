import { Download, RotateCcw, Search, X } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import Button from "../../../components/ui/Button";
import DateRange from "../../../components/ui/DateRange";
import Dialog from "../../../components/ui/Dialog";
import CustomDropdown from "../../../components/ui/Dropdown";
import { Field } from "../../../components/ui/Field";
import Tabs from "../../../components/ui/Tabs";
import { Sources, Stages } from "../../../data/constant";
import { useTenant } from "../../../hooks/useTenant";
import { useGetLeadsQuery } from "../../../redux/api/leadsApi";
import { formatRange } from "../../../utils/datePresets";
import { NOTES_FILTERS } from "../leadSources";
import { toApiDate } from "../leadUtils";

// the list filters -> what this dialog edits (stage becomes a list)
const toDraft = (filters) => ({
  search: filters.search || "",
  from: filters.from || "",
  to: filters.to || "",
  stage: filters.stage ? [filters.stage] : [],
  source: filters.source || [],
  notes: filters.notes || "",
  // the page's team member filters go along unchanged
  assignee: filters.assignee || [],
  convertedBy: filters.convertedBy || "",
});

// Export with filters. Opens with the filters in use on the page; any of them
// can be changed here without touching the list. Shows how many leads match
// before exporting.
//   pageFilters - the list's filters ({ search, from, to, stage, source, notes })
//   source      - the page's LEAD_SOURCES entry
//   onExport    - (filters) => Promise<boolean>; the dialog closes on true
const ExportLeadsDialog = ({
  open,
  onClose,
  pageFilters,
  source,
  onExport,
}) => {
  const { hid } = useTenant();
  const [draft, setDraft] = useState(() => toDraft(pageFilters));
  const [isExporting, setIsExporting] = useState(false);

  useEffect(() => {
    if (!open) return;
    setDraft(toDraft(pageFilters));
    // only opening the dialog starts over, not a change on the page behind it
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const change = (changes) => setDraft((current) => ({ ...current, ...changes }));

  // how many leads the export will hold (one row is enough for the total)
  const countQuery = useMemo(
    () => ({
      hid,
      page: 1,
      limit: 1,
      search: draft.search,
      stage: draft.stage,
      source: draft.source,
      notes: draft.notes,
      createdFrom: source.createdFrom,
      from: toApiDate(draft.from),
      to: toApiDate(draft.to),
    }),
    [hid, draft, source.createdFrom],
  );
  const count = useGetLeadsQuery(countQuery, { skip: !open || !hid });
  const total = count.currentData?.total ?? null;
  const counting = count.isFetching || total === null;

  const pageDraft = toDraft(pageFilters);
  const isPageFilters = JSON.stringify(pageDraft) === JSON.stringify(draft);

  const doExport = async () => {
    setIsExporting(true);
    const done = await onExport({ ...draft, createdFrom: source.createdFrom });
    setIsExporting(false);
    if (done) onClose();
  };

  const summary = [
    draft.from && draft.to
      ? formatRange({ start: draft.from, end: draft.to })
      : "Any date",
    draft.stage.length ? draft.stage.join(", ") : "All stages",
    source.sourceFilter &&
      (draft.source.length
        ? draft.source
            .map((value) => Sources.find((s) => s.value === value)?.label || value)
            .join(", ")
        : "All sources"),
    draft.notes && NOTES_FILTERS.find((n) => n.value === draft.notes)?.label,
    draft.search && `“${draft.search}”`,
  ].filter(Boolean);

  return (
    <Dialog
      open={open}
      onClose={onClose}
      size="lg"
      title="Export leads"
      description="Starts with the filters on the page. Change any of them for this export only."
    >
      <div className="space-y-4">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field label="Date" className="min-w-0">
            <DateRange
              from={draft.from}
              to={draft.to}
              onChange={change}
              placeholder="Any date"
            />
          </Field>
          <Field label="Stage" className="min-w-0">
            <CustomDropdown
              multiple
              label={draft.stage}
              options={Stages}
              placeholder="All stages"
              onChange={(stage) => change({ stage })}
            />
          </Field>
          {source.sourceFilter && (
            <Field label="Source" className="min-w-0">
              <CustomDropdown
                multiple
                label={draft.source}
                options={Sources}
                placeholder="All sources"
                onChange={(value) => change({ source: value })}
              />
            </Field>
          )}
          <Field label="Notes" className="min-w-0">
            <Tabs
              tabs={NOTES_FILTERS}
              value={draft.notes}
              onChange={(notes) => change({ notes })}
            />
          </Field>
        </div>

        {draft.search && (
          <div className="flex min-w-0 items-center gap-2 text-sm">
            <Search size={14} className="shrink-0 text-app-text-faint" />
            <span className="shrink-0 text-app-text-muted">Search</span>
            <span className="inline-flex min-w-0 items-center gap-1 rounded-md bg-primary/10 px-2 py-0.5 font-medium">
              <span className="truncate">{draft.search}</span>
              <button
                type="button"
                aria-label="Remove search"
                onClick={() => change({ search: "" })}
                className="hover:text-red-500"
              >
                <X size={12} />
              </button>
            </span>
          </div>
        )}

        <div className="rounded-lg border border-app-border! bg-app-surface-secondary px-4 py-3">
          <p className="text-sm">
            {counting ? (
              <span className="text-app-text-muted">Counting leads...</span>
            ) : (
              <>
                <span className="font-semibold tabular-nums">
                  {total.toLocaleString()}
                </span>{" "}
                {total === 1 ? "lead" : "leads"} will be exported
              </>
            )}
          </p>
          <p className="mt-1 text-xs text-app-text-muted [overflow-wrap:anywhere]">
            {source.title} · {summary.join(" · ")}
          </p>
        </div>

        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:items-center sm:justify-between">
          <Button
            variant="ghost"
            size="sm"
            className="self-start sm:self-auto"
            icon={RotateCcw}
            disabled={isPageFilters}
            onClick={() => setDraft(pageDraft)}
          >
            Use page filters
          </Button>
          <div className="grid grid-cols-2 gap-2 sm:flex">
            <Button variant="secondary" onClick={onClose}>
              Cancel
            </Button>
            <Button
              icon={Download}
              disabled={counting || total === 0}
              loading={isExporting}
              onClick={doExport}
            >
              Export CSV
            </Button>
          </div>
        </div>
      </div>
    </Dialog>
  );
};

export default ExportLeadsDialog;
