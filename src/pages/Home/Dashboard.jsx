import { lazy, Suspense, useMemo } from "react";
import { useSelector } from "react-redux";
import { Link } from "react-router-dom";
import {
  BarChart3,
  Mail,
  Megaphone,
  MessageCircle,
  Phone,
  Search,
  SlidersHorizontal,
  Users,
} from "lucide-react";
import { CHART_COLORS } from "../../components/Charts/chartTheme";
import Icon from "../../components/ui/Icon";
import DateRangePicker from "../../components/ui/DateRangePicker";
import { ErrorState, Skeleton } from "../../components/ui/States";
import { setAnalyticsRange, useAnalyticsRange } from "../../components/Analytics/analyticsRange";
import { useGetLeadStatsQuery } from "../../redux/api/leadsApi";
import { selectCurrentLocation } from "../../redux/slice/UserSlice";
import { PAGES, dashboardPath } from "../../routes/paths";
import { DATE_PRESETS, LONG_PRESETS, formatRange } from "../../utils/datePresets";
import { isViewerSession } from "../../utils/session";
import {
  CallsBlock,
  EmailBlock,
  GoogleAdsBlock,
  HomeSection,
  LeadsBlock,
  MetaBlock,
  SearchConsoleBlock,
  WebsiteBlock,
} from "./HomeBlocks";
import HomeHeadline from "./HomeHeadline";
import { showsRecentLeads, shownSections } from "./homeLayout";
import RecentLeads from "./RecentLeads";
import { showsOverview } from "../../config/homeOverview";
import { useHomeLayout } from "./useHomeLayout";

// loaded only for the hotels that have it
const PerformanceOverview = lazy(() => import("./overview/PerformanceOverview"));

// The home page. Which sections show, in which order, and whose four numbers sit at the top is
// chosen per property in Settings › Home page; until then the sections of the apps the hotel
// uses come first (pages/Home/homeLayout.js). The sections sit one under the other (no tabs),
// each a short summary with a link to its full page. The dates picked here drive every section.

// heading and full page of each section
const SECTIONS = {
  leads: { title: "Leads", page: PAGES.LEADS_ALL, link: "View all leads" },
  google_ads: { title: "Google Ads", page: PAGES.GOOGLE_ADS_INSIGHTS, link: "Open Google Ads" },
  meta: { title: "Meta (Facebook & Instagram)", page: PAGES.META_INSIGHTS, link: "Open Meta insights" },
  website: { title: "Website", page: PAGES.INSIGHTS_GOOGLE_ANALYTICS, link: "Open Website analytics" },
  search_console: { title: "Google Search Console", page: PAGES.INSIGHTS_GOOGLE_CONSOLE, link: "Open Search Console" },
  email: { title: "Email marketing", page: PAGES.MARKETING_EMAIL, link: "Open Email marketing" },
  calls: { title: "Calls", page: PAGES.CALLS, link: "Open Calls" },
};

// shortcut links, one per block shown (WhatsApp chat goes with leads)
const SHORTCUTS = {
  leads: [
    { label: "All leads", icon: Users, page: PAGES.LEADS_ALL },
    { label: "WhatsApp chat", icon: MessageCircle, page: PAGES.CHAT_WHATSAPP },
  ],
  google_ads: [{ label: "Google Ads", icon: Megaphone, page: PAGES.GOOGLE_ADS_INSIGHTS }],
  meta: [{ label: "Meta insights", icon: Megaphone, page: PAGES.META_INSIGHTS }],
  website: [{ label: "Website analytics", icon: BarChart3, page: PAGES.INSIGHTS_GOOGLE_ANALYTICS }],
  search_console: [{ label: "Search Console", icon: Search, page: PAGES.INSIGHTS_GOOGLE_CONSOLE }],
  email: [{ label: "Email marketing", icon: Mail, page: PAGES.MARKETING_EMAIL }],
  calls: [{ label: "Calls", icon: Phone, page: PAGES.CALLS }],
};

// the home page also offers 6 and 12 months (every section accepts them; email shows its last 92 days)
const HOME_PRESETS = [...DATE_PRESETS, ...LONG_PRESETS];

const getGreeting = () => {
  const hour = new Date().getHours();
  if (hour >= 5 && hour < 12) return "Good morning";
  if (hour >= 12 && hour < 17) return "Good afternoon";
  return "Good evening";
};

// [{ name, count }] -> ProgressList items, biggest first. The colour follows
// the name (its place in alphabetical order), so it doesn't change when the
// counts reorder the list.
const toListItems = (rows) => {
  const names = rows.map((row) => row.name).sort();
  return [...rows]
    .sort((a, b) => b.count - a.count)
    .map((row) => ({
      key: row.name,
      label: row.name,
      value: row.count,
      color: CHART_COLORS[names.indexOf(row.name) % CHART_COLORS.length],
    }));
};

const HomeSkeleton = () => (
  <div className="space-y-4 p-3 sm:space-y-6 sm:p-6">
    <div className="space-y-2">
      <Skeleton className="h-4 w-32" />
      <Skeleton className="h-7 w-64 max-w-full" />
    </div>
    <div className="flex gap-2 overflow-hidden">
      {Array.from({ length: 4 }, (_, i) => (
        <Skeleton key={i} className="h-9 w-36 shrink-0" />
      ))}
    </div>
    <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
      {Array.from({ length: 4 }, (_, i) => (
        <Skeleton key={i} className="h-32" />
      ))}
    </div>
    <Skeleton className="h-10 w-64 max-w-full" />
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
      <Skeleton className="h-72" />
      <Skeleton className="h-72" />
    </div>
  </div>
);

