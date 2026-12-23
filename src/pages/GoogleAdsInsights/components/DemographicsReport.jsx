import { Users } from "lucide-react";
import { CHART_COLORS } from "../../../components/Charts/chartTheme";
import DonutChart from "../../../components/Charts/DonutChart";
import Card from "../../../components/ui/Card";
import DataTable from "../../../components/ui/DataTable";
import { EmptyState, ErrorState, Skeleton } from "../../../components/ui/States";
import { useAdsInsights } from "../hooks/useAdsInsights";
import { AGES, AGE_ORDER, GENDERS, labelOf } from "../googleAdsUtils";
import { NotSynced } from "./InsightTable";
import { METRIC_COLUMNS } from "./insightColumns";

const GENDER_COLORS = { MALE: CHART_COLORS[0], FEMALE: CHART_COLORS[4], UNDETERMINED: "var(--chart-other)" };

const Part = ({ title, query, labels, order, colors }) => {
  if (query.isError) return <ErrorState message={`Couldn't load ${title.toLowerCase()}.`} onRetry={query.refetch} />;
  if (query.isLoading) return <Skeleton className="h-64" />;
  const rows = [...(query.data?.rows || [])].sort((a, b) =>
    order ? order.indexOf(a.key) - order.indexOf(b.key) : b.impressions - a.impressions,
  );
  const slices = rows
    .filter((r) => r.impressions > 0)
    .map((r, i) => ({
      name: labelOf(labels, r.key),
      value: r.impressions,
      color: colors?.[r.key] || CHART_COLORS[i % CHART_COLORS.length],
    }));

  return (
    <Card title={title} description="Share of impressions">
      {slices.length ? (
        <div className="space-y-4">
          <DonutChart data={slices} centerLabel="Impr." unit="impressions" height={170} />
          <DataTable
            columns={[
              { key: "key", header: title, render: (r) => <span className="font-medium">{labelOf(labels, r.key)}</span> },
              ...METRIC_COLUMNS.filter((c) => ["impressions", "clicks", "ctr", "cost", "conversions"].includes(c.key)),
            ]}
            rows={rows}
            rowKey={(r) => r.key}
          />
        </div>
      ) : (
        <EmptyState icon={Users} title={`No ${title.toLowerCase()} data`} description="Google shows age and gender for Display, Video and some Search campaigns." />
      )}
    </Card>
  );
};

// Age and gender of the people the ads showed to.
const DemographicsReport = ({ selection, range, onSync, syncing }) => {
  const age = useAdsInsights("age", selection, range);
  const gender = useAdsInsights("gender", selection, range);
  if (!age.isLoading && !age.synced) return <NotSynced what="Age and gender" onSync={onSync} syncing={syncing} />;
  return (
    <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
      <Part title="Age" query={age} labels={AGES} order={AGE_ORDER} />
      <Part title="Gender" query={gender} labels={GENDERS} colors={GENDER_COLORS} />
    </div>
  );
};

export default DemographicsReport;
