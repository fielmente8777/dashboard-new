import { useMemo } from "react";
import { useGetHomeLayoutQuery } from "../../redux/api/homeLayoutApi";
import { useGetIntegrationAppsQuery } from "../../redux/api/integrationsApi";
import { useGetLeadStatsQuery } from "../../redux/api/leadsApi";
import { resolveLayout } from "./homeLayout";

// The home page layout of property `hid`: the saved one (Settings › Home page), or automatic,
// worked out from the connected apps and whether any lead ever came in. If the layout can't be
// read, the page goes automatic instead of failing. `withApps`: read the apps even when a layout
// is saved (the settings screen marks the connected ones).
//   { layout: { headline, sections, automatic }, saved, apps, hasLeads, canChange, ready }
export const useHomeLayout = (hid, { withApps = false } = {}) => {
  const saved = useGetHomeLayoutQuery(hid, { skip: !hid, refetchOnMountOrArgChange: true });
  const settled = saved.isSuccess || saved.isError;
  const automatic = settled && !saved.data?.saved;
  const needApps = automatic || (settled && withApps);

  // what the hotel uses: only needed while nothing is saved (and by the settings screen)
  const apps = useGetIntegrationAppsQuery(hid, { skip: !hid || !needApps });
  const allTime = useGetLeadStatsQuery(hid, { skip: !hid || !needApps });
  const appsData = apps.currentData?.apps ?? null;
  const hasLeads = (allTime.currentData?.totalLeads?.[0]?.count || 0) > 0;

  const ready =
    settled &&
    (!needApps || ((apps.isSuccess || apps.isError) && (allTime.isSuccess || allTime.isError)));

  const layout = useMemo(
    () => resolveLayout(saved.currentData, { apps: appsData, hasLeads }),
    [saved.currentData, appsData, hasLeads],
  );

  return {
    layout,
    saved: saved.currentData ?? null,
    apps: appsData,
    hasLeads,
    canChange: Boolean(saved.currentData?.canChange),
    ready,
  };
};
