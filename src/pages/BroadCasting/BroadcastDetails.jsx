import { ArrowLeft, Play, RefreshCw } from "lucide-react";
import { useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import Badge from "../../components/ui/Badge";
import Button from "../../components/ui/Button";
import PageShell from "../../components/ui/PageShell";
import { ErrorState, Skeleton } from "../../components/ui/States";
import { useApiAction } from "../../hooks/useApiAction";
import { useTenant } from "../../hooks/useTenant";
import {
  useCheckCampaignRestartMutation,
  useResendCampaignRecipientMutation,
  useResendCampaignRecipientsMutation,
  useRestartCampaignMutation,
} from "../../redux/api/broadcastApi";
import { useToast } from "../../context/ToastContext";
import { getApiErrorMessage } from "../../redux/api/baseApi";
import { PAGES, dashboardPath } from "../../routes/paths";
import { formatDateTime } from "../../utils/formateDate";
import { campaignStatus } from "./broadcastUtils";
import CampaignStats from "./components/details/CampaignStats";
import RecipientsTable from "./components/details/RecipientsTable";
import RestartPanel from "./components/details/RestartPanel";
import { WrongNumbers } from "./components/NumberCheck";
import { canResend } from "./recipientFailure";
import CampaignStartControl from "./components/CampaignStartControl";
import { useCampaignDetails } from "./hooks/useCampaignDetails";

const BroadcastDetails = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const details = useCampaignDetails(id);
  const { campaign } = details;
  const status = campaignStatus(campaign?.status);
  const { hid } = useTenant();
  const run = useApiAction();
  const [resendRecipient] = useResendCampaignRecipientMutation();
  const [resendingId, setResendingId] = useState(null);
  const [resendMany] = useResendCampaignRecipientsMutation();
  const { showToast } = useToast();
  // ticked failed people (ids), kept while moving between pages and tabs
  const [selected, setSelected] = useState(() => new Set());
  const [resendingMany, setResendingMany] = useState(null); // "selected" | "all" | null
  // Restart of a stopped campaign: gian's check first; its problems are shown before anything is sent
  const [checkRestart, { isLoading: checkingRestart }] = useCheckCampaignRestartMutation();
  const [restartCampaign, { isLoading: restarting }] = useRestartCampaignMutation();
  const [restartReview, setRestartReview] = useState(null);

  const doRestart = async (acceptWarnings, notes = []) => {
    const res = await restartCampaign({ hid, campaignId: id, acceptWarnings });
    if (res.error) {
      // something blocks it, or a warning came up since the check: show it instead
      const review = res.error?.data?.result?.doc;
      if (review) return setRestartReview(review);
      return showToast({ message: getApiErrorMessage(res.error, "Could not restart the campaign."), type: "error" });
    }
    setRestartReview(null);
    const { queued = 0, overLimit = 0 } = res.data || {};
    // what the check only wanted said ("12 wrong numbers are skipped") goes with it
    const said = notes.map((n) => n.message).join(" ");
    showToast({
      message: `${
        queued
          ? `Restarted: sending to ${queued.toLocaleString("en-IN")} people.${overLimit ? ` ${overLimit.toLocaleString("en-IN")} wait for tomorrow (Meta's daily limit): press Restart again then.` : ""}`
          : "Nobody left to send to."
      }${said ? ` ${said}` : ""}`,
      type: queued ? "success" : "error",
      duration: said ? 8000 : 4000,
    });
    details.refresh();
  };

  // press Restart: nothing in the way -> it restarts; anything to say -> the panel says it first
  const askRestart = async () => {
    const res = await checkRestart({ hid, campaignId: id });
    if (res.error) return showToast({ message: getApiErrorMessage(res.error, "Could not check the campaign."), type: "error" });
    const review = res.data;
    if (review?.ok && !review.needsConfirm) return doRestart(false, review.problems || []);
    setRestartReview(review);
  };

  const toggle = (row) =>
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(row._id)) next.delete(row._id);
      else next.add(row._id);
      return next;
    });
  // the box in the header: tick every failed person on this page, or untick them
  const togglePage = () =>
    setSelected((prev) => {
      const rows = details.recipients.filter(canResend);
      const next = new Set(prev);
      const allTicked = rows.every((row) => next.has(row._id));
      rows.forEach((row) => (allTicked ? next.delete(row._id) : next.add(row._id)));
      return next;
    });

  // the ticked people, or ({ all: true }) every failed one that can be fixed, in one click
  const sendAgain = async (all) => {
    setResendingMany(all ? "all" : "selected");
    const result = await run(
      resendMany({ hid, campaignId: id, ...(all ? { all: true } : { recipientIds: [...selected] }) }),
      { error: "Could not send them again." },
    );
    setResendingMany(null);
    if (!result) return;
    setSelected(new Set());
    details.refresh();
    const notes = [
      result.skipped && `${result.skipped} skipped (already sending, or sending again can't fix it)`,
      result.overLimit && `${result.overLimit} left for later (Meta's daily limit)`,
    ].filter(Boolean);
    showToast({
      message: `${result.queued ? `Sending again to ${result.queued}` : "Nobody to send again"}${notes.length ? `. ${notes.join("; ")}.` : "."}`,
      type: result.queued ? "success" : "error",
    });
  };

  // sends again to one failed recipient; the list and stats refresh after
  const resend = async (row) => {
    setResendingId(row._id);
    await run(resendRecipient({ hid, campaignId: id, recipientId: row._id }), {
      success: `Sent again to ${row.name || row.phone}`,
      error: "Could not resend the message.",
    });
    setResendingId(null);
    details.refresh();
  };

  const back = (
    <Button
      variant="ghost"
      size="sm"
      icon={ArrowLeft}
      onClick={() => navigate(dashboardPath(PAGES.MARKETING_WHATSAPP))}
    >
      All campaigns
    </Button>
  );

  return (
    <PageShell
      title={
        <span className="flex flex-wrap items-center gap-2">
          {campaign?.name || "Campaign"}
          {campaign && <Badge tone={status.tone}>{status.label}</Badge>}
        </span>
      }
      description={
        campaign &&
        [
          campaign.templateName && `Template: ${campaign.templateName}`,
          campaign.groupNames?.length && `Groups: ${campaign.groupNames.join(", ")}`,
          campaign.createdAt && `Created ${formatDateTime(campaign.createdAt)}`,
          campaign.status === "in-progress" && campaign.estimatedFinishAt && `Finishes about ${formatDateTime(campaign.estimatedFinishAt)}`,
          campaign.waves > 1 && `Sent over ${campaign.waves} days (Meta limit)`,
        ]
          .filter(Boolean)
          .join(" · ")
      }
      actions={
        <>
          {back}
          {campaign?.status === "stopped" && (
            <Button icon={Play} loading={checkingRestart || restarting} onClick={askRestart}>
              Restart campaign
            </Button>
          )}
          <Button
            variant="secondary"
            icon={RefreshCw}
            loading={details.tableLoading && !details.loading}
            onClick={details.refresh}
          >
            Refresh
          </Button>
        </>
      }
    >
      {details.error && !campaign ? (
        <ErrorState
          message={getApiErrorMessage(details.error, "Could not load this campaign.")}
          onRetry={details.refresh}
        />
      ) : details.loading ? (
        <>
          <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-5">
            {Array.from({ length: 5 }, (_, i) => (
              <Skeleton key={i} className="h-24" />
            ))}
          </div>
          <Skeleton className="h-28" />
          <Skeleton className="h-80" />
        </>
      ) : (
        <>
          {campaign?.errorMessage && (
            <p
              className={`rounded-lg px-3 py-2.5 text-sm ${
                campaign.status === "stopped"
                  ? "bg-red-500/10 text-red-700 dark:text-red-400"
                  : "bg-amber-500/10 text-amber-700 dark:text-amber-400"
              }`}
            >
              {campaign.status === "stopped" ? "Stopped: " : ""}
              {campaign.errorMessage}
              {campaign.status === "stopped" && " Fix the cause, then press Restart campaign: it checks first and tells you if anything is still wrong."}
            </p>
          )}
          <RestartPanel
            review={restartReview}
            checking={checkingRestart}
            restarting={restarting}
            onRestart={() => doRestart(true)}
            onCheckAgain={askRestart}
            onClose={() => setRestartReview(null)}
          />
          {/* numbers left out before sending (wrong) and numbers fixed (+91 added …) */}
          {campaign && <WrongNumbers wrong={campaign.wrongCount} list={campaign.wrongNumbers} fixed={campaign.fixedCount} sent />}
          {/* waiting to start: Undo (back to the campaigns page with it open) or Start now */}
          {campaign?.status === "scheduled" && (
            <CampaignStartControl
              campaign={campaign}
              layout="banner"
              onChanged={details.refresh}
              onUndone={() => navigate(dashboardPath(PAGES.MARKETING_WHATSAPP))}
            />
          )}
          {campaign && (
            <CampaignStats
              campaign={campaign}
              breakdown={details.breakdown}
              onResendAll={() => sendAgain(true)}
              resendingAll={resendingMany === "all"}
            />
          )}
          <RecipientsTable
            selected={selected}
            onToggle={toggle}
            onTogglePage={togglePage}
            onClearSelection={() => setSelected(new Set())}
            onResendSelected={() => sendAgain(false)}
            resendingSelected={resendingMany === "selected"}
            tabs={details.tabs}
            status={details.status}
            onStatusChange={details.setStatus}
            search={details.search}
            onSearchChange={details.setSearch}
            recipients={details.recipients}
            loading={details.listLoading}
            loadingMore={details.loadingMore}
            hasMore={details.hasMore}
            onLoadMore={details.loadMore}
            total={details.total}
            onOpen={(row) =>
              navigate(
                dashboardPath(PAGES.CHAT_WHATSAPP, {
                  query: `number=${row.phone}`,
                }),
              )
            }
            onResend={resend}
            resendingId={resendingId}
          />
        </>
      )}
    </PageShell>
  );
};

export default BroadcastDetails;
