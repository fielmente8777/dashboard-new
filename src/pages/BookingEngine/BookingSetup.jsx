import { BedDouble } from "lucide-react";
import { useEffect, useState } from "react";
import { useSelector } from "react-redux";
import PageShell from "../../components/ui/PageShell";
import { EmptyState, ErrorState, Skeleton } from "../../components/ui/States";
import Tabs from "../../components/ui/Tabs";
import { useConfirm } from "../../context/ConfirmContext";
import { useApiAction } from "../../hooks/useApiAction";
import { useDeleteRoomTypeMutation, useGetRoomTypesQuery } from "../../redux/api/roomsApi";
import { selectHid } from "../../redux/slice/UserSlice";
import RoomForm from "./components/RoomForm";
import PhotoViewer from "./rooms/PhotoViewer";
import RoomTypeCard from "./rooms/RoomTypeCard";
import { formatMoney as convertedMoney } from "../../utils/currency/CurrencyConverter.js";

// Rooms Setup (on gian-new, /api/v1/rooms): "All rooms" lists the room types, "Add room" opens
// the full room form, and Edit on a room opens the same form filled in ("Edit: <name>").
const BookingSetup = () => {
  const hid = useSelector(selectHid);
  const { confirm } = useConfirm();
  const run = useApiAction();
  const [tab, setTab] = useState("rooms");
  // the room being edited (the "edit" tab)
  const [editing, setEditing] = useState(null);
  // { room, start } while a room's photos are open large
  const [viewing, setViewing] = useState(null);
  const rooms = useGetRoomTypesQuery(hid, { skip: !hid, refetchOnMountOrArgChange: true });
  const [deleteRoom] = useDeleteRoomTypeMutation();

  const list = rooms.data || [];

  // another hotel location: back to its room list
  useEffect(() => {
    setTab("rooms");
    setEditing(null);
  }, [hid]);

  const openEdit = (room) => {
    setEditing(room);
    setTab("edit");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };
  const backToRooms = () => {
    setEditing(null);
    setTab("rooms");
  };

  const handleDelete = async (room) => {
    const confirmed = await confirm(
      `Do you really want to delete “${room.name}” (${room.units} room${room.units === 1 ? "" : "s"}, ${convertedMoney(Number(room.price))}/night)? ` +
        "Guests will no longer be able to book it on your booking engine. This cannot be undone.",
      { title: "Delete this room?", confirmText: "Yes, delete" },
    );
    if (!confirmed) return;
    // a room with upcoming bookings is refused, with the reason
    await run(deleteRoom({ id: room.id, hid }), { success: "Room deleted", error: "Could not delete the room." });
  };

  const tabs = [
    { value: "rooms", label: `All rooms (${list.length})` },
    { value: "add", label: "Add room" },
    ...(editing ? [{ value: "edit", label: `Edit: ${editing.name}` }] : []),
  ];

  return (
    <PageShell
      title="Rooms Setup"
      description="The room types guests can book on your booking engine."
      actions={
        <Tabs
          value={tab}
          onChange={(next) => {
            if (next !== "edit") setEditing(null);
            setTab(next);
          }}
          tabs={tabs}
        />
      }
    >
      {tab === "add" && (
        <RoomForm hid={hid} takenSlots={list.map((room) => room.slot)} onDone={backToRooms} onCancel={backToRooms} />
      )}

      {tab === "edit" && editing && (
        <RoomForm
          key={editing.id}
          hid={hid}
          room={editing}
          takenSlots={list.filter((room) => room.id !== editing.id).map((room) => room.slot)}
          onDone={backToRooms}
          onCancel={backToRooms}
        />
      )}

      {tab === "rooms" && rooms.isError && <ErrorState message="Could not load the rooms." onRetry={rooms.refetch} />}

      {tab === "rooms" && !rooms.isError && (
        <>
          {!rooms.isLoading && list.length === 0 ? (
            <EmptyState icon={BedDouble} title="No rooms yet" description="Add your first room type to start taking bookings." />
          ) : (
            // as many columns as fit, each at least ~20rem wide: 1 on a phone, 3 on a laptop, more on a big screen
            <div className="anim-stagger grid grid-cols-[repeat(auto-fill,minmax(min(100%,20rem),1fr))] gap-5">
              {rooms.isLoading
                ? Array.from({ length: 3 }, (_, index) => <Skeleton key={index} className="h-104 rounded-2xl" />)
                : list.map((room) => (
                    <RoomTypeCard
                      key={room.id}
                      room={room}
                      onEdit={openEdit}
                      onDelete={handleDelete}
                      onViewPhotos={(r, start) => setViewing({ room: r, start })}
                    />
                  ))}
            </div>
          )}
        </>
      )}

      {viewing && (
        <PhotoViewer photos={viewing.room.photos} start={viewing.start} title={viewing.room.name} onClose={() => setViewing(null)} />
      )}
    </PageShell>
  );
};

export default BookingSetup;
