import { FaMeta } from "react-icons/fa6";
import { SiGoogleads } from "react-icons/si";
import { Link } from "react-router-dom";
import Card from "../../../components/ui/Card";
import { ErrorState, Skeleton } from "../../../components/ui/States";
import { getApiErrorMessage } from "../../../redux/api/baseApi";
import { PAGES, dashboardPath, integrationPath } from "../../../routes/paths";
import { isViewerSession } from "../../../utils/session";
import { ago, count, day, money } from "../shopFormat";
import { times } from "../shopMath";

const Fact = ({ label, value, hint }) => (
  <div className="min-w-0">
    <dt className="text-xs text-app-text-muted">{label}</dt>
    <dd className="mt-0.5 truncate text-lg font-semibold tabular-nums text-app-text">{value}</dd>
    {hint && <p className="text-xs text-app-text-muted">{hint}</p>}
  </div>
);

const Title = ({ icon: Glyph, color, children }) => (
  <span className="flex items-center gap-2">
    <Glyph aria-hidden style={{ color }} className="size-4" /> {children}
  </span>
);

// One ad platform: what it cost, what the shop sold from it, and what the platform itself says.
const PlatformCard = ({ title, name, data, shopCurrency, page, connectTo, importing, children }) => {
  if (children) return <Card title={title}>{children}</Card>;
  const sold = { label: `Shop sales from ${name}`, value: money(data.sales, shopCurrency), hint: `${count(data.orders)} order${data.orders === 1 ? "" : "s"}` };

  if (!data.connected) {
    return (
      <Card title={title}>
        <p className="text-sm text-app-text-muted">{data.note}</p>
        {data.orders > 0 && (
          <dl className="mt-4">
            <Fact {...sold} />
          </dl>
        )}
        {!isViewerSession() && (
          <Link to={integrationPath(connectTo)} className="mt-3 inline-block text-sm font-medium text-blue-600 hover:underline dark:text-blue-400">
            Connect {name}
          </Link>
        )}
      </Card>
    );
  }
  return (
    <Card
      title={title}
      description={data.knownFrom ? `Spend is known from ${day(data.knownFrom)}; sales here count from that day too` : undefined}
      actions={
        <Link to={dashboardPath(page)} className="text-sm font-medium text-blue-600 hover:underline dark:text-blue-400">
          All {name} numbers
        </Link>
      }
    >
      <dl className="grid grid-cols-2 gap-x-4 gap-y-5">
        <Fact label="Spend" value={data.currency ? money(data.spend, data.currency) : "—"} />
        <Fact label="Return on spend" value={importing ? "—" : times(data.roas)} hint={importing ? "When all orders are in" : "Shop sales ÷ spend"} />
        <Fact {...sold} />
        <Fact label={`Sales ${name} reports`} value={data.reported == null ? "—" : money(data.reported, data.currency)} hint="By its own counting" />
      </dl>
      {!data.comparable && data.spend > 0 && (
        <p className="mt-4 text-xs text-app-text-muted">
          The ad account and the shop use different currencies, so no return is worked out.
        </p>
      )}
      {data.note && <p className="mt-4 text-xs text-app-warning">{data.note}{data.stale && data.readAt ? ` (${ago(data.readAt)})` : ""}</p>}
    </Card>
  );
};

const Waiting = ({ children }) => (
  <div className="space-y-3">
    <p className="text-sm text-app-text-muted">{children}</p>
    <Skeleton className="h-10" />
    <Skeleton className="h-10" />
  </div>
);

const AdsCards = ({ google, meta, shopCurrency, importing }) => (
  <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
    <PlatformCard
      title={<Title icon={SiGoogleads} color="#4285F4">Google Ads</Title>}
      name="Google"
      data={google}
      shopCurrency={shopCurrency}
      importing={importing}
      page={PAGES.GOOGLE_ADS_INSIGHTS}
      connectTo="google-ads"
    />
    <PlatformCard
      title={<Title icon={FaMeta} color="#0281F0">Meta ads</Title>}
      name="Meta"
      data={meta.currentData}
      shopCurrency={shopCurrency}
      importing={importing}
      page={PAGES.META_INSIGHTS}
      connectTo="meta-lead-ads"
    >
      {meta.currentData ? null : meta.isError ? (
        <ErrorState message={getApiErrorMessage(meta.error, "Meta could not be read. Try again in a minute.")} onRetry={meta.refetch} />
      ) : (
        <Waiting>Reading your spend from Meta. The first time for these dates can take up to a minute.</Waiting>
      )}
    </PlatformCard>
  </div>
);

export default AdsCards;
