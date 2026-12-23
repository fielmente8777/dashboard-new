import { useState } from "react";
import { useConfirm } from "../../../context/ConfirmContext";
import { useApiAction } from "../../../hooks/useApiAction";
import {
  useDeleteHotelMutation,
  useUpdateHotelMutation,
} from "../../../redux/api/profileApi";

export const EMPTY_HOTEL = { local: "", city: "", state: "", country: "", pinCode: "" };

const clean = (form) =>
  Object.fromEntries(Object.entries(form).map(([key, value]) => [key, String(value ?? "").trim()]));

// Edit / delete hotel locations (AddLocationForm adds them). `editor` is null
// when the edit dialog is closed.
const useHotelManager = (hotels, onHotelsChange) => {
  const run = useApiAction();
  const { confirm } = useConfirm();
  const [updateHotel, updateState] = useUpdateHotelMutation();
  const [deleteHotel] = useDeleteHotelMutation();

  const [editor, setEditor] = useState(null);
  const [deletingId, setDeletingId] = useState(null);

  const openEdit = (hotelId) =>
    setEditor({ hotelId, form: { ...EMPTY_HOTEL, ...hotels[hotelId] } });
  const close = () => setEditor(null);

  const save = async (form) => {
    const body = clean(form);
    const { hotelId } = editor;

    const response = await run(updateHotel({ hotelId, ...body }), {
      success: "Location updated",
      error: "Could not update the location.",
    });
    if (!response) return;

    onHotelsChange(
      response.result?.hotels ?? {
        ...hotels,
        [hotelId]: { ...hotels[hotelId], ...body },
      },
    );
    close();
  };

  const remove = async (hotelId) => {
    const name = hotels[hotelId]?.local || "this location";
    const confirmed = await confirm(
      `${name} will be removed from your account. Bookings and leads already recorded for it are not deleted.`,
      { title: "Remove location?", confirmText: "Remove" },
    );
    if (!confirmed) return;

    setDeletingId(hotelId);
    const response = await run(deleteHotel(hotelId), {
      success: "Location removed",
      error: "Could not remove the location.",
    });
    setDeletingId(null);
    if (!response) return;

    const rest = { ...hotels };
    delete rest[hotelId];
    onHotelsChange(rest);
  };

  return {
    editor,
    saving: updateState.isLoading,
    deletingId,
    openEdit,
    close,
    save,
    remove,
  };
};

export default useHotelManager;
