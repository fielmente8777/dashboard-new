import {
  Download,
  FilterX,
  Plus,
  Search,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import FollowUpDialog from "../../components/FollowUpDialog";
import QuickResponsePopup from "../../components/Popup/QuickResponsePopup";
import Button from "../../components/ui/Button";
import DateRange from "../../components/ui/DateRange";
import CustomDropdown from "../../components/ui/Dropdown";
import Icon from "../../components/ui/Icon";
import TablePagination from "../../components/ui/TablePagination";
import { Input } from "../../components/ui/Field";
import PageShell from "../../components/ui/PageShell";
import ServiceReportButton from "../../components/reports/ServiceReportButton";
import { ErrorState } from "../../components/ui/States";
import Tabs from "../../components/ui/Tabs";
import { useConfirm } from "../../context/ConfirmContext";
import { useToast } from "../../context/ToastContext";
import {
  ALL_FOLLOW_UPS,
  isFollowUpStage,
  Sources,
  Stages,
} from "../../data/constant";
import { useApiAction } from "../../hooks/useApiAction";
import useDebounce from "../../hooks/useDebounce";
import { useTenant } from "../../hooks/useTenant";
import {
  useBackfillExotelLeadsMutation,
  useGetCallConnectionQuery,
  useGetTeamUsersQuery,
} from "../../redux/api/callsApi";
import {
  useDeleteLeadsMutation,
  useExportLeadsMutation,
  useGetLeadsQuery,
  useSyncMetaLeadsMutation,
  useUpdateLeadMutation,
} from "../../redux/api/leadsApi";
import { leadViewPath } from "../../routes/paths";
import ConvertToBookingDialog from "./LeadDetails/ConvertToBookingDialog";
import AddLeadDialog from "./components/AddLeadDialog";
import ExportLeadsDialog from "./components/ExportLeadsDialog";
import ImportLeadsDialog from "./components/ImportLeadsDialog";
import LeadStats from "./components/LeadStats";
import LeadsTable from "./components/LeadsTable";
import RefreshMetaLeads from "./components/RefreshMetaLeads";
import { useAssigneeChatSync } from "./hooks/useAssigneeChatSync";
import { useLeadFilters } from "./hooks/useLeadFilters";
import { useLeadWhatsApp } from "./hooks/useLeadWhatsApp";
import { useNewLeadRefresh } from "./hooks/useNewLeadRefresh";
import { LEAD_CHAT_FILTERS } from "./leadChat";
import { MAX_SELECTED_LEADS, NOTES_FILTERS } from "./leadSources";
import { exportLeadsToCsv, toApiDate } from "./leadUtils";

// the "Attempted by" filter's value for leads nobody has picked up yet (gian)
const NO_ASSIGNEE = "__none";

const STAGE_OPTIONS = [
  { value: "", label: "All stages" },
  { value: ALL_FOLLOW_UPS, label: "All follow-ups (1, 2, 3)" },
  ...Stages,
];

// A leads list page. `source` is one entry of LEAD_SOURCES: it says which
// leads the page shows and which columns, filters and actions it has.
const LeadsList = ({ source }) => {
  const navigate = useNavigate();
  const { confirm } = useConfirm();
  const { showToast } = useToast();
  const run = useApiAction();
  const tenant = useTenant();
  const { hid } = tenant;

  const [filters, setFilters] = useLeadFilters();
  const { page, limit } = filters;
  const [searchText, setSearchText] = useState(filters.search);
  const search = useDebounce(searchText.trim(), 400);

  const [selectedIds, setSelectedIds] = useState([]);
  // one piece of state per dialog
  const [dialog, setDialog] = useState(null); // "add" | "import" | "export"
  // a lead just added with "Add & confirm booking", waiting for its booking
  const [bookingLead, setBookingLead] = useState(null);
  const [followUpLead, setFollowUpLead] = useState(null);

  const query = {
    hid,
    page,
    limit,
    search: filters.search,
    stage: filters.stage,
    source: filters.source,
    notes: filters.notes,
    assignee: filters.assignee,
    convertedBy: filters.convertedBy,
    chat: filters.chat,
    createdFrom: source.createdFrom,
    from: toApiDate(filters.from),
    to: toApiDate(filters.to),
  };
  const leads = useGetLeadsQuery(query, {
    skip: !hid,
    refetchOnMountOrArgChange: true,
  });
  const users = useGetTeamUsersQuery();
  // the Calls column only means something with Exotel connected
  const callConnection = useGetCallConnectionQuery();
  const columnKeys = source.columns.filter(
    (key) =>
      (key !== "calls" || callConnection.data === true) &&
      (key !== "chat" || !source.noWhatsAppChat),
  );
  const [backfillExotelLeads] = useBackfillExotelLeadsMutation();
  const [updateLead] = useUpdateLeadMutation();
  const [deleteLeads, { isLoading: isDeleting }] = useDeleteLeadsMutation();
  const [exportLeads, { isLoading: isExporting }] = useExportLeadsMutation();
  const [syncMetaLeads, { isLoading: isSyncing }] = useSyncMetaLeadsMutation();
  const whatsApp = useLeadWhatsApp(hid);
  const syncAssignee = useAssigneeChatSync(hid);

  useNewLeadRefresh(tenant, Boolean(source.live));

  // Exotel leads: past callers become leads the first time the page is opened
  // (gian does it once per property, without alerts)
  useEffect(() => {
    if (!source.backfillCalls || !hid || callConnection.data !== true) return;
    backfillExotelLeads(hid)
      .unwrap()
      .then((result) => {
        if (result?.created > 0) {
          showToast({
            message: `${result.created.toLocaleString()} past ${result.created === 1 ? "caller was" : "callers were"} added to your leads.`,
            type: "success",
          });
        }
      })
      .catch(() => {});
  }, [source.backfillCalls, hid, callConnection.data, backfillExotelLeads, showToast]);

  const rows = leads.currentData?.leads || [];
  const total = leads.currentData?.total || 0;
  const campaigns = leads.data?.campaigns || [];
  // the team, for the "Attempted by" and "Converted by" filters
  const team = users.data || [];
  const attemptedOptions = [
    { value: NO_ASSIGNEE, label: "Not attempted yet" },
    ...team
      .filter((user) => user.userName)
      .map((user) => ({ value: user.userName, label: user.userName })),
  ];
  const convertedOptions = [
    { value: "", label: "Converted by: anyone" },
    ...team
      .filter((user) => user.emailId)
      .map((user) => ({
        value: user.emailId,
        label: user.userName || user.emailId,
      })),
  ];
  const hasFilters = Boolean(
    filters.search ||
      filters.assignee.length ||
      filters.convertedBy ||
      filters.chat ||
      filters.stage ||
      filters.source.length ||
      filters.notes ||
      filters.from ||
      filters.to,
  );
  // the stat cards count with every filter except the stage
  const { stage: _stage, page: _page, limit: _limit, ...statFilters } = query;

  // the typed search reaches the URL (and so the request) once typing pauses
  useEffect(() => {
    if (search !== filters.search) setFilters({ search });
    // only a new search term should run this, not every filter change
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search]);

  // leads that are no longer on the page cannot stay selected
  useEffect(() => {
    const visibleIds = (leads.currentData?.leads || []).map((lead) => lead._id);
    setSelectedIds((ids) => ids.filter((id) => visibleIds.includes(id)));
  }, [leads.currentData]);

  const handleUpdate = useCallback(
    (lead, changes) =>
      run(
        updateLead({
          hid: lead.hId,
          leadId: lead._id,
          ...(lead.conversationId && { conversationId: lead.conversationId }),
          ...changes,
        }),
        { success: "Lead updated", error: "Could not update the lead." },
      ),
    [run, updateLead],
  );

  const handleStageChange = useCallback(
    (lead, stage) => {
      // a follow up also needs a date, which the dialog asks for; until it is
      // saved the stage stays as it was (false tells the dropdown)
      if (isFollowUpStage(stage)) {
        setFollowUpLead({ ...lead, followUpStage: stage });
        return false;
      }
      handleUpdate(lead, { status: stage, followUpDate: null });
    },
    [handleUpdate],
  );

  // the name typed in the table; gian also shows it on the Calls page
  const handleRename = useCallback(
    async (lead, Name) =>
      Boolean(
        await run(
          updateLead({
            hid: lead.hId,
            leadId: lead._id,
            ...(lead.conversationId && { conversationId: lead.conversationId }),
            Name,
          }),
          { success: `Saved: ${Name}`, error: "Could not save the name." },
        ),
      ),
    [run, updateLead],
  );

  const handleTurnAway = useCallback(
    (lead, turnAwayCode) =>
      handleUpdate(lead, {
        status: "Turn Away",
        followUpDate: null,
        turnAwayCode,
      }),
    [handleUpdate],
  );

  const handleAssign = useCallback(
    async (lead, user) => {
      const fields = {
        assignee: user.userName,
        assigneeNumber: user.phone || null,
        assigneeEmail: user.emailId || null,
      };
      // the guest's WhatsApp chat gets the same assignee
      if (await handleUpdate(lead, fields)) syncAssignee(lead, fields);
    },
    [handleUpdate, syncAssignee],
  );

  const handleToggleSelect = useCallback(
    (lead) => {
      if (selectedIds.includes(lead._id)) {
        setSelectedIds(selectedIds.filter((id) => id !== lead._id));
      } else if (selectedIds.length < MAX_SELECTED_LEADS) {
        setSelectedIds([...selectedIds, lead._id]);
      } else {
        showToast({
          message: `You can select up to ${MAX_SELECTED_LEADS} leads at a time.`,
          type: "error",
        });
      }
    },
    [selectedIds, showToast],
  );

  const handleDelete = async () => {
    const count = selectedIds.length;
    const confirmed = await confirm(
      `Delete ${count} ${count === 1 ? "lead" : "leads"}? This cannot be undone.`,
      { title: "Delete leads" },
    );
    if (!confirmed) return;

    await run(deleteLeads(selectedIds), {
      success: count === 1 ? "Lead deleted" : `${count} leads deleted`,
      error: "Could not delete the leads.",
    });
  };

  // `exportFilters` come from the export dialog: the page's filters, as the
  // user left them there. Resolves true once the file is downloaded.
  const handleExport = async (exportFilters) => {
    const result = await run(
      exportLeads({
        hid,
        ...exportFilters,
        from: toApiDate(exportFilters.from),
        to: toApiDate(exportFilters.to),
      }),
      { error: "Could not export the leads." },
    );
    if (!result) return false;

    const { leads: exported, truncated, maxRows } = result;
    if (exported.length === 0) {
      showToast({ message: "No leads match these filters.", type: "error" });
      return false;
    }

    const period =
      exportFilters.from && exportFilters.to
        ? exportFilters.from === exportFilters.to
          ? exportFilters.from
          : `${exportFilters.from}_to_${exportFilters.to}`
        : new Date().toISOString().slice(0, 10);
    exportLeadsToCsv(exported, `${source.title} ${period}`);

    showToast(
      truncated
        ? {
            message: `Exported the newest ${maxRows.toLocaleString()} leads. Pick a shorter date range to get the rest.`,
            type: "error",
          }
        : {
            message: `Exported ${exported.length.toLocaleString()} ${exported.length === 1 ? "lead" : "leads"}`,
            type: "success",
          },
    );
    return true;
  };

  const clearFilters = () => {
    setSearchText("");
    setFilters({
      search: "",
      stage: "",
      source: [],
      notes: "",
      assignee: [],
      convertedBy: "",
      chat: "",
      from: "",
      to: "",
    });
  };

  const handleOpen = (lead, position) => {
    // `lead` is the position in the list, used by Prev / Next on the lead page
    const hasDateRange = Boolean(filters.from && filters.to);
    const viewQuery = {
      hid: lead.hId,
      lead: position,
      created_from: source.createdFrom,
      search: filters.search,
      stage: filters.stage,
      source: filters.source.join(","),
      by: filters.assignee.join(","),
      convertedBy: filters.convertedBy,
      chat: filters.chat,
      startDate: hasDateRange ? query.from : "",
      endDate: hasDateRange ? query.to : "",
    };
    navigate(leadViewPath(lead._id, { hid, query: viewQuery }));
  };

  const handleRefreshMetaLeads = async ({ from, to }) => {
    const result = await run(syncMetaLeads({ hid, from, to }), {
      success: "Meta leads refreshed successfully.",
      error: "Could not refresh Meta leads.",
    });
    if (!result) return false;

    setFilters({ from, to });
    setSelectedIds([]);
    return true;
  };

  return (
    <PageShell
      title={source.title}
      description={source.description}
      actions={
        <>
          {source.key === "all" && <ServiceReportButton part="leads" />}
          {rows.length > 0 && (
            <Button
              variant="secondary"
              icon={Download}
              loading={isExporting}
              onClick={() => setDialog("export")}
            >
              Export
            </Button>
          )}
          {source.canImport && (
            <Button
              variant="secondary"
              icon={Upload}
              onClick={() => setDialog("import")}
            >
              Import CSV
            </Button>
          )}
          {source.canSync && (
            <RefreshMetaLeads onSubmit={handleRefreshMetaLeads} loading={isSyncing} />
          )}
          {source.canAdd && (
            <Button icon={Plus} onClick={() => setDialog("add")}>
              Add lead
            </Button>
          )}
        </>
      }
    >
      <LeadStats
        filters={statFilters}
        stage={filters.stage}
        onStageChange={(stage) => setFilters({ stage })}
      />

      <div className="flex flex-wrap items-center gap-3 rounded-xl border border-app-border! bg-app-surface p-3">
        <div className="relative w-full sm:w-64">
          <Icon
            icon={Search}
            tone="faint"
            className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2"
          />
          <Input
            type="search"
            value={searchText}
            onChange={(e) => setSearchText(e.target.value)}
            placeholder="Search name, phone, email..."
            aria-label="Search leads"
            className="pl-9!"
          />
        </div>
        <DateRange
          from={filters.from}
          to={filters.to}
          onChange={setFilters}
        />
        {source.sourceFilter && (
          <div className="w-full sm:w-56">
            <CustomDropdown
              multiple
              label={filters.source}
              options={Sources}
              onChange={(value) => setFilters({ source: value })}
            />
          </div>
        )}
        <div className="w-full sm:w-48">
          <CustomDropdown
            label={filters.stage}
            options={STAGE_OPTIONS}
            onChange={(stage) => setFilters({ stage })}
          />
        </div>
        <div className="w-full sm:w-56">
          <CustomDropdown
            multiple
            label={filters.assignee}
            options={attemptedOptions}
            placeholder="Attempted by"
            onChange={(value) => setFilters({ assignee: value })}
          />
        </div>
        <div className="w-full sm:w-52">
          <CustomDropdown
            // back to "anyone" when the filters are cleared
            key={filters.convertedBy || "anyone"}
            label={filters.convertedBy}
            options={convertedOptions}
            placeholder="Converted by: anyone"
            onChange={(convertedBy) => setFilters({ convertedBy })}
          />
        </div>
        {!source.noWhatsAppChat && (
          <div className="w-full sm:w-52">
            <CustomDropdown
              // back to "any" when the filters are cleared
              key={filters.chat || "any"}
              label={filters.chat}
              options={LEAD_CHAT_FILTERS}
              placeholder="WhatsApp chat: any"
              onChange={(chat) => setFilters({ chat })}
            />
          </div>
        )}
        {source.campaignFilter && campaigns.length > 0 && (
          <div className="w-full sm:w-56">
            <CustomDropdown
              // goes back to "All campaigns" when the search is changed by hand
              key={campaigns.includes(searchText) ? searchText : "all"}
              label={campaigns.includes(searchText) ? searchText : ""}
              options={[
                { value: "", label: "All campaigns" },
                ...campaigns.map((name) => ({ value: name, label: name })),
              ]}
              // a campaign is found by searching for its name
              onChange={setSearchText}
            />
          </div>
        )}
        <Tabs
          tabs={NOTES_FILTERS}
          value={filters.notes}
          onChange={(notes) => setFilters({ notes })}
        />
        {hasFilters && (
          <Button variant="ghost" size="sm" icon={FilterX} onClick={clearFilters}>
            Clear filters
          </Button>
        )}
        <span className="ml-auto text-sm text-app-text-muted">
          {leads.currentData ? (
            <>
              <span className="font-semibold tabular-nums text-app-text">
                {total.toLocaleString()}
              </span>{" "}
              {total === 1 ? "lead" : "leads"}
            </>
          ) : (
            "Loading..."
          )}
        </span>
      </div>

      {selectedIds.length > 0 && (
        <div className="anim-fade flex flex-wrap items-center gap-3 rounded-xl border border-red-500/30! bg-red-500/5 px-4 py-2.5">
          <span className="text-sm font-medium text-app-text">
            {selectedIds.length} selected
          </span>
          <Button
            variant="danger"
            size="sm"
            icon={Trash2}
            loading={isDeleting}
            onClick={handleDelete}
          >
            Delete
          </Button>
          <Button
            variant="ghost"
            size="sm"
            icon={X}
            onClick={() => setSelectedIds([])}
          >
            Clear selection
          </Button>
        </div>
      )}

      {leads.isError ? (
        <ErrorState
          message="Could not load the leads."
          onRetry={leads.refetch}
        />
      ) : (
        <LeadsTable
          leads={rows}
          columnKeys={columnKeys}
          users={users.data || []}
          loading={!leads.currentData}
          firstIndex={(page - 1) * limit}
          pageSize={limit}
          selectedIds={selectedIds}
          onOpen={handleOpen}
          onStageChange={handleStageChange}
          onTurnAway={handleTurnAway}
          onAssign={handleAssign}
          onToggleSelect={handleToggleSelect}
          onWhatsApp={whatsApp.openWhatsApp}
          onRename={handleRename}
          whatsAppCheckingId={whatsApp.checkingId}
        />
      )}

      <TablePagination
        page={page}
        limit={limit}
        total={total}
        itemLabel={total === 1 ? "lead" : "leads"}
        onPageChange={(value) => setFilters({ page: value })}
        onLimitChange={(value) => setFilters({ limit: value })}
      />
      {/* room under the last row for the floating assistant button */}
      <div className="h-14" aria-hidden="true" />

      <FollowUpDialog
        open={Boolean(followUpLead)}
        stage={followUpLead?.followUpStage}
        description="Pick the date and time to follow up with this lead."
        onClose={() => setFollowUpLead(null)}
        onSave={(date) => {
          handleUpdate(followUpLead, {
            status: followUpLead.followUpStage || "Follow Up",
            followUpDate: date.toISOString(),
          });
          setFollowUpLead(null);
        }}
      />
      <QuickResponsePopup {...whatsApp.popupProps} />
      <AddLeadDialog
        open={dialog === "add"}
        onClose={() => setDialog(null)}
        onConvertToBooking={setBookingLead}
      />
      <ConvertToBookingDialog
        open={Boolean(bookingLead)}
        lead={bookingLead}
        onClose={() => setBookingLead(null)}
      />
      <ImportLeadsDialog
        open={dialog === "import"}
        onClose={() => setDialog(null)}
      />
      <ExportLeadsDialog
        open={dialog === "export"}
        onClose={() => setDialog(null)}
        pageFilters={filters}
        source={source}
        onExport={handleExport}
      />
    </PageShell>
  );
};

export default LeadsList;
