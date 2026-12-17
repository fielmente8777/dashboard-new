import { MessageSquareHeart, Star } from "lucide-react";
import { useEffect, useState } from "react";
import { useSelector } from "react-redux";
import Icon from "../../components/ui/Icon";
import PageShell from "../../components/ui/PageShell";
import StatCard from "../../components/ui/StatCard";
import { EmptyState, ErrorState, Skeleton } from "../../components/ui/States";
import TablePagination from "../../components/ui/TablePagination";
import { useGetGuestFeedbackQuery } from "../../redux/api/grmApi";
import { selectHid } from "../../redux/slice/UserSlice";

// What guests said at check-out on the guest request app (GRM): the app signs them out at the
// hotel's check-out time and asks for a rating and a few words. One review per booking.
const LIMIT = 20;

const Stars = ({ rating }) => (
  <span className="inline-flex items-center gap-0.5" aria-label={`${rating} out of 5`}>
    {[1, 2, 3, 4, 5].map((n) => (
      <Icon key={n} icon={Star} size="sm" className={n <= rating ? "fill-amber-400 text-amber-400" : "text-app-text-faint"} />
    ))}
  </span>
);

const when = (value) =>
  value ? new Date(value).toLocaleString("en-IN", { day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit" }) : "";

const Feedback = () => {
  const hid = useSelector(selectHid);
  const [page, setPage] = useState(1);
  const feedback = useGetGuestFeedbackQuery({ hid, page }, { skip: !hid, refetchOnMountOrArgChange: true });

  useEffect(() => setPage(1), [hid]);

  const items = feedback.data?.items || [];
  const total = feedback.data?.total || 0;
  const average = feedback.data?.average;

  return (
    <PageShell
      title="Guest feedback"
      description="Reviews guests leave on the request app when their stay ends. They are asked automatically at check-out."
    >
      {feedback.isError && <ErrorState message="Could not load the feedback." onRetry={feedback.refetch} />}
      {!feedback.isError && (feedback.isLoading || feedback.isUninitialized) && <Skeleton className="h-64" />}

      {feedback.isSuccess && (
        <>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <StatCard label="Reviews" value={String(total)} icon={MessageSquareHeart} />
            <StatCard label="Average rating" value={average == null ? "—" : `${average} / 5`} icon={Star} />
          </div>

          {items.length === 0 ? (
            <EmptyState
              icon={MessageSquareHeart}
              title="No feedback yet"
              description="When a guest's stay ends, the request app asks them to rate it. Their reviews show here."
            />
          ) : (
            <div className="anim-stagger space-y-3">
              {items.map((f) => (
                <div key={`${f.bookingId}-${f.updatedAt}`} className="rounded-xl border border-app-border! bg-app-surface p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-app-text">{f.guestName || "Guest"}</p>
                      <p className="text-xs text-app-text-muted">
                        Room {f.roomNumber || "—"} · #{f.bookingId}
                        {f.guestPhoneNumber ? ` · ${f.guestPhoneNumber}` : ""}
                      </p>
                    </div>
                    <div className="text-right">
                      <Stars rating={Number(f.rating) || 0} />
                      <p className="text-xs text-app-text-muted">{when(f.updatedAt || f.createdAt)}</p>
                    </div>
                  </div>
                  {f.comment && <p className="mt-3 whitespace-pre-wrap text-sm text-app-text">{f.comment}</p>}
                  {f.suggestion && (
                    <p className="mt-2 whitespace-pre-wrap rounded-lg bg-app-surface-secondary px-3 py-2 text-xs text-app-text-muted">
                      Suggestion: {f.suggestion}
                    </p>
                  )}
                </div>
              ))}
            </div>
          )}

          <TablePagination page={page} total={total} limit={LIMIT} onPageChange={setPage} itemLabel="reviews" />
        </>
      )}
    </PageShell>
  );
};

export default Feedback;
