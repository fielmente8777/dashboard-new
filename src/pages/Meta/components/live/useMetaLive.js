import { useEffect, useState } from "react";
import { useGetMetaLiveQuery, useLazyGetMetaLiveQuery } from "../../../../redux/api/metaReportApi";

// while gian reads Meta behind an older copy (`updating`), ask again this often, at most this many times
const POLL_MS = 8_000;
const MAX_POLLS = 15;

// The live Meta snapshot for a property and dates, plus a Refresh that asks gian to read
// Meta again (gian ignores it when its copy is under 2 minutes old). A copy read earlier comes
// back at once with `updating`; the hook then asks again until the new numbers are in.
const useMetaLive = ({ hid, since, until, skip = false }) => {
  const args = { hid, since, until };
  const off = skip || !hid || !since || !until;
  const [polls, setPolls] = useState(0);
  const query = useGetMetaLiveQuery(args, { skip: off });
  const updating = Boolean(query.data?.updating);
  const polling = updating && polls < MAX_POLLS;

  // new dates: count the polls again
  useEffect(() => setPolls(0), [hid, since, until]);

  useEffect(() => {
    if (!polling || off) return undefined;
    const timer = setTimeout(() => {
      setPolls((n) => n + 1);
      query.refetch();
    }, POLL_MS);
    return () => clearTimeout(timer);
    // query.refetch changes identity every render; the data is what moves the timer on
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [polling, off, query.data, polls]);

  const [trigger, refreshing] = useLazyGetMetaLiveQuery();
  return {
    ...query,
    updating: polling,
    isRefreshing: refreshing.isFetching,
    refresh: () => trigger({ ...args, refresh: true }),
  };
};

export default useMetaLive;
