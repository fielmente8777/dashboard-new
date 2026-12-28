import { useMemo } from "react";
import { useSelector } from "react-redux";
import {
  Activity,
  BadgeCheck,
  CircleCheck,
  Clock,
  Eye,
  MailOpen,
  MessageCircle,
  MousePointerClick,
  Phone,
  PhoneCall,
  PhoneMissed,
  Send,
  Timer,
  UserPlus,
  Users,
} from "lucide-react";
import Icon from "../../components/ui/Icon";
import StatCard from "../../components/ui/StatCard";
import { Skeleton } from "../../components/ui/States";
import { formatCompact, formatDuration } from "../../components/Charts/chartTheme";
import { useAnalyticsReport } from "../../components/Analytics/analyticsRange";
import { fmtPct, pct, TIME_ZONE } from "../../components/Email/analyticsFormat";
import { useGetAnalyticsOverviewQuery } from "../../redux/api/analyticsApi";
import { useGetCallAnalyticsQuery } from "../../redux/api/callsApi";
import { emailMarketingApi } from "../../redux/api/emailMarketingApi";
import { selectHid } from "../../redux/slice/UserSlice";
import { lastDaysOf, parseISODate, toTimestampRange } from "../../utils/datePresets";
import { EMAIL_MAX_DAYS } from "../../components/Email/PerformancePanel";
import { AdsHeadlineCards } from "../GoogleAdsInsights/components/KpiGrid";
import { metaCards } from "../Meta/components/live/metaCards";
import useMetaLive from "../Meta/components/live/useMetaLive";
import { useHomeGoogleAds } from "./useHomeGoogleAds";

// The four numbers at the top of the home page, from the block chosen in Settings › Home page
// (or the first one the hotel uses). Every number follows the page's dates.

// icon chip colour per lead number
const ACCENTS = {
  blue: "bg-blue-500/10 text-blue-600 dark:text-blue-400",
  emerald: "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400",
  amber: "bg-amber-500/10 text-amber-600 dark:text-amber-400",
  green: "bg-green-500/10 text-green-600 dark:text-green-400",
};

const Row = ({ label, children }) => (
  <section aria-label={label} className="anim-stagger grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
    {children}
  </section>
);

const Loading = ({ label }) => (
  <Row label={label}>
    {Array.from({ length: 4 }, (_, i) => (
      <Skeleton key={i} className="h-28" />
    ))}
  </Row>
);

// a short line in place of the numbers (not connected, failed)
const Unavailable = ({ children }) => (
  <p className="rounded-xl border border-dashed border-app-border! px-4 py-6 text-center text-sm text-app-text-muted">
    {children}
  </p>
);

export const LeadKpi = ({ icon, label, value, caption, accent }) => (
  <div className="flex min-w-0 flex-col gap-3 rounded-xl border border-app-border! bg-app-surface p-3.5 sm:p-4">
    <span className={`flex size-9 items-center justify-center rounded-lg ${ACCENTS[accent]}`}>
      <Icon icon={icon} />
    </span>
    <div className="min-w-0">
      <p className="text-2xl font-semibold tabular-nums leading-tight text-app-text sm:text-[1.75rem]">
        {value}
      </p>
      <p className="mt-0.5 truncate text-xs font-medium text-app-text-muted sm:text-sm">{label}</p>
      {caption && <p className="mt-1 truncate text-xs text-app-text-faint">{caption}</p>}
    </div>
  </div>
);

// change in % against the period before (null when there is nothing to compare)
const change = (now, before) => {
  if (!before) return null;
  return Math.round(((now - before) / before) * 1000) / 10;
};
const trendOf = (value) => (value > 0 ? "up" : value < 0 ? "down" : "flat");
const withChange = (value, lowerIsBetter = false) =>
  value == null
    ? {}
    : { growth: Math.abs(value) >= 100 ? Math.round(value) : value, trend: trendOf(value), caption: "vs previous period", lowerIsBetter };

const LeadsHeadline = ({ stats, rangeLabel }) => {
  const data = stats.data;
  if (!data) return <Loading label="Lead summary" />;
  const total = data.totalLeads?.[0]?.count || 0;
  const converted = data.convertedLeads?.[0]?.count || 0;
  const rate = total ? ((converted / total) * 100).toFixed(1) : 0;
  return (
    <Row label="Lead summary">
      <LeadKpi icon={UserPlus} accent="blue" label="Today's leads" value={(data.todayLeads || 0).toLocaleString()} />
      <LeadKpi icon={Users} accent="amber" label="Leads" value={total.toLocaleString()} caption={rangeLabel} />
      <LeadKpi
        icon={BadgeCheck}
        accent="emerald"
        label="Converted"
        value={converted.toLocaleString()}
        caption={`${rate}% conversion rate`}
      />
      <LeadKpi
        icon={MessageCircle}
        accent="green"
        label="WhatsApp chats"
        value={(data.totalWhatsappConversations || 0).toLocaleString()}
        caption="All time"
      />
    </Row>
  );
};

const GoogleAdsHeadline = ({ range }) => {
  const ads = useHomeGoogleAds(range);
  if (ads.loading) return <Loading label="Google Ads summary" />;
  if (!ads.connected) return <Unavailable>Google Ads is not connected.</Unavailable>;
  if (!ads.account) return <Unavailable>No Google Ads account is linked yet.</Unavailable>;
  if (ads.summary.isError) return <Unavailable>Could not load the Google Ads numbers.</Unavailable>;
  const { totals = {}, derived = {} } = ads.summary.data || {};
  return <AdsHeadlineCards totals={totals} derived={derived} previous={ads.previous.data} />;
};

