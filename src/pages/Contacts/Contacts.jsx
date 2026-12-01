import {
  ChevronRight,
  Mail,
  Pencil,
  Phone,
  Plus,
  Search,
  Send,
  Sparkles,
  Trash2,
  UserRound,
  Users,
  X,
} from "lucide-react";
import { useState } from "react";
import { useSearchParams } from "react-router-dom";
import useDebounce from "../../hooks/useDebounce";
import SendCampaignPopup from "../../components/Popup/SendCampaignPopup";
import { useContactActions } from "../../components/ContactActions/useContactActions";
import Badge from "../../components/ui/Badge";
import Button from "../../components/ui/Button";
import Chip from "../../components/ui/Chip";
import { Input } from "../../components/ui/Field";
import Icon from "../../components/ui/Icon";
import IconButton from "../../components/ui/IconButton";
import PageShell from "../../components/ui/PageShell";
import StatCard from "../../components/ui/StatCard";
import { EmptyState, ErrorState, Skeleton } from "../../components/ui/States";
import TablePagination from "../../components/ui/TablePagination";
import { useConfirm } from "../../context/ConfirmContext";
import { useApiAction } from "../../hooks/useApiAction";
import { getApiErrorMessage } from "../../redux/api/baseApi";
import {
  useDeleteContactMutation,
  useGetContactStatsQuery,
  useGetContactsQuery,
} from "../../redux/api/contactsApi";
import { formatDate } from "../../utils/formateDate";
import ContactFormDialog from "./components/ContactFormDialog";
import { PAGE_SIZE, getSourceLabel, getSourceTone } from "./constants";

const initials = (name) =>
  String(name || "?")
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((word) => word[0]?.toUpperCase())
    .join("") || "?";

// a steady colour per person, so the list is easy to scan
const AVATAR_TONES = [
  "bg-blue-500/15 text-blue-600 dark:text-blue-400",
  "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400",
  "bg-amber-500/15 text-amber-600 dark:text-amber-400",
  "bg-purple-500/15 text-purple-600 dark:text-purple-400",
  "bg-sky-500/15 text-sky-600 dark:text-sky-400",
  "bg-rose-500/15 text-rose-600 dark:text-rose-400",
];
const avatarTone = (seed) =>
  AVATAR_TONES[[...String(seed || "")].reduce((sum, c) => sum + c.charCodeAt(0), 0) % AVATAR_TONES.length];

const Avatar = ({ contact }) => (
  <span
    className={`flex size-9 shrink-0 items-center justify-center rounded-full text-xs font-semibold ${avatarTone(contact._id || contact.name)}`}
  >
    {initials(contact.name)}
  </span>
);

const Checkbox = ({ label, ...props }) => (
  <input
    type="checkbox"
    aria-label={label}
    onClick={(e) => e.stopPropagation()}
    className="size-4 shrink-0 cursor-pointer accent-blue-600"
    {...props}
  />
);

const SourceBadge = ({ value }) =>
  value ? <Badge tone={getSourceTone(value)}>{getSourceLabel(value)}</Badge> : <span className="text-app-text-faint">—</span>;

// their state on the newsletter list (Newsletters); "—" when they are not on it
const NewsletterBadge = ({ value }) =>
  value === "subscribed" ? (
    <Badge tone="green">Subscribed</Badge>
  ) : value === "unsubscribed" ? (
    <Badge tone="red">Unsubscribed</Badge>
  ) : (
    <span className="text-app-text-faint">—</span>
  );

// the newsletter groups an uploaded list put them in, e.g. "Christmas Spain"
const GroupNames = ({ groups }) =>
  groups?.length ? (
    <p className="mt-1 max-w-48 truncate text-xs text-app-text-muted" title={groups.join(", ")}>
      {groups.join(", ")}
    </p>
  ) : null;