function Dashboard() {
  const { hid, user: hotel } = useSelector((state) => state.userProfile);
  const currentLocation = useSelector(selectCurrentLocation);
  const range = useAnalyticsRange();
  const rangeLabel = range.preset ? range.label : formatRange(range);
  const home = useHomeLayout(hid);
  const { layout } = home;

  const shown = shownSections(layout);
  const usesLeads = layout.headline === "leads" || shown.includes("leads");

  // the lead numbers of the picked dates; refetched on every visit so they are never stale
  const stats = useGetLeadStatsQuery(
    { hid, from: range.start, to: range.end },
    { skip: !hid || !usesLeads, refetchOnMountOrArgChange: true },
  );
  const data = stats.data;

  const sourceItems = useMemo(
    () => toListItems(data?.sourceBreakdown?.map((item) => ({ name: item._id, count: item.count })) || []),
    [data],
  );
  const stageItems = useMemo(
    () =>
      toListItems(
        data?.statusBreakdown
          ?.filter((item) => item._id)
          .map((item) => ({ name: item._id, count: item.count })) || [],
      ),
    [data],
  );

  if (!home.ready) return <HomeSkeleton />;
  if (usesLeads && stats.isError && !data) {
    return (
      <div className="p-3 sm:p-6">
        <ErrorState message="Could not load your dashboard." onRetry={stats.refetch} />
      </div>
    );
  }

  const name = currentLocation?.local || hotel?.Profile?.hotelName || "";
  const todayLabel = new Date().toLocaleDateString(undefined, {
    weekday: "long",
    day: "numeric",
    month: "long",
  });
  const shortcuts = shown.flatMap((key) => SHORTCUTS[key] || []);
  const canCustomize = home.canChange && !isViewerSession();

  return (
    <div className="mx-auto w-full max-w-7xl space-y-4 p-3 transition-colors duration-200 sm:space-y-6 sm:p-6">
      {/* Greeting, dates */}
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-sm text-app-text-muted">{todayLabel}</p>
          <h1 className="mt-0.5 truncate text-xl font-semibold text-app-text sm:text-2xl">
            {getGreeting()}
            {name && <span className="capitalize">, {name}</span>}
          </h1>
        </div>
        <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
          <DateRangePicker
            value={range}
            onChange={setAnalyticsRange}
            presets={HOME_PRESETS}
            className="min-w-0 flex-1 sm:w-64 sm:flex-none"
          />
          {canCustomize && (
            <Link
              to={dashboardPath(PAGES.SETTINGS, { query: { tab: "Home page" } })}
              title="Choose what the home page shows"
              className="flex h-10 shrink-0 items-center gap-2 rounded-lg border border-app-border! bg-app-surface px-3 text-sm font-medium text-app-text transition hover:bg-app-surface-secondary"
            >
              <Icon icon={SlidersHorizontal} size="sm" className="text-app-text-muted" />
              <span className="max-sm:sr-only">Customize</span>
            </Link>
          )}
        </div>
      </header>

      {/* Shortcuts: one swipeable row on phones */}
      {shortcuts.length > 0 && (
        <nav
          aria-label="Shortcuts"
          className="-mx-3 flex gap-2 overflow-x-auto px-3 scrollbar-hidden sm:mx-0 sm:flex-wrap sm:px-0"
        >
          {shortcuts.map(({ label, icon, page }) => (
            <Link
              key={page}
              to={dashboardPath(page)}
              className="flex shrink-0 items-center gap-2 rounded-full border border-app-border! bg-app-surface px-3.5 py-2 text-sm font-medium text-app-text transition-colors hover:border-blue-500! hover:text-blue-600 dark:hover:text-blue-400"
            >
              <Icon icon={icon} size="sm" className="text-app-text-muted" />
              {label}
            </Link>
          ))}
        </nav>
      )}

      {/* shop, ads, website and search for the dates picked */}
      {showsOverview(hid) && (
        <Suspense fallback={<Skeleton className="h-96" />}>
          <PerformanceOverview key={hid} hid={hid} range={range} />
        </Suspense>
      )}

      {/* Headline numbers */}
      <HomeHeadline kind={layout.headline} range={range} stats={stats} rangeLabel={rangeLabel} />

      {/* only shown when leads came in during the last 24 hours */}
      {showsRecentLeads(layout) && <RecentLeads />}

      {/* Sections, one under the other */}
      {shown.map((key) => (
        <HomeSection
          key={key}
          title={SECTIONS[key].title}
          description={rangeLabel}
          page={SECTIONS[key].page}
          linkLabel={SECTIONS[key].link}
        >
          {key === "leads" && (
            <LeadsBlock sourceItems={sourceItems} stageItems={stageItems} rangeLabel={rangeLabel} />
          )}
          {key === "google_ads" && <GoogleAdsBlock range={range} isHeadline={layout.headline === "google_ads"} />}
          {key === "meta" && <MetaBlock range={range} isHeadline={layout.headline === "meta"} />}
          {key === "website" && <WebsiteBlock />}
          {key === "search_console" && <SearchConsoleBlock />}
          {key === "email" && <EmailBlock range={range} />}
          {key === "calls" && <CallsBlock range={range} />}
        </HomeSection>
      ))}
    </div>
  );
}

export default Dashboard;
