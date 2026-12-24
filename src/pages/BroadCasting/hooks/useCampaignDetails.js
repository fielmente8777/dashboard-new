import { useMemo, useState } from "react";
import useDebounce from "../../../hooks/useDebounce";
import { useGetCampaignDetailsQuery } from "../../../redux/api/broadcastApi";

const PAGE_SIZE = 20;

// One campaign plus a filtered, paged page of its recipients. The filter
// and search go to the server; changing either goes back to page 1.
export const useCampaignDetails = (id) => {
  const [status, setStatus] = useState("all");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const debouncedSearch = useDebounce(search.trim(), 400);

  const query = useGetCampaignDetailsQuery(
    {
      id,
      page,
      limit: PAGE_SIZE,
      status: status === "all" ? undefined : status,
      search: debouncedSearch || undefined,
    },
    { skip: !id },
  );

  // the campaign itself doesn't change with the filters: keep the last one
  // while a new page loads
  const { campaign, recipients = [], total = 0 } = query.currentData || {};
  const lastCampaign = query.data?.campaign;

  // Tab counts are what each tab lists (gian filters the same way), counted from the people
  // themselves: Sent = the message went out, Delivered = it arrived (read ones too), Read,
  // Failed, Not sent = refused before it went out. An older gian without `breakdown`: the
  // campaign's counters.
  const lastBreakdown = query.data?.breakdown;
  const tabs = useMemo(() => {
    const c = lastCampaign || {};
    const b = lastBreakdown;
    const count = (fromRows, counter) => (b ? b[fromRows] : c[counter]) || 0;
    return [
      { value: "all", label: "All", count: b ? b.total : c.totalRecipients },
      { value: "sent", label: "Sent", count: count("everSent", "sentCount") },
      { value: "delivered", label: "Delivered", count: count("everDelivered", "deliveredCount") },
      { value: "read", label: "Read", count: count("everRead", "readCount") },
      ...(b?.sent ? [{ value: "waiting", label: "No report yet", count: b.sent }] : []),
      { value: "failed", label: "Failed", count: count("failed", "failedCount") },
      ...(b?.failedBeforeSend ? [{ value: "not_sent", label: "Not sent", count: b.failedBeforeSend }] : []),
      // what they did after it (gian filters on repliedAt / tappedAt / clickedAt)
      { value: "replied", label: "Replied", count: count("replied", "repliedCount") },
      { value: "tapped", label: "Tapped", count: count("tapped", "tappedCount") },
      ...(c.linkUrl ? [{ value: "clicked", label: "Opened link", count: count("clicked", "clickedCount") }] : []),
    ];
  }, [lastCampaign, lastBreakdown]);

  return {
    campaign: campaign || lastCampaign,
    breakdown: lastBreakdown || null,
    recipients,
    total,
    totalPages: Math.ceil(total / PAGE_SIZE),
    page,
    setPage,
    status,
    setStatus: (value) => {
      setStatus(value);
      setPage(1);
    },
    search,
    setSearch: (value) => {
      setSearch(value);
      setPage(1);
    },
    tabs,
    loading: query.isLoading,
    tableLoading: query.isFetching,
    error: query.error,
    refetch: query.refetch,
  };
};
