import { Activity, ChevronRight, Eye, LogIn, MousePointerClick, UserCog } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import Button from "../../../components/ui/Button";
import Card from "../../../components/ui/Card";
import { Input } from "../../../components/ui/Field";
import { ErrorState } from "../../../components/ui/States";
import { getApiErrorMessage } from "../../../redux/api/baseApi";
import { useGetTeamActivityQuery } from "../../../redux/api/teamApi";
import { useGetTeamUsersQuery } from "../../../redux/api/usersApi";
import { useGetViewersQuery } from "../../../redux/api/viewersApi";
import ActivityDetailDialog from "./ActivityDetailDialog";

const ACTION_TEXT = {
  "member.signed_in": "Signed in",
  "member.signed_out": "Signed out",
  "team.member_added": "Added a team member",
  "team.member_updated": "Changed a team member",
  "team.member_removed": "Removed a team member",
  "team.welcome_email_requested": "Sent a sign-in email",
  "viewer.page_opened": "Opened a page",
  "viewer.leads_exported": "Exported leads",
  "viewer.lead_opened": "Opened a lead",
  "viewer.recording_played": "Played a call recording",
  "viewer.export_code_requested": "Asked for the export code",
};

const dayFormat = new Intl.DateTimeFormat("en-IN", { weekday: "long", day: "numeric", month: "long", year: "numeric" });
const timeFormat = new Intl.DateTimeFormat("en-IN", { timeStyle: "short" });

const describe = (item) => {
  if (item.summary) return item.summary;
  if (item.action === "dashboard.action") return item.details?.label ? `Saved: ${item.details.label}` : "Made a change";
  return ACTION_TEXT[item.action] || item.action;
};

const who = (actor) => (actor?.name ? `${actor.name} · ${actor.email || ""}` : actor?.email || "Someone");

// the user id the server keys the log by (nexon sends _id as { $oid })
const userId = (user) => String(user?._id?.$oid || user?._id || "");

const iconFor = (item) =>
  item.action.startsWith("viewer.") || item.details?.viewer
    ? Eye
    : item.action === "member.signed_in"
      ? LogIn
      : item.action.startsWith("team.")
        ? UserCog
        : MousePointerClick;

// What this hotel's own team did in the dashboard, newest first: sign-ins, team changes,
// lead stage changes and every other change saved. Anything Eazotel staff did is not here
// (the server leaves it out; it is for the admin console). Grouped by day, one team member
// or everyone, searchable, older pages on demand. Only admins see it.
const TeamActivity = () => {
  const [before, setBefore] = useState(undefined);
  const [items, setItems] = useState([]);
  const [search, setSearch] = useState("");
  const [member, setMember] = useState("");
  const { data: teamUsers = [] } = useGetTeamUsersQuery();
  // view-only logins: their own entries in the person filter, and property names for the details
  const viewersPage = useGetViewersQuery();
  const viewers = viewersPage.data?.viewers || [];
  const properties = viewersPage.data?.properties || [];
  const [open, setOpen] = useState(null); // the line shown in detail
  const page = useGetTeamActivityQuery({ before, member, limit: 50 });

  const pickMember = (id) => {
    // a new person starts the list again from the newest line
    setMember(id);
    setBefore(undefined);
    setItems([]);
  };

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
      description="What your team did in this dashboard: sign-ins, team changes, lead stage changes and other saved changes."
    >
      <div className="mb-4 flex flex-wrap gap-3">
        <select
          aria-label="Team member"
          value={member}
          onChange={(e) => pickMember(e.target.value)}
          className="h-9 w-full rounded-lg border border-app-border! bg-app-surface px-3 text-sm outline-none focus:border-primary! sm:w-64"
        >
          <option value="">Everyone on the team</option>
          {teamUsers
            .filter((u) => userId(u))
            .map((u) => (
              <option key={userId(u)} value={userId(u)}>
                {u.displayName || u.userName || u.emailId}
              </option>
            ))}
          {viewers.length > 0 && (
            <optgroup label="View-only logins">
              {viewers.map((v) => (
                <option key={v.userId} value={v.userId}>
                  {v.name} ({v.loginId})
                </option>
              ))}
            </optgroup>
          )}
        </select>
        <div className="w-full sm:w-72">
          <Input
            type="search"
            placeholder="Search action"
            aria-label="Search activity"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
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
                    <li key={item.id} className="relative">
                      <span className="absolute -left-[27px] top-2 flex size-5 items-center justify-center rounded-full bg-app-surface ring-1 ring-app-border">
                        <ItemIcon size={11} className="text-primary" />
                      </span>
                      {/* the whole line opens its details */}
                      <button
                        type="button"
                        onClick={() => setOpen(item)}
                        className="group block w-full rounded-lg px-2 py-1.5 text-left hover:bg-app-surface-secondary focus-visible:outline-2 focus-visible:outline-app-focus"
                      >
                        <span className="flex items-start gap-3">
                          <span className="flex-1 text-sm text-app-text">{describe(item)}</span>
                          <span className="shrink-0 text-xs tabular-nums text-app-text-muted">
                            {timeFormat.format(new Date(item.at))}
                          </span>
                          <ChevronRight size={14} className="mt-0.5 shrink-0 text-app-text-faint opacity-0 transition group-hover:opacity-100" />
                        </span>
                        <span className="block text-xs text-app-text-muted">{who(item.actor)}</span>
                      </button>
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
      <ActivityDetailDialog item={open} describe={describe} properties={properties} onClose={() => setOpen(null)} />
    </Card>
  );
};

export default TeamActivity;