// the same live snapshot as the Meta section below (one request)
const MetaHeadline = ({ range }) => {
  const hid = useSelector(selectHid);
  const live = useMetaLive({ hid, since: range.start, until: range.end });
  if (live.error?.status === 404) return <Unavailable>Your Facebook page is not connected.</Unavailable>;
  if (live.isError && !live.data) return <Unavailable>Could not read Meta. Try again in a minute.</Unavailable>;
  if (!live.data) return <Loading label="Meta summary" />;
  const cards = metaCards(live.data.snapshot).slice(0, 4);
  if (!cards.length) return <Unavailable>No Meta ads ran in these dates.</Unavailable>;
  return (
    <Row label="Meta summary">
      {cards.map(({ label, ...card }) => (
        <StatCard key={label} label={label} {...card} />
      ))}
    </Row>
  );
};

const sum = (rows, key) => rows.reduce((total, row) => total + (row[key] || 0), 0);

const WebsiteHeadline = () => {
  const overview = useAnalyticsReport(useGetAnalyticsOverviewQuery);
  if (overview.isLoading || overview.isUninitialized) return <Loading label="Website summary" />;
  if (overview.isError) return <Unavailable>Google Analytics is not connected.</Unavailable>;
  const rows = overview.data?.chartData || [];
  const avgDuration = rows.length ? sum(rows, "avgSessionDuration") / rows.length : 0;
  return (
    <Row label="Website summary">
      <StatCard label="Active users" icon={Users} value={formatCompact(sum(rows, "users"))} />
      <StatCard label="Sessions" icon={Activity} value={formatCompact(sum(rows, "sessions"))} />
      <StatCard label="Page views" icon={Eye} value={formatCompact(sum(rows, "pageViews"))} />
      <StatCard label="Avg. duration" icon={Clock} value={formatDuration(avgDuration)} />
    </Row>
  );
};

const EmailHeadline = ({ range }) => {
  const hid = useSelector(selectHid);
  // gian answers at most 92 days: a longer range shows its last 92 days, as the Email section does
  const shown = lastDaysOf(range, EMAIL_MAX_DAYS);
  const args = useMemo(() => {
    const to = parseISODate(range.end);
    to.setDate(to.getDate() + 1);
    return { hid, from: parseISODate(shown.start).toISOString(), to: to.toISOString(), tz: TIME_ZONE };
  }, [hid, shown.start, range.end]);
  const report = emailMarketingApi.endpoints.getEmailPerformance.useQuery(args, { skip: !hid });

  if (report.isLoading || report.isUninitialized) return <Loading label="Email summary" />;
  const body = report.data;
  const now = body?.result?.current;
  if (report.isError || body?.success === false || !now) {
    return <Unavailable>Could not load the email numbers for these dates.</Unavailable>;
  }
  const before = body.result.previous || {};
  const tried = (x) => (x?.sent || 0) + (x?.failed || 0);
  return (
    <Row label="Email summary">
      <StatCard label="Emails sent" icon={Send} value={now.sent.toLocaleString()} {...withChange(change(now.sent, before.sent))} />
      <StatCard label="Delivered" icon={CircleCheck} value={fmtPct(pct(now.sent, tried(now)))} caption={`${now.sent.toLocaleString()} accepted`} />
      <StatCard label="Open rate" icon={MailOpen} value={fmtPct(pct(now.opened, now.sent))} caption={`${now.opened.toLocaleString()} people`} />
      <StatCard label="Click rate" icon={MousePointerClick} value={fmtPct(pct(now.clicked, now.sent))} caption={`${now.clicked.toLocaleString()} people`} />
    </Row>
  );
};

const CallsHeadline = ({ range }) => {
  const hid = useSelector(selectHid);
  // the same request as the Calls tab, so it is sent once
  const dates = useMemo(() => toTimestampRange(range), [range]);
  const calls = useGetCallAnalyticsQuery({ hid, ...dates }, { skip: !hid, refetchOnMountOrArgChange: true });
  if (calls.isLoading || calls.isUninitialized) return <Loading label="Calls summary" />;
  if (calls.isError) return <Unavailable>Could not load the call numbers.</Unavailable>;
  const s = calls.data?.summary || {};
  const card = (key, lowerIsBetter) => ({
    value: (s[key]?.value || 0).toLocaleString(),
    ...withChange(s[key]?.previous ? s[key].change : null, lowerIsBetter),
  });
  return (
    <Row label="Calls summary">
      <StatCard label="Total calls" icon={Phone} {...card("totalCalls")} />
      <StatCard label="Successful calls" icon={PhoneCall} {...card("successfulCalls")} />
      <StatCard label="Missed calls" icon={PhoneMissed} {...card("missedCalls", true)} />
      <StatCard
        label="Talk time"
        icon={Timer}
        value={formatDuration(s.totalTalkTime?.value || 0)}
        {...withChange(s.totalTalkTime?.previous ? s.totalTalkTime.change : null)}
      />
    </Row>
  );
};

const HomeHeadline = ({ kind, range, stats, rangeLabel }) => {
  if (kind === "google_ads") return <GoogleAdsHeadline range={range} />;
  if (kind === "meta") return <MetaHeadline range={range} />;
  if (kind === "website") return <WebsiteHeadline />;
  if (kind === "email") return <EmailHeadline range={range} />;
  if (kind === "calls") return <CallsHeadline range={range} />;
  return <LeadsHeadline stats={stats} rangeLabel={rangeLabel} />;
};

export default HomeHeadline;
