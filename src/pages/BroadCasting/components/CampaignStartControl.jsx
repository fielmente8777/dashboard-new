import { Send, Timer, Undo2 } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import Button from "../../../components/ui/Button";
import { useToast } from "../../../context/ToastContext";
import { useTenant } from "../../../hooks/useTenant";
import { getApiErrorMessage } from "../../../redux/api/baseApi";
import { useSendCampaignNowMutation, useUndoCampaignMutation } from "../../../redux/api/broadcastApi";
import { announceUndone, countdown } from "../utils/campaignUndo";

/**
 * A new WhatsApp campaign waits a few minutes before the first message (status "scheduled",
 * gian campaignStartWait.ts). While it waits: "Starts in 4:12", Undo (nothing is sent, the
 * pop-up opens again with the same settings) and Start now. Nothing shows for other statuses.
 * `layout`: "row" (the campaigns table), "banner" (the campaign's page).
 */
export default function CampaignStartControl({ campaign, onChanged, onUndone, layout = "row" }) {
  const { hid } = useTenant();
  const { showToast } = useToast();
  const [undo, { isLoading: undoing }] = useUndoCampaignMutation();
  const [sendNow, { isLoading: starting }] = useSendCampaignNowMutation();
  const [now, setNow] = useState(Date.now());
  const lock = useRef(false);

  const waiting = campaign?.status === "scheduled";
  const startsAt = campaign?.scheduledAt ? new Date(campaign.scheduledAt).getTime() : 0;

  useEffect(() => {
    if (!waiting) return undefined;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [waiting]);

  // once it should have started, refresh so the row shows it sending
  const due = waiting && startsAt > 0 && now >= startsAt;
  const refreshed = useRef(false);
  useEffect(() => {
    if (!due || refreshed.current) return undefined;
    refreshed.current = true;
    const timer = setTimeout(() => onChanged?.(), 4000);
    return () => clearTimeout(timer);
  }, [due, onChanged]);

  if (!waiting) return null;

  const act = async (event, job) => {
    event.stopPropagation();
    if (lock.current) return;
    lock.current = true;
    try {
      await job();
    } catch (error) {
      showToast({ type: "error", message: getApiErrorMessage(error, "Couldn't change the campaign. Refresh and try again.") });
      onChanged?.();
    } finally {
      lock.current = false;
    }
  };

  const doUndo = (event) =>
    act(event, async () => {
      const result = await undo({ hid, campaignId: campaign._id }).unwrap();
      showToast({ type: "success", title: "Campaign cancelled", message: "Nothing was sent. Your campaign is open again to change.", duration: 6000 });
      onUndone?.();
      announceUndone(result?.restore);
    });
  const doStart = (event) =>
    act(event, async () => {
      await sendNow({ hid, campaignId: campaign._id }).unwrap();
      showToast({ type: "success", message: "Sending now." });
      onChanged?.();
    });

  const busy = undoing || starting;
  const left = due ? "Starting…" : countdown(startsAt - now);
  const buttons = (
    <>
      <Button
        size="sm"
        variant="secondary"
        icon={Undo2}
        loading={undoing}
        disabled={busy || due}
        onClick={doUndo}
        title="Cancel it: nothing is sent and the campaign opens again to change"
      >
        Undo
      </Button>
      <Button size="sm" icon={Send} loading={starting} disabled={busy || due} onClick={doStart} title="Skip the wait and start sending">
        Start now
      </Button>
    </>
  );

  if (layout === "banner") {
    return (
      <div className="flex flex-col gap-3 rounded-xl border border-blue-500/30! bg-blue-500/[0.06] px-4 py-3 sm:flex-row sm:items-center">
        <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-blue-500/15 text-blue-600 dark:text-blue-400">
          <Timer className="size-4.5" aria-hidden />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold text-app-text">
            {due ? "Starting…" : <>Starts in <span className="tabular-nums">{left}</span></>}
          </p>
          <p className="text-xs text-app-text-muted">
            Nothing has been sent yet. Undo cancels it and opens it again to change, or start it now.
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-2">{buttons}</div>
      </div>
    );
  }

  return (
    <div className="flex flex-wrap items-center gap-1.5" onClick={(e) => e.stopPropagation()} onKeyDown={(e) => e.stopPropagation()}>
      <span className="inline-flex items-center gap-1 whitespace-nowrap rounded-md bg-blue-500/10 px-2 py-0.5 text-xs font-medium tabular-nums text-blue-600 dark:text-blue-400">
        <Timer className="size-3" aria-hidden />
        {due ? "Starting…" : `Starts in ${left}`}
      </span>
      {buttons}
    </div>
  );
}
