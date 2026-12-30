import Card from "../../../../components/ui/Card";
import { ErrorState, Skeleton } from "../../../../components/ui/States";
import { getApiErrorMessage } from "../../../../redux/api/baseApi";
import { useGetMetaSignalsQuery } from "../../../../redux/api/metaSignalsApi";
import CrmEventsCard from "./CrmEventsCard";
import PixelCard from "./PixelCard";

// Meta insights › Pixel and CRM: attach the Pixel, and send lead stages and bookings back to Meta.
const PixelCrmTab = ({ hid }) => {
  const { data, error, isError, refetch } = useGetMetaSignalsQuery(hid, { skip: !hid });
  if (isError) return <ErrorState message={getApiErrorMessage(error, "Could not load your Pixel settings.")} onRetry={refetch} />;
  if (!data) return <Card><Skeleton className="h-40 w-full" /></Card>;
  return (
    <div className="space-y-4">
      <PixelCard hid={hid} data={data} />
      <CrmEventsCard hid={hid} data={data} />
    </div>
  );
};

export default PixelCrmTab;
