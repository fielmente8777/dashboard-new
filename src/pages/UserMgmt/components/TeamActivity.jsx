import { Activity, LogIn, MousePointerClick, ShieldCheck, UserCog } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import Button from "../../../components/ui/Button";
import Card from "../../../components/ui/Card";
import { Input } from "../../../components/ui/Field";
import { ErrorState } from "../../../components/ui/States";
import { getApiErrorMessage } from "../../../redux/api/baseApi";
import { useGetTeamActivityQuery } from "../../../redux/api/teamApi";

const ACTION_TEXT = {
  "member.signed_in": "Signed in",
  "member.signed_out": "Signed out",
  "team.member_added": "Added a team member",
  "team.member_updated": "Changed a team member",
  "team.member_removed": "Removed a team member",
  "team.welcome_email_requested": "Sent a sign-in email",
};

const dayFormat = new Intl.DateTimeFormat("en-IN", { weekday: "long", day: "numeric", month: "long", year: "numeric" });
const timeFormat = new Intl.DateTimeFormat("en-IN", { timeStyle: "short" });

const describe = (item) => {
  if (item.summary) return item.summary;
  if (item.action === "dashboard.action") return item.details?.label ? `Saved: ${item.details.label}` : "Made a change";
  return ACTION_TEXT[item.action] || item.action;
};

const who = (actor) =>
  actor?.kind === "staff"
    ? `${actor.email || "Eazotel"} (Eazotel support)`
    : actor?.name
      ? `${actor.name} · ${actor.email || ""}`
      : actor?.email || "Someone";

const iconFor = (item) =>
  item.actor?.kind === "staff"
    ? ShieldCheck
    : item.action === "member.signed_in"
      ? LogIn
      : item.action.startsWith("team.")
        ? UserCog
        : MousePointerClick;

// What the team did in this dashboard, newest first: sign-ins, team changes, lead stage
// changes (with the time a lead was converted) and every other change saved. Grouped by day,
// searchable by person or action, older pages on demand. Only admins see it.
const TeamActivity = () => {
  const [before, setBefore] = useState(undefined);
  const [items, setItems] = useState([]);
  const [search, setSearch] = useState("");
  const page = useGetTeamActivityQuery({ before, limit: 50 });

  useEffect(() => {
    if (!page.data) return;
    setItems((current) => {
      const seen = new Set(current.map((i) => i.id));
      // a refetch of the first page (after a change) starts the list again
      if (!before) return page.data.items;
      return [...current, ...page.data.items.filter((i) => !seen.has(i.id))];
    });
  }, [page.data, before]);

  const groups = useMemo(() => {
    const q = search.trim().toLowerCase();
    const shown = q
      ? items.filter((i) => [describe(i), i.actor?.name, i.actor?.email].some((v) => v?.toLowerCase().includes(q)))
      : items;
    const out = [];
    shown.forEach((item) => {
      const day = dayFormat.format(new Date(item.at));
      const last = out[out.length - 1];
      if (last?.day === day) last.items.push(item);
      else out.push({ day, items: [item] });
    });
    return out;
  }, [items, search]);

  return (
    <Card
      title="Team activity"
      description="What everyone did in this dashboard: sign-ins, team changes, lead stage changes and other saved changes."
    >
      <div className="mb-4 w-full sm:w-72">
        <Input
          type="search"
          placeholder="Search person or action"
          aria-label="Search activity"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>

      {page.isError && !items.length ? (
        <ErrorState message={getApiErrorMessage(page.error, "Could not load the activity.")} onRetry={page.refetch} />
      ) : page.isLoading ? (
        <p className="py-10 text-center text-sm text-app-text-muted">Loading activity...</p>
      ) : groups.length === 0 ? (
        <div className="flex flex-col items-center gap-2 py-10 text-center text-sm text-app-text-muted">
          <Activity size={22} />
          {search ? "Nothing matches that search." : "Nothing recorded yet. New activity shows here as your team works."}
        </div>
      ) : (
        <div className="space-y-5">
          {groups.map((group) => (
            <section key={group.day}>
              <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-app-text-muted">{group.day}</h3>
              <ol className="space-y-1 border-l border-app-border! pl-4">
                {group.items.map((item) => {
                  const ItemIcon = iconFor(item);
                  return (
                    <li key={item.id} className="relative rounded-lg px-2 py-1.5 hover:bg-app-surface-secondary">
                      <span className="absolute -left-[27px] top-2 flex size-5 items-center justify-center rounded-full bg-app-surface ring-1 ring-app-border">
                        <ItemIcon size={11} className="text-primary" />
                      </span>
                      <div className="flex items-start gap-3">
                        <p className="flex-1 text-sm">{describe(item)}</p>
                        <span className="shrink-0 text-xs tabular-nums text-app-text-muted">
                          {timeFormat.format(new Date(item.at))}
                        </span>
                      </div>
                      <p className="text-xs text-app-text-muted">{who(item.actor)}</p>
                    </li>
                  );
                })}
              </ol>
            </section>
          ))}
          {page.data?.nextCursor && (
            <div className="flex justify-center">
              <Button variant="secondary" size="sm" loading={page.isFetching} onClick={() => setBefore(page.data.nextCursor)}>
                Show older
              </Button>
            </div>
          )}
        </div>
      )}
    </Card>
  );
};

export default TeamActivity;
