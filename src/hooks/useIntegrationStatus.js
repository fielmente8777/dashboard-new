import { useCallback, useMemo } from "react";
import { useDispatch } from "react-redux";
import {
  integrationsApi,
  useGetIntegrationAppsQuery,
  useGetIntegrationStatusQuery,
} from "../redux/api/integrationsApi";
import { useTenant } from "./useTenant";

// what a page sees before the first answer (or when the request fails)
const NOT_CONNECTED = {
  WebsiteTracking: false,
  gmail: false,
  google_analytics: false,
  meta: false,
  exotel: false,
  metaWhatsapp: false,
  googleAdsInsight: { status: false, lastSyncTime: null },
  chatgptAds: false,
};

// gian-new's app ids -> the keys the pages have always read
const KEYS = {
  whatsapp: "metaWhatsapp",
  meta_leads: "meta",
  exotel: "exotel",
  gmail: "gmail",
  google_analytics: "google_analytics",
  chatgpt_ads: "chatgptAds",
};

// The flags gian keeps drift (a Meta disconnect came back on the next read,
// Exotel and Gmail kept working after their flag was cleared), so whether an
// app is connected comes from gian-new, which reads each app's own records.
// gian's answer is still read for what only it has (Google Ads' last sync), and
// is the fallback if gian-new does not answer.
export const mergeIntegrationStatus = (flags, apps) => {
  const merged = { ...NOT_CONNECTED, ...(flags || {}) };
  if (!apps?.apps) return merged;
  for (const [app, key] of Object.entries(KEYS)) {
    if (apps.apps[app]) merged[key] = apps.apps[app].connected;
  }
  if (apps.apps.google_ads) {
    merged.googleAdsInsight = { ...(merged.googleAdsInsight || {}), status: apps.apps.google_ads.connected };
  }
  return merged;
};

// Which apps the selected hotel has connected. Fetched fresh whenever a page
// that uses it opens; call checkIntegrationStatus() after connecting or
// disconnecting an app. `apps` is gian-new's full answer (summary, warnings,
// details per app) or null when it did not answer.
export const useIntegrationStatus = () => {
  const dispatch = useDispatch();
  const { hid } = useTenant();
  const flags = useGetIntegrationStatusQuery(hid, { skip: !hid, refetchOnMountOrArgChange: true });
  const apps = useGetIntegrationAppsQuery(hid, { skip: !hid, refetchOnMountOrArgChange: true });

  // resolves once the new status is in (joins a request already on its way)
  const checkIntegrationStatus = useCallback(async () => {
    if (!hid) return;
    const options = { forceRefetch: true, subscribe: false };
    await Promise.all([
      dispatch(integrationsApi.endpoints.getIntegrationStatus.initiate(hid, options)),
      dispatch(integrationsApi.endpoints.getIntegrationApps.initiate(hid, options)),
    ]);
  }, [dispatch, hid]);

  const integrationStatus = useMemo(
    () => mergeIntegrationStatus(flags.currentData, apps.currentData),
    [flags.currentData, apps.currentData],
  );

  return {
    integrationStatus,
    apps: apps.currentData ?? null,
    checkIntegrationStatus,
    isLoadingIntegrationStatus: flags.isFetching || apps.isFetching,
  };
};
