import { useState } from "react";
import { useGetChatGptAdsStatusQuery } from "../../redux/api/chatgptAdsApi";
import { isAnySyncing } from "./chatGptAdsUtils";

const POLL_MS = 5_000;

// The property's ChatGPT Ads accounts. While one is syncing it asks again every 5 seconds, so the
// screen follows a sync whoever started it (this page, a reload, another tab, the daily sync).
export const useChatGptAdsStatus = (hid) => {
  const [syncing, setSyncing] = useState(false);
  const query = useGetChatGptAdsStatusQuery(hid, {
    skip: !hid,
    refetchOnMountOrArgChange: true,
    pollingInterval: syncing ? POLL_MS : 0,
    skipPollingIfUnfocused: true,
  });
  const now = isAnySyncing(query.currentData);
  // set while rendering: the next render polls (or stops)
  if (now !== syncing) setSyncing(now);
  return { ...query, syncing };
};
