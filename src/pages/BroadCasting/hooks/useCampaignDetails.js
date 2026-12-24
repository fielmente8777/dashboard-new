import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import useDebounce from "../../../hooks/useDebounce";
import { useGetCampaignDetailsQuery } from "../../../redux/api/broadcastApi";

const PAGE_SIZE = 20;

// One campaign plus its recipients as an endless list (owner, 2026-12-25: "load on scroll, like
// Facebook"): gian still answers 20 at a time; each next 20 is added below when the list's end
// comes into view. A new tab or search starts again from the top; Refresh reloads from the
// top too (gian lists people in a fixed order, so nobody repeats or goes missing).
export const useCampaignDetails = (id) => {
  const [status, setStatus] = useState("all");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  // a new number makes a fresh request (Refresh), past the cache of what was already loaded
  const [fresh, setFresh] = useState(0);
  // page number -> its rows, for the current tab / search / refresh
  const [pages, setPages] = useState({});
  const debouncedSearch = useDebounce(search.trim(), 400);

  const query = useGetCampaignDetailsQuery(
    {
      id,
      page,
      limit: PAGE_SIZE,
      status: status === "all" ? undefined : status,
      search: debouncedSearch || undefined,
      fresh,
    },
    { skip: !id },
  );

  // the rows of the page that just came in join the list
  const current = query.currentData;
  useEffect(() => {
    if (!current) return;
    setPages((prev) => (page === 1 ? { 1: current.recipients } : { ...prev, [page]: current.recipients }));
  }, [current, page]);

  // starts the list again from the top (new tab, new search, Refresh)
  const restart = useCallback(() => {
    setPages({});
    setPage(1);
  }, []);
  // a new search (not the first render: a list already in the cache must stay)
  const lastSearch = useRef(debouncedSearch);
  useEffect(() => {
    if (lastSearch.current === debouncedSearch) return;
    lastSearch.current = debouncedSearch;
    restart();
  }, [debouncedSearch, restart]);

  const recipients = useMemo(() => {
    const seen = new Set();
    return Object.keys(pages)
      .map(Number)
      .sort((a, b) => a - b)
      .flatMap((n) => pages[n])
      .filter((row) => (seen.has(row._id) ? false : seen.add(row._id)));
  }, [pages]);

  // the campaign doesn't change with the filters: keep the last one while a page loads
  const lastCampaign = query.data?.campaign;
  const lastBreakdown = query.data?.breakdown;
  const total = current?.total ?? query.data?.total ?? 0;
  const hasMore = recipients.length < total;

  const loadMore = useCallback(() => {
    if (query.isFetching || !hasMore) return;
    setPage((p) => p + 1);
  }, [query.isFetching, hasMore]);

  // Tabs follow WhatsApp's own reports (the owner's team, 2026-12-25): Sent = WhatsApp said sent
  // (or delivered / read), Delivered, Read, Waiting = no report from WhatsApp yet, Failed =
  // WhatsApp reported it failed, Not sent = it never reached WhatsApp. An older gian without
  // `breakdown`: the campaign's counters.
  const tabs = useMemo(() => {
    const c = lastCampaign || {};
    const b = lastBreakdown;
    const count = (fromRows, counter) => (b ? b[fromRows] : c[counter]) || 0;
    const waiting = b ? (b.waiting || 0) + (b.noReport ?? b.sent ?? 0) : 0;
    // each tab says in one line who is in it; Failed, Not sent and Wrong number never overlap
    return [
      { value: "all", label: "All", count: b ? b.total : c.totalRecipients, hint: "Everyone in this campaign." },
      { value: "sent", label: "Sent", count: count("waSent", "sentCount"), hint: "WhatsApp reported these as sent (delivered and read ones too)." },
      { value: "delivered", label: "Delivered", count: count("everDelivered", "deliveredCount"), hint: "WhatsApp reported the message reached their phone (read ones too)." },
      { value: "read", label: "Read", count: count("everRead", "readCount"), hint: "WhatsApp reported they opened the message." },
      ...(waiting
        ? [{ value: "waiting", label: "Waiting for WhatsApp", count: waiting, hint: "Still in our sending queue, or WhatsApp took it and hasn't reported back yet. It usually clears in minutes." }]
        : []),
      { value: "failed", label: "Failed", count: b ? (b.waFailed ?? b.failedAfterSend) : c.failedCount, hint: "WhatsApp took the message and then reported it could not deliver it. The reason is Meta's." },
      ...((b?.notSent ?? b?.failedBeforeSend)
        ? [{ value: "not_sent", label: "Not sent", count: b.notSent ?? b.failedBeforeSend, hint: "Never went out: the campaign stopped before these, or Meta refused the request. Resend or Restart sends them." }]
        : []),
      ...(b?.wrong
        ? [{ value: "wrong", label: "Wrong number", count: b.wrong, hint: "Numbers WhatsApp can't deliver to (too short, not a mobile, placeholder digits). Never sent or charged: fix them in Leads or Contacts." }]
        : []),
      // what they did after it (gian filters on repliedAt / tappedAt / clickedAt)
      { value: "replied", label: "Replied", count: count("replied", "repliedCount"), hint: "Wrote back after the message reached them." },
      { value: "tapped", label: "Tapped", count: count("tapped", "tappedCount"), hint: "Tapped a quick-reply button in the message." },
      ...(c.linkUrl ? [{ value: "clicked", label: "Opened link", count: count("clicked", "clickedCount"), hint: "Opened the tracked link in the message." }] : []),
    ];
  }, [lastCampaign, lastBreakdown]);

  return {
    campaign: current?.campaign || lastCampaign,
    breakdown: lastBreakdown || null,
    recipients,
    total,
    hasMore,
    loadMore,
    status,
    setStatus: (value) => {
      setStatus(value);
      restart();
    },
    search,
    setSearch,
    tabs,
    loading: query.isLoading,
    // the first rows of a tab are on their way (the list is empty until they come)
    listLoading: query.isFetching && recipients.length === 0,
    // the next 20 are on their way
    loadingMore: query.isFetching && page > 1,
    tableLoading: query.isFetching,
    error: query.error,
    // from the top, with fresh numbers (after Refresh, Resend or Restart)
    refresh: () => {
      restart();
      setFresh((n) => n + 1);
    },
  };
};
