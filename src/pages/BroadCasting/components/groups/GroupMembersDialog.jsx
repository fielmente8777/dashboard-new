import { Search, Trash2 } from "lucide-react";
import { useEffect, useState } from "react";
import Button from "../../../../components/ui/Button";
import DataTable from "../../../../components/ui/DataTable";
import Dialog from "../../../../components/ui/Dialog";
import { Input } from "../../../../components/ui/Field";
import Icon from "../../../../components/ui/Icon";
import TablePagination from "../../../../components/ui/TablePagination";
import { useApiAction } from "../../../../hooks/useApiAction";
import useDebounce from "../../../../hooks/useDebounce";
import { useTenant } from "../../../../hooks/useTenant";
import {
  useGetWhatsAppGroupMembersQuery,
  useRemoveWhatsAppGroupMembersMutation,
} from "../../../../redux/api/broadcastApi";
import { timeAgo } from "../../../../utils/formateDate";
import { formatNumber } from "../../broadcastUtils";

const PAGE_SIZE = 25;

/** The numbers in one group, searchable, with the ones ticked removable. */
export default function GroupMembersDialog({ group, onClose }) {
  const { hid } = useTenant();
  const run = useApiAction();
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [ticked, setTicked] = useState([]);
  const term = useDebounce(search.trim(), 400);
  const [removeMembers, { isLoading: removing }] = useRemoveWhatsAppGroupMembersMutation();

  useEffect(() => {
    setPage(1);
    setSearch("");
    setTicked([]);
  }, [group?.id]);

  const query = useGetWhatsAppGroupMembersQuery(
    { hid, id: group?.id, page, limit: PAGE_SIZE, search: term || undefined },
    { skip: !group },
  );
  const rows = query.data?.rows || [];
  const total = query.data?.total || 0;
  const tick = (phone) => setTicked((now) => (now.includes(phone) ? now.filter((p) => p !== phone) : [...now, phone]));

  const remove = async () => {
    const done = await run(removeMembers({ hid, id: group.id, phones: ticked }), {
      success: `${ticked.length} ${ticked.length === 1 ? "number" : "numbers"} removed`,
    });
    if (done) setTicked([]);
  };

  const columns = [
    {
      key: "tick",
      header: "",
      render: (row) => (
        <input
          type="checkbox"
          checked={ticked.includes(row.phone)}
          onChange={() => tick(row.phone)}
          onClick={(e) => e.stopPropagation()}
          aria-label={`Tick ${row.phone}`}
          className="size-4 accent-primary"
        />
      ),
    },
    { key: "name", header: "Name", render: (row) => row.name || <span className="text-app-text-faint">—</span> },
    { key: "phone", header: "Number", className: "font-mono text-xs", render: (row) => row.phone },
    { key: "addedAt", header: "Added", className: "whitespace-nowrap text-app-text-muted!", render: (row) => timeAgo(row.addedAt) },
  ];

  return (
    <Dialog
      open={Boolean(group)}
      onClose={onClose}
      size="lg"
      sheetOnPhone
      title={group ? `Numbers in "${group.name}"` : ""}
      description={`${formatNumber(total)} ${term ? "match" : "in this group"}. They are kept here only, not in Contacts.`}
      footer={
        <>
          {ticked.length > 0 && (
            <Button variant="danger" icon={Trash2} loading={removing} onClick={remove} className="mr-auto">
              Remove {ticked.length}
            </Button>
          )}
          <Button variant="secondary" onClick={onClose}>
            Close
          </Button>
        </>
      }
    >
      <div className="space-y-3">
        <div className="relative">
          <Icon icon={Search} size="sm" tone="faint" className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2" />
          <Input
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Search name or number"
            aria-label="Search numbers"
            className="pl-9"
          />
        </div>
        <DataTable
          columns={columns}
          rows={rows}
          rowKey={(row) => row.phone}
          loading={query.isFetching}
          emptyMessage={term ? "No numbers match" : "No numbers in this group yet"}
        />
        <TablePagination
          page={page}
          total={total}
          totalPages={Math.ceil(total / PAGE_SIZE)}
          itemLabel="numbers"
          onPageChange={setPage}
        />
      </div>
    </Dialog>
  );
}