const Contacts = () => {
  const { confirm } = useConfirm();
  const { callGuest, emailGuest } = useContactActions();
  const run = useApiAction();
  const [deleteContact] = useDeleteContactMutation();

  const [search, setSearch] = useState("");
  // ?source=… opens the page filtered (e.g. from the WhatsApp import card)
  const [searchParams] = useSearchParams();
  const [source, setSource] = useState(() => searchParams.get("source") || "");
  const [page, setPage] = useState(1);
  // the server pages, searches and filters (lakhs of contacts never come down at once)
  const term = useDebounce(search.trim(), 350);
  const contacts = useGetContactsQuery(
    { page, limit: PAGE_SIZE, search: term, source },
    { refetchOnMountOrArgChange: true },
  );
  const statsQuery = useGetContactStatsQuery(false, { refetchOnMountOrArgChange: true });
  const [selectedIds, setSelectedIds] = useState([]);
  const [campaignOpen, setCampaignOpen] = useState(false);
  // { contact } while the add / edit dialog is open (contact: null = new)
  const [editing, setEditing] = useState(null);

  const stats = statsQuery.data || { total: 0, withPhone: 0, withEmail: 0, recent: 0, sources: [] };
  // the source chips, most contacts first ("other" = no source saved)
  const sources = stats.sources.map(({ source: value, count }) => [value, count]);
  const pagination = contacts.data?.pagination || { total: 0, pages: 1 };
  const pageRows = contacts.data?.docs || [];
  const currentPage = page;
  const pageIds = pageRows.map((contact) => contact._id);
  const isPageSelected =
    pageIds.length > 0 && pageIds.every((id) => selectedIds.includes(id));

  const toggleOne = (id) =>
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );

  const togglePage = (checked) =>
    setSelectedIds((prev) => {
      const others = prev.filter((id) => !pageIds.includes(id));
      return checked ? [...others, ...pageIds] : others;
    });

  const handleDelete = async (contact) => {
    const confirmed = await confirm(
      `Delete ${contact.name || "this contact"}? This cannot be undone.`,
      { title: "Delete contact" },
    );
    if (!confirmed) return;

    const deleted = await run(deleteContact(contact._id), {
      success: "Contact deleted",
      error: "Could not delete the contact.",
    });
    if (deleted) {
      setSelectedIds((prev) => prev.filter((id) => id !== contact._id));
    }
  };

  const openContact = (contact) => setEditing({ contact });
  const filtering = Boolean(term || source);
  const loading = contacts.isLoading;
  const statsLoading = statsQuery.isLoading;

  const rowActions = (contact) => (
    <div className="flex items-center justify-end gap-0.5">
      <IconButton
        icon={Pencil}
        label="Edit contact"
        onClick={(e) => {
          e.stopPropagation();
          openContact(contact);
        }}
      />
      <IconButton
        icon={Trash2}
        label="Delete contact"
        tone="danger"
        onClick={(e) => {
          e.stopPropagation();
          handleDelete(contact);
        }}
      />
    </div>
  );

  const list = () => {
    if (loading) {
      return (
        <div className="space-y-2 p-4">
          {Array.from({ length: 6 }, (_, i) => (
            <Skeleton key={i} className="h-12 rounded-lg" />
          ))}
        </div>
      );
    }

    if (pageRows.length === 0) {
      return (
        <div className="p-4">
          {filtering ? (
            <EmptyState
              icon={Search}
              title="No contact matches"
              description="Try another name, number or source."
              action={
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => {
                    setSearch("");
                    setSource("");
                  }}
                >
                  Clear filters
                </Button>
              }
            />
          ) : (
            <EmptyState
              icon={Users}
              title="No contacts yet"
              description="Guests from your leads, website, Eazbot and calls are saved here. You can also add one yourself."
              action={
                <Button size="sm" icon={Plus} onClick={() => setEditing({ contact: null })}>
                  Add contact
                </Button>
              }
            />
          )}
        </div>
      );
    }

    return (
      <>
        {/* phones: one card per contact */}
        <ul className="divide-y divide-app-border! md:hidden">
          {pageRows.map((contact) => (
            <li key={contact._id}>
              <div
                role="button"
                tabIndex={0}
                onClick={() => openContact(contact)}
                onKeyDown={(e) => e.key === "Enter" && openContact(contact)}
                className="flex items-center gap-3 px-4 py-3 transition-colors active:bg-app-surface-secondary"
              >
                <Checkbox
                  label={`Select ${contact.name || "contact"}`}
                  checked={selectedIds.includes(contact._id)}
                  onChange={() => toggleOne(contact._id)}
                />
                <Avatar contact={contact} />
                <div className="min-w-0 flex-1">
                  <div className="flex min-w-0 items-center gap-2">
                    <p className="truncate text-sm font-medium text-app-text">
                      {contact.name || "Unnamed"}
                    </p>
                    {contact.added_from && <SourceBadge value={contact.added_from} />}
                    {contact.newsletter && <NewsletterBadge value={contact.newsletter} />}
                  </div>
                  <p className="truncate text-xs text-app-text-muted">
                    {[contact.phone, contact.email].filter(Boolean).join(" · ") || "No phone or email"}
                  </p>
                </div>
                <Icon icon={ChevronRight} size="sm" tone="faint" />
              </div>
            </li>
          ))}
        </ul>

        {/* larger screens: a table */}
        <table className="hidden w-full text-left text-sm md:table">
          <thead className="border-b border-app-border! text-xs text-app-text-muted">
            <tr>
              <th className="w-10 py-2.5 pl-4 font-medium">
                <Checkbox
                  label="Select all on this page"
                  checked={isPageSelected}
                  onChange={(e) => togglePage(e.target.checked)}
                />
              </th>
              <th className="px-3 py-2.5 font-medium">Contact</th>
              <th className="px-3 py-2.5 font-medium">Phone</th>
              <th className="px-3 py-2.5 font-medium">Source</th>
              <th className="px-3 py-2.5 font-medium">Newsletter</th>
              <th className="px-3 py-2.5 font-medium">Added</th>
              <th className="w-24 py-2.5 pr-4" aria-label="Actions" />
            </tr>
          </thead>
          <tbody className="divide-y divide-app-border!">
            {pageRows.map((contact) => {
              const selected = selectedIds.includes(contact._id);
              return (
                <tr
                  key={contact._id}
                  onClick={() => openContact(contact)}
                  className={`group cursor-pointer transition-colors hover:bg-app-surface-secondary ${selected ? "bg-blue-500/5" : ""}`}
                >
                  <td className="py-3 pl-4">
                    <Checkbox
                      label={`Select ${contact.name || "contact"}`}
                      checked={selected}
                      onChange={() => toggleOne(contact._id)}
                    />
                  </td>
                  <td className="px-3 py-3">
                    <div className="flex min-w-0 items-center gap-3">
                      <Avatar contact={contact} />
                      <div className="min-w-0">
                        <p className="max-w-64 truncate font-medium text-app-text" title={contact.name}>
                          {contact.name || "Unnamed"}
                        </p>
                        {contact.email ? (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              emailGuest({ email: contact.email, name: contact.name });
                            }}
                            className="block max-w-64 truncate text-left text-xs text-app-text-muted hover:text-blue-500"
                          >
                            {contact.email}
                          </button>
                        ) : (
                          <p className="text-xs text-app-text-faint">No email</p>
                        )}
                      </div>
                    </div>
                  </td>
                  <td className="whitespace-nowrap px-3 py-3">
                    {contact.phone ? (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          callGuest({ phone: contact.phone, name: contact.name, source: "contacts" });
                        }}
                        className="font-mono text-xs text-app-text hover:text-blue-500"
                      >
                        {contact.phone}
                      </button>
                    ) : (
                      <span className="text-app-text-faint">—</span>
                    )}
                  </td>
                  <td className="px-3 py-3">
                    <SourceBadge value={contact.added_from} />
                  </td>
                  <td className="px-3 py-3">
                    <NewsletterBadge value={contact.newsletter} />
                    <GroupNames groups={contact.groups} />
                  </td>
                  <td className="whitespace-nowrap px-3 py-3 text-xs text-app-text-muted">
                    {contact.created_at ? formatDate(contact.created_at) : "—"}
                  </td>
                  <td className="py-3 pr-4 opacity-60 transition-opacity group-hover:opacity-100">
                    {rowActions(contact)}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </>
    );
  };

  return (
    <PageShell
      title="Contacts"
      description="Everyone who reached you, from leads, website, Eazbot and calls, in one address book."
      actions={
        <Button icon={Plus} onClick={() => setEditing({ contact: null })}>
          Add contact
        </Button>
      }
    >
      {contacts.isError ? (
        <ErrorState
          message={getApiErrorMessage(contacts.error, "Could not load the contacts.")}
          onRetry={contacts.refetch}
        />
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <StatCard label="Contacts" icon={Users} value={statsLoading ? "…" : stats.total.toLocaleString("en-IN")} />
            <StatCard label="With phone" icon={Phone} value={statsLoading ? "…" : stats.withPhone.toLocaleString("en-IN")} />
            <StatCard label="With email" icon={Mail} value={statsLoading ? "…" : stats.withEmail.toLocaleString("en-IN")} />
            <StatCard label="New in 30 days" icon={Sparkles} value={statsLoading ? "…" : stats.recent.toLocaleString("en-IN")} />
          </div>

          <section className="overflow-hidden rounded-xl border border-app-border! bg-app-surface">
            <div className="space-y-3 border-b border-app-border! p-4">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="relative w-full sm:max-w-xs">
                  <Icon
                    icon={Search}
                    size="sm"
                    tone="faint"
                    className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2"
                  />
                  <Input
                    type="search"
                    value={search}
                    onChange={(e) => {
                      setSearch(e.target.value);
                      setPage(1);
                    }}
                    placeholder="Search name, phone or email"
                    aria-label="Search contacts"
                    className="pl-9"
                  />
                </div>
                <p className="text-xs text-app-text-muted">
                  {contacts.isFetching && !loading
                    ? "Loading…"
                    : filtering
                      ? `${pagination.total.toLocaleString("en-IN")}${pagination.capped ? "+" : ""} of ${stats.total.toLocaleString("en-IN")} contacts`
                      : `${pagination.total.toLocaleString("en-IN")} contacts`}
                </p>
              </div>

              {sources.length > 1 && (
                <div className="hide-scrollbar -mx-4 flex gap-1.5 overflow-x-auto px-4">
                  <Chip
                    selected={!source}
                    onClick={() => {
                      setSource("");
                      setPage(1);
                    }}
                    className="shrink-0"
                  >
                    All <span className="tabular-nums opacity-70">{stats.total.toLocaleString("en-IN")}</span>
                  </Chip>
                  {sources.map(([value, count]) => (
                    <Chip
                      key={value}
                      selected={source === value}
                      onClick={() => {
                        setSource(source === value ? "" : value);
                        setPage(1);
                      }}
                      className="shrink-0 whitespace-nowrap"
                    >
                      {value === "other" ? "Other" : getSourceLabel(value)}{" "}
                      <span className="tabular-nums opacity-70">{count.toLocaleString("en-IN")}</span>
                    </Chip>
                  ))}
                </div>
              )}
            </div>

            {/* what to do with the picked contacts */}
            {selectedIds.length > 0 && (
              <div className="anim-fade flex flex-wrap items-center gap-2 border-b border-app-border! bg-blue-500/5 px-4 py-2.5">
                <Icon icon={UserRound} size="sm" className="text-blue-600 dark:text-blue-400" />
                <span className="text-sm font-medium text-app-text">
                  {selectedIds.length} selected
                </span>
                <div className="ml-auto flex items-center gap-2">
                  <Button size="sm" icon={Send} onClick={() => setCampaignOpen(true)}>
                    WhatsApp campaign
                  </Button>
                  <Button size="sm" variant="ghost" icon={X} onClick={() => setSelectedIds([])}>
                    Clear
                  </Button>
                </div>
              </div>
            )}

            {list()}
          </section>

          {pagination.total > PAGE_SIZE && (
            <TablePagination
              page={currentPage}
              limit={PAGE_SIZE}
              total={pagination.total}
              itemLabel="contacts"
              onPageChange={setPage}
            />
          )}
        </>
      )}

      <ContactFormDialog
        open={Boolean(editing)}
        contact={editing?.contact || null}
        onClose={() => setEditing(null)}
      />

      <SendCampaignPopup
        open={campaignOpen}
        setOpen={setCampaignOpen}
        contacts={selectedIds}
        setContacts={setSelectedIds}
      />
    </PageShell>
  );
};

export default Contacts;
