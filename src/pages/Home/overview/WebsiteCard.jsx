import { useState } from "react";
import { Link } from "react-router-dom";
import Card from "../../../components/ui/Card";
import ProgressList from "../../../components/ui/ProgressList";
import Segmented from "../../../components/ui/Segmented";
import { Skeleton } from "../../../components/ui/States";
import {
  useGetDeviceAnalyticsQuery,
  useGetGeoAnalyticsQuery,
  useGetTopPagesQuery,
  useGetTrafficSourcesQuery,
} from "../../../redux/api/analyticsApi";
import { PAGES, dashboardPath } from "../../../routes/paths";
import { channelColor, flagEmoji } from "../../GoogleAnalytics/analyticsUtils";

const SHOW = 7;

// One list per tab; only the open tab asks Google Analytics.
const TABS = {
  channels: {
    label: "Source",
    unit: "visits",
    useReport: useGetTrafficSourcesQuery,
    items: (data) => data.channels?.map((c) => ({ key: c.channel, label: c.channel, value: c.sessions, color: channelColor(c.channel) })),
  },
  countries: {
    label: "Country",
    unit: "visitors",
    useReport: useGetGeoAnalyticsQuery,
    items: (data) => data.countries?.map((c) => ({ key: c.countryCode || c.country, label: c.country, value: c.users, prefix: <span aria-hidden>{flagEmoji(c.countryCode)}</span> })),
  },
  devices: {
    label: "Device",
    unit: "visits",
    useReport: useGetDeviceAnalyticsQuery,
    items: (data) => data.devices?.map((d) => ({ key: d.name, label: d.name, value: d.sessions })),
  },
  pages: {
    label: "Page",
    unit: "views",
    useReport: useGetTopPagesQuery,
    items: (data) => (Array.isArray(data) ? data : []).map((p) => ({ key: p.fullUrl, label: p.pageName || p.pagePath, value: p.views })),
  },
};
const OPTIONS = Object.entries(TABS).map(([value, { label }]) => ({ value, label }));

const TabList = ({ tab, hid, range }) => {
  const { useReport, items } = TABS[tab];
  const report = useReport({ hid, range: { start: range.start, end: range.end } }, { skip: !hid });
  if (report.isError) return <p className="py-6 text-center text-sm text-app-text-muted">Google Analytics has nothing to show here.</p>;
  if (!report.currentData) return <Skeleton className="h-56" />;
  const rows = [...(items(report.currentData) || [])].sort((a, b) => b.value - a.value);
  if (!rows.length) return <p className="py-6 text-center text-sm text-app-text-muted">No visits in these dates.</p>;
  return <ProgressList showShare total={rows.reduce((n, r) => n + r.value, 0)} items={rows.slice(0, SHOW)} />;
};

const WebsiteCard = ({ hid, range }) => {
  const [tab, setTab] = useState("channels");
  return (
    <Card
      title="Website visitors"
      description={`From Google Analytics, counted in ${TABS[tab].unit}`}
      actions={<Segmented label="Show visitors by" options={OPTIONS} value={tab} onChange={setTab} />}
    >
      {/* a tab has its own hook: a new key starts it fresh */}
      <TabList key={tab} tab={tab} hid={hid} range={range} />
      <Link to={dashboardPath(PAGES.INSIGHTS_GOOGLE_ANALYTICS)} className="mt-4 inline-block text-sm font-medium text-blue-600 hover:underline dark:text-blue-400">
        All website numbers
      </Link>
    </Card>
  );
};

export default WebsiteCard;
