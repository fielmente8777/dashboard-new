import { useCallback, useEffect, useRef, useState } from "react";
import { useDispatch } from "react-redux";
import { useToast } from "../../../context/ToastContext";
import { getApiErrorMessage } from "../../../redux/api/baseApi";
import {
  googleAdsApi,
  useLazyGetGoogleAdsRunQuery,
  useSyncGoogleAdsMutation,
  useSyncGoogleAdsOnOpenMutation,
} from "../../../redux/api/googleAdsApi";
import { isViewerSession } from "../../../utils/session";

const POLL_MS = 4_000;
// a sync normally takes under a minute; after this the page stops waiting
// (the sync itself goes on in the background)
const GIVE_UP_MS = 6 * 60_000;
const FINISHED = new Set(["done", "failed"]);

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// Syncing Google Ads: gian-new queues the sync and answers at once; this hook
// follows each run until it is done, then reloads the numbers. `syncOnOpen`
// is the quiet sync when the page opens (data older than 6 hours).
//
//   const { sync, syncing } = useGoogleAdsSync();
//   const ok = await sync({ accountId, campaignId });
export const useGoogleAdsSync = () => {
  const dispatch = useDispatch();
  const { showToast } = useToast();
  const [start] = useSyncGoogleAdsMutation();
  const [startOnOpen] = useSyncGoogleAdsOnOpenMutation();
  const [readRun] = useLazyGetGoogleAdsRunQuery();
  const [syncing, setSyncing] = useState(false);
  const alive = useRef(true);

  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);

  // Follows runs until they are done, then reloads the numbers and says how it went.
  const follow = useCallback(
    async (runs, { quiet = false } = {}) => {
      const pending = new Map(runs.map((r) => [r.id, r]));
      const finished = [];
      const until = Date.now() + GIVE_UP_MS;
      while (pending.size && Date.now() < until && alive.current) {
        for (const [id, run] of pending) {
          if (FINISHED.has(run.status)) {
            finished.push(run);
            pending.delete(id);
          }
        }
        if (!pending.size) break;
        await wait(POLL_MS);
        for (const id of pending.keys()) {
          const fresh = await readRun(id).unwrap().catch(() => null);
          if (fresh) pending.set(id, fresh);
        }
      }
      if (!alive.current) return false;
      dispatch(googleAdsApi.util.invalidateTags(["GoogleAds", "GoogleAdsStatus"]));

      const failed = finished.filter((r) => r.status === "failed");
      if (pending.size) {
        if (!quiet) showToast({ message: "Google Ads is still syncing in the background. The numbers update when it's done." });
        return true;
      }
      if (failed.length) {
        // a sync the page started by itself stays quiet unless it failed
        showToast({ message: failed[0].error || "The Google Ads sync failed.", type: "error" });
        return false;
      }
      const warnings = finished.flatMap((r) => r.counts?.warnings || []);
      if (!quiet) {
        showToast({
          message: warnings.length
            ? "Google Ads synced. Some reports aren't available for this campaign type."
            : "Google Ads data is up to date",
        });
      }
      return true;
    },
    [dispatch, readRun, showToast],
  );

  const sync = useCallback(
    async ({ accountId, campaignId, quiet = false } = {}) => {
      setSyncing(true);
      try {
        const { runs = [] } = await start({ accountId, campaignId }).unwrap();
        return await follow(runs, { quiet });
      } catch (error) {
        showToast({ message: getApiErrorMessage(error, "Couldn't reach Google Ads right now. Please try again."), type: "error" });
        return false;
      } finally {
        if (alive.current) setSyncing(false);
      }
    },
    [follow, showToast, start],
  );

  // Opening the page: gian-new syncs what is older than 6 hours; quiet unless it fails.
  // Viewers can't start syncs, so they skip it.
  const syncOnOpen = useCallback(async () => {
    if (isViewerSession()) return false;
    try {
      const { runs = [] } = await startOnOpen().unwrap();
      if (!runs.length) return false;
      setSyncing(true);
      return await follow(runs, { quiet: true });
    } catch {
      return false; // the page works with the saved numbers
    } finally {
      if (alive.current) setSyncing(false);
    }
  }, [follow, startOnOpen]);

  return { sync, syncOnOpen, syncing };
};
