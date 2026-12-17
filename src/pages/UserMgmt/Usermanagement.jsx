import {
  ConciergeBell,
  Search,
  ShieldCheck,
  UserPlus,
  Users,
  UserRound,
  UsersRound,
} from "lucide-react";
import { useState } from "react";
import { useSelector } from "react-redux";
import { Link } from "react-router-dom";
import Button from "../../components/ui/Button";
import Card from "../../components/ui/Card";
import { Input } from "../../components/ui/Field";
import Icon from "../../components/ui/Icon";
import Segmented from "../../components/ui/Segmented";
import StatCard from "../../components/ui/StatCard";
import { ErrorState } from "../../components/ui/States";
import Tabs from "../../components/ui/Tabs";
import { useGetTeamSeatsQuery } from "../../redux/api/teamApi";
import { plansPath } from "../../routes/paths";
import BulkAddMembersDialog from "./components/BulkAddMembersDialog";
import TeamActivity from "./components/TeamActivity";
import TeamTable from "./components/TeamTable";
import ViewerLogins from "./components/ViewerLogins";
import { useTeamMembers } from "./hooks/useTeamMembers";
import UserFormDialog from "./UserFormDialog";
import { seatLine } from "./seatRules";
import { formatMoney } from "../../utils/currency/CurrencyConverter.js";

const SCOPES = [
  { value: "location", label: "This location" },
  { value: "all", label: "All locations" },
];

const Usermanagement = () => {
  const authUser = useSelector((state) => state.userProfile.authUser);
  const canManage = Boolean(authUser?.isAdmin);
  const team = useTeamMembers(canManage);
  // users the plan pays for (only counted on a plan bought on the plans page)
  const seats = useGetTeamSeatsQuery(undefined, { skip: !canManage });
  const counted = canManage && seats.data?.enforced;
  const full = (count) => count.allowed >= 0 && count.used >= count.allowed;

  // null = closed, {} = add, { user } = edit
  const [dialog, setDialog] = useState(null);
  const [bulkOpen, setBulkOpen] = useState(false);
  const [view, setView] = useState("members"); // "members" | "activity"

  const addButton = (
    <div className="flex flex-wrap gap-2">
      <Button
        variant="secondary"
        icon={UsersRound}
        onClick={() => setBulkOpen(true)}
      >
        Add several
      </Button>
      <Button icon={UserPlus} onClick={() => setDialog({})}>
        Add member
      </Button>
    </div>
  );

  return (
    <div className="space-y-4">
      {counted ? (
        <div className="grid gap-3 sm:grid-cols-3">
          <StatCard label="Team size" value={team.stats.total} icon={Users} />
          <StatCard
            label={`Full users · ${seats.data.planName || "your plan"}`}
            value={seatLine(seats.data, "full")}
            icon={UserRound}
          />
          <StatCard label="Front-desk users" value={seatLine(seats.data, "front_desk")} icon={ConciergeBell} />
        </div>
      ) : (
        <div className="grid gap-3 sm:grid-cols-3">
          <StatCard label="Team size" value={team.stats.total} icon={Users} />
          <StatCard label="Admins" value={team.stats.admins} icon={ShieldCheck} />
          <StatCard label="Members" value={team.stats.members} icon={UserRound} />
        </div>
      )}

      {counted && (full(seats.data.full) || full(seats.data.frontDesk)) && (
        <p className="flex flex-wrap items-center gap-x-2 rounded-lg border border-app-border! bg-app-surface-secondary px-3 py-2 text-sm text-app-text-muted">
          {full(seats.data.full)
            ? "Every full-user place on your plan is taken."
            : "Every front-desk place on your plan is taken."}{" "}
          Extra full users are {formatMoney(seats.data.extraUserPrice, { approx: true })}/month, front-desk users {formatMoney(seats.data.frontDeskUserPrice, { approx: true })}/month.
          <Link to={plansPath()} className="font-semibold text-primary hover:underline">
            Add users
          </Link>
        </p>
      )}

      {canManage && (
        <Tabs
          tabs={[
            { value: "members", label: "Members" },
            { value: "activity", label: "Activity" },
          ]}
          value={view}
          onChange={setView}
        />
      )}

      {view === "activity" && canManage ? (
        <TeamActivity />
      ) : (
        <>
        <Card
          title="Team members"
          description="People who can sign in to this dashboard and what they can use at each location."
          actions={canManage && addButton}
        >
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div className="relative w-full sm:w-72">
              <Icon
                icon={Search}
                tone="faint"
                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2"
              />
              <Input
                type="search"
                placeholder="Search name, email or phone"
                aria-label="Search team members"
                className="pl-9"
                value={team.search}
                onChange={(e) => team.setSearch(e.target.value)}
              />
            </div>
            <Segmented
              label="Show members of"
              options={SCOPES}
              value={team.scope}
              onChange={team.setScope}
            />
          </div>

          {team.users.isError ? (
            <ErrorState
              message="Could not load the team members."
              onRetry={team.users.refetch}
            />
          ) : (
            <TeamTable
              members={team.members}
              hid={team.hid}
              loading={team.users.isLoading}
              canManage={canManage}
              hasFilter={Boolean(team.search.trim())}
              onAdd={addButton}
              onEdit={(user) => setDialog({ user })}
              onRemove={team.removeUser}
            />
          )}
        </Card>
        {/* owners and admins: read-only sign-ins for people outside the hotel (e.g. their agency) */}
        {canManage && <ViewerLogins />}
        </>
      )}

      {canManage && (
        <BulkAddMembersDialog
          open={bulkOpen}
          onClose={() => setBulkOpen(false)}
        />
      )}

      <UserFormDialog
        open={Boolean(dialog)}
        user={dialog?.user}
        onClose={() => setDialog(null)}
      />
    </div>
  );
};

export default Usermanagement;
