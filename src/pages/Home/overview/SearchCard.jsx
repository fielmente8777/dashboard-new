import { Link } from "react-router-dom";
import Card from "../../../components/ui/Card";
import DataTable from "../../../components/ui/DataTable";
import { PAGES, dashboardPath } from "../../../routes/paths";
import { count } from "../../ShopSales/shopFormat";

const right = "text-right tabular-nums";

// The searches that brought visitors from Google for free (Search Console).
const SearchCard = ({ search }) => (
  <Card title="Free Google searches" description="Your top searches, from Search Console">
    <DataTable
      columns={[
        { key: "keyword", header: "Search", render: (q) => <span className="block max-w-44 truncate sm:max-w-60" title={q.keyword}>{q.keyword}</span> },
        { key: "clicks", header: "Clicks", className: `${right} font-medium`, render: (q) => count(q.clicks) },
        { key: "impressions", header: "Seen", className: right, render: (q) => count(q.impressions) },
        { key: "position", header: "Position", className: right, render: (q) => (q.position ? q.position.toFixed(1) : "—") },
      ]}
      rows={(search.queries || []).slice(0, 7)}
      rowKey={(q) => q.keyword}
      loading={search.loading}
      emptyMessage={search.failed ? "Search Console could not be read." : "No searches in these dates."}
    />
    <Link to={dashboardPath(PAGES.INSIGHTS_GOOGLE_CONSOLE)} className="mt-4 inline-block text-sm font-medium text-blue-600 hover:underline dark:text-blue-400">
      All search numbers
    </Link>
  </Card>
);

export default SearchCard;
