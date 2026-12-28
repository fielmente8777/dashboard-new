import { useEffect, useRef, useState } from "react";
import { useDispatch } from "react-redux";
import {
  shopSalesApi,
  useGetShopConnectionQuery,
  useGetShopMetaQuery,
  useGetShopSummaryQuery,
} from "../../redux/api/shopSalesApi";
import { useGoogleAdsSync } from "../GoogleAdsInsights/hooks/useGoogleAdsSync";

const POLL_MS = 30_000;

// Everything the Shop sales page reads for a property and dates. While the shop's orders are
// being read the connection is asked every 30 seconds (not when the tab is hidden), and the
// numbers are fetched again when new orders arrived. Opening the page also asks for a quiet
// Google Ads sync (at most one per account every 6 hours), as the Google Ads page does.
export const useShopSales = ({ hid, range }) => {
  const dispatch = useDispatch();
  const [watching, setWatching] = useState(false);
  const connection = useGetShopConnectionQuery(hid, {
    skip: !hid,
    refetchOnMountOrArgChange: true,
    pollingInterval: watching ? POLL_MS : 0,
    skipPollingIfUnfocused: true,
  });
  const shop = connection.currentData?.shop ?? null;
  const arriving = Boolean(shop && (shop.running || !shop.history.done) && !shop.needsKey);
  useEffect(() => setWatching(arriving), [arriving]);

  const args = { hid, since: range.start, until: range.end };
  const skip = !hid || !shop;
  const summary = useGetShopSummaryQuery(args, { skip });
  const meta = useGetShopMetaQuery(args, { skip });

  // new orders arrived since the numbers on screen were read
  const seen = useRef(null);
  const mark = shop ? `${hid}|${shop.lastSyncAt}|${shop.orders}` : null;
  useEffect(() => {
    if (!mark) return;
    const before = seen.current;
    seen.current = mark;
    if (before && before !== mark && before.split("|")[0] === mark.split("|")[0]) {
      dispatch(shopSalesApi.util.invalidateTags(["ShopSales"]));
    }
  }, [dispatch, mark]);

  const { syncOnOpen, syncing: googleSyncing } = useGoogleAdsSync();
  const connected = Boolean(shop);
  useEffect(() => {
    if (!connected) return;
    syncOnOpen().then((updated) => updated && dispatch(shopSalesApi.util.invalidateTags(["ShopSales"])));
  }, [connected, dispatch, hid, syncOnOpen]);

  return { connection, shop, summary, meta, googleSyncing };
};
