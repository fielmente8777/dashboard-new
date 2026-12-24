import { Check, CheckCircle2, ChevronsUpDown, FlaskConical, PauseCircle, Plus, Search } from "lucide-react";
import { useState } from "react";
import { useSelector } from "react-redux";
import { useToast } from "../../context/ToastContext";
import { useLocationSwitcher } from "../../hooks/useLocationSwitcher";
import { signedInEmail, useClientAccounts } from "./hooks/useClientAccounts";
import { useClientListPrefs } from "./clientListPrefs";
import HotelAvatar from "../ui/HotelAvatar";

const formatAddress = (location) =>
  [location?.city, location?.state, location?.country]
    .filter(Boolean)
    .join(", ");

const optionClassName =
  "flex w-full items-start gap-2 rounded-lg px-3 py-2 text-left transition-colors";

const LocationSwitcher = ({ collapsed, onExpand, onAddLocation }) => {
  const [isOpen, setIsOpen] = useState(false);
  // active | inactive | test | all. The owner wants only active clients listed by default.
  const [chosenFilter, setStatusFilter] = useState("active");
  const { showToast } = useToast();
  const { authUser, loading } = useSelector((state) => state.userProfile);
  const { hid, locations, currentLocation, switchLocation } =
    useLocationSwitcher();
  const {
    isOwner,
    problem,
    retry,
    clients,
    isCurrentClient,
    switchingTo,
    search,
    setSearch,
    switchClient,
  } = useClientAccounts();
  const accountName = useSelector(
    (state) => state.userProfile.user?.Profile?.hotelName,
  );

  const canAddLocation = authUser?.isAdmin && !isOwner;
  const title =
    currentLocation?.local || accountName || "Select location";
  // the property's logo (website footer logo), else its first letter
  const avatarName = currentLocation?.local || accountName || "?";
  const logoUrl = currentLocation?.logoUrl || null;

  // the lists this login shows (Settings > Client list); a list turned off can't be picked
  const allowedLists = useClientListPrefs(signedInEmail());
  const statusFilter = allowedLists.includes(chosenFilter) ? chosenFilter : allowedLists[0];

  const isActive = (client) => client?.active !== false;
  // Active / Inactive are real clients only; the team's own test dashboards have their own chip
  const realClients = clients.filter((client) => !client.test);
  const testCount = clients.length - realClients.length;
  const activeCount = realClients.filter(isActive).length;
  const shownClients = clients.filter((client) => {
    if (statusFilter === "all") return true;
    if (statusFilter === "test") return client.test;
    if (client.test) return false;
    return statusFilter === "active" ? isActive(client) : !isActive(client);
  });
  const filters = [
    { value: "active", label: "Active", count: activeCount },
    { value: "inactive", label: "Inactive", count: realClients.length - activeCount },
    ...(testCount > 0 ? [{ value: "test", label: "Test", count: testCount }] : []),
    { value: "all", label: "All", count: clients.length },
  ].filter(({ value }) => allowedLists.includes(value));
  // a search that only matches clients in another list: offer to show them
  const elsewhere = allowedLists.includes("all") && statusFilter !== "all" && search.trim() && shownClients.length === 0 ? clients.length : 0;

  // close the list once the dashboard has moved to the other account
  const handleSwitch = async (client) => {
    if (await switchClient(client)) {
      setIsOpen(false);
      setStatusFilter(allowedLists[0]);
    }
  };

  const handleSelect = (location) => {
    switchLocation(location.hid);
    setIsOpen(false);
    showToast({ message: `Switched to ${location.local}`, type: "success" });
  };

  if (loading) {
    return <div className="h-14 animate-pulse rounded-lg bg-white/[0.06]" />;
  }

  // icon rail: one button that opens the full sidebar with the list showing
  if (collapsed) {
    return (
      <button
        type="button"
        title={title}
        aria-label={`Location: ${title}`}
        onClick={() => {
          onExpand();
          setIsOpen(true);
        }}
        className="mx-auto flex size-10 items-center justify-center rounded-lg ring-1 ring-white/10 transition hover:brightness-110"
      >
        <HotelAvatar name={avatarName} logoUrl={logoUrl} className="size-10 rounded-lg text-sm" alt="" />
      </button>
    );
  }

  return (
    <div className="rounded-lg border border-white/10! bg-white/[0.04]">
      <button
        type="button"
        aria-expanded={isOpen}
        onClick={() => setIsOpen((prev) => !prev)}
        className="flex w-full items-center gap-3 rounded-lg p-2 text-left transition-colors hover:bg-white/[0.06]"
      >
        <HotelAvatar name={avatarName} logoUrl={logoUrl} className="size-9 rounded-md text-sm" alt="" />

        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-semibold capitalize leading-snug text-white">
            {title}
          </span>
          {formatAddress(currentLocation) && (
            <span className="block truncate text-xs leading-snug text-white/50">
              {formatAddress(currentLocation)}
            </span>
          )}
        </span>

        <ChevronsUpDown size={15} className="shrink-0 text-white/45" />
      </button>

      {isOpen && (
        <div className="space-y-1 px-2 pb-2">
          <div className="-mx-2 mb-2 h-px bg-white/10" />

          {problem === "signin" && (
            <p className="mb-1 rounded-lg bg-white/10 px-3 py-2 text-xs leading-relaxed text-white/75">
              To see client accounts, sign out and sign in again.
            </p>
          )}
          {problem === "failed" && (
            <div className="mb-1 rounded-lg bg-white/10 px-3 py-2 text-xs leading-relaxed text-white/75">
              Client accounts didn&apos;t load.{" "}
              <button type="button" onClick={retry} className="font-semibold text-white underline">
                Try again
              </button>
            </div>
          )}

          {isOwner && (
            <div className="relative mb-1">
              <Search
                size={14}
                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-white/40"
              />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Name, email, phone, city…"
                aria-label="Search accounts"
                className="h-9 w-full rounded-lg bg-white/10 pl-8 pr-3 text-sm text-white outline-none placeholder:text-white/40 focus:ring-1 focus:ring-ternary"
              />
            </div>
          )}

          {isOwner && filters.length > 1 && clients.length > 0 && (
            <div className="mb-1 grid grid-cols-2 gap-1" role="group" aria-label="Show clients">
              {filters.map(({ value, label, count }) => (
                <button
                  key={value}
                  type="button"
                  aria-pressed={statusFilter === value}
                  onClick={() => setStatusFilter(value)}
                  className={`flex min-w-0 items-center justify-center gap-1 whitespace-nowrap rounded-md px-1.5 py-1 text-[11px] font-medium transition-colors ${
                    statusFilter === value ? "bg-white/15 text-white" : "text-white/55 hover:bg-white/10 hover:text-white"
                  }`}
                >
                  {value === "active" && <span className="size-1.5 rounded-full bg-emerald-400" />}
                  {value === "inactive" && <span className="size-1.5 rounded-full bg-rose-400" />}
                  {label}
                  <span className="tabular-nums text-white/45">{count}</span>
                </button>
              ))}
            </div>
          )}

          <div className="max-h-64 space-y-1 overflow-y-auto scrollbar-hidden">
            {isOwner && (search.trim() || statusFilter !== "all") && shownClients.length === 0 && (
              <p className="px-3 py-2 text-xs text-white/50">
                {search.trim()
                  ? `No ${statusFilter === "all" ? "" : `${statusFilter} `}account matches "${search.trim()}"`
                  : `No ${statusFilter === "test" ? "test" : statusFilter} accounts`}
                {elsewhere > 0 && (
                  <button type="button" onClick={() => setStatusFilter("all")} className="ml-1 font-semibold text-white underline">
                    Search all clients
                  </button>
                )}
              </p>
            )}
            {isOwner &&
              shownClients.map((client) => {
                const active = isActive(client);
                const hotel = Object.values(client?.hotels || {})[0];
                const isCurrent = isCurrentClient(client);
                const isSwitching = switchingTo === client?.hotelName;

                return (
                  <button
                    key={client?.ndid || client?.hotelName}
                    type="button"
                    onClick={() => handleSwitch(client)}
                    title={
                      client.test
                        ? "Test account: an Eazotel team member's own dashboard"
                        : active
                          ? "Active: services running"
                          : "Inactive: paused or subscription ended"
                    }
                    disabled={Boolean(switchingTo)}
                    className={`${optionClassName} ${isCurrent ? "bg-white/10" : "hover:bg-white/10"} ${switchingTo && !isSwitching ? "opacity-50" : ""}`}
                  >
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center gap-1.5">
                        <span className={`truncate text-sm font-medium ${active ? "text-white" : "text-white/55"}`}>
                          {client?.hotelName}
                        </span>
                        {client.test ? (
                          <span className="inline-flex shrink-0 items-center gap-0.5 rounded-full bg-sky-400/15 px-1.5 py-px text-[10px] font-medium text-sky-300">
                            <FlaskConical size={10} aria-hidden /> Test
                          </span>
                        ) : active ? (
                          <span className="inline-flex shrink-0 items-center gap-0.5 rounded-full bg-emerald-400/15 px-1.5 py-px text-[10px] font-medium text-emerald-300">
                            <CheckCircle2 size={10} aria-hidden /> Active
                          </span>
                        ) : (
                          <span className="inline-flex shrink-0 items-center gap-0.5 rounded-full bg-rose-400/15 px-1.5 py-px text-[10px] font-medium text-rose-300">
                            <PauseCircle size={10} aria-hidden /> Inactive
                          </span>
                        )}
                      </span>
                      <span className="block truncate text-xs text-white/60">
                        {formatAddress(hotel)}
                      </span>
                      {search.trim() && client?.hotelEmail && (
                        <span className="block truncate text-xs text-white/40">
                          {client.hotelEmail}
                        </span>
                      )}
                    </span>
                    {isSwitching ? (
                      <span className="mt-0.5 size-4 shrink-0 animate-spin rounded-full border-2 border-white/30 border-t-white" />
                    ) : (
                      isCurrent && (
                        <Check size={16} className="mt-0.5 text-ternary" />
                      )
                    )}
                  </button>
                );
              })}

            {locations.map((location) => {
              const isCurrent = String(location.hid) === String(hid);

              return (
                <button
                  key={location.hid}
                  type="button"
                  disabled={isCurrent}
                  onClick={() => handleSelect(location)}
                  className={`${optionClassName} ${isCurrent ? "cursor-default bg-white/10" : "hover:bg-white/10"}`}
                >
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium capitalize text-white">
                      {location.local}
                    </span>
                    <span className="block truncate text-xs text-white/60">
                      {formatAddress(location)}
                    </span>
                  </span>
                  {isCurrent && (
                    <Check size={16} className="mt-0.5 text-ternary" />
                  )}
                </button>
              );
            })}
          </div>

          {canAddLocation && (
            <button
              type="button"
              onClick={onAddLocation}
              className="mt-1 flex h-9 w-full items-center justify-center gap-2 rounded-md border border-dashed border-white/25! text-sm font-medium text-white/80 transition-colors hover:border-white/40! hover:bg-white/[0.06] hover:text-white"
            >
              <Plus size={15} /> Add new location
            </button>
          )}
        </div>
      )}
    </div>
  );
};

export default LocationSwitcher;
