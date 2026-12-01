import { useCallback, useEffect, useRef, useState } from "react";
import { useDispatch } from "react-redux";
import { useConfirm } from "../context/ConfirmContext";
import { useToast } from "../context/ToastContext";
import { getApiErrorMessage } from "../redux/api/baseApi";
import {
  useGetCoexistenceImportQuery,
  usePauseCoexistenceImportMutation,
  useStartCoexistenceImportMutation,
  whatsappApi,
} from "../redux/api/whatsappApi";
import { useTenant } from "./useTenant";

// the status is checked this often while an import is saving (and the tab is in view)
const POLL_MS = 30_000;

// what the two buttons start
export const IMPORT_TYPE = {
  contacts: "contacts",
  messages: "messages", // only after the contacts
  all: "all", // contacts first, then the messages
};

const CONFIRM = {
  contacts: {
    title: "Import contacts",
    text: "The contacts saved in your WhatsApp Business app, with their names, are added to your Contacts page, and each gets a conversation in the WhatsApp inbox (numbers you already have are kept as they are). Meta allows this only once.",
  },
  messages: {
    title: "Import messages",
    text: "Up to 6 months of chats are added to the WhatsApp inbox, each into its contact's conversation. Meta allows this only once, so make sure chat history sharing was allowed on the phone.",
  },
  all: {
    title: "Import contacts & messages",
    text: "Your contacts are imported first (if not done yet), then up to 6 months of chats, each saved under its contact. Meta allows this only once, so make sure chat history sharing was allowed on the phone.",
  },
};

const savedCount = (status) =>
  (status?.contacts?.imported || 0) + (status?.messages?.imported || 0);

// Import from the WhatsApp Business app (coexistence numbers, the first 24
// hours after connecting). Runs on the server in the background; this reads
// its status (every 30 s while it saves) and starts, pauses and resumes it.
//   const imp = useCoexistenceImport();
//   imp.visible                    show the import section at all
//   imp.status                     GET /whatsapp/coexistence/import
//   imp.start("contacts" | "messages" | "all")  asks first, then starts
//   imp.pause("messages", true)    pause one import: "contacts" | "messages" (false: resume)
//   imp.busy                       "start:contacts", "pause:messages", ... or null
export const useCoexistenceImport = ({ enabled = true } = {}) => {
  const { hid } = useTenant();
  const dispatch = useDispatch();
  const { confirm } = useConfirm();
  const { showToast } = useToast();
  const [busy, setBusy] = useState(null);
  // set from the last status: something is being saved right now
  const [active, setActive] = useState(false);

  const { data: status } = useGetCoexistenceImportQuery(hid, {
    skip: !hid || !enabled,
    // nothing to watch while it is paused or finished
    pollingInterval: active ? POLL_MS : 0,
    skipPollingIfUnfocused: true,
  });
  const [startImport] = useStartCoexistenceImportMutation();
  const [pauseImport] = usePauseCoexistenceImportMutation();

  // the chat list picks up the chats saved since the last check, so they show
  // up little by little; a toast when the import finishes
  const last = useRef({ running: false, saved: null });
  useEffect(() => {
    if (!status) return;
    setActive(Boolean(status.active));
    const running = Boolean(status.running);
    const saved = savedCount(status);
    const before = last.current;

    if (before.saved !== null && saved > before.saved) {
      dispatch(whatsappApi.util.invalidateTags(["WhatsAppConversation"]));
    }
    if (before.running && !running) {
      const failed =
        status.contacts?.status === "failed" || status.messages?.status === "failed";
      showToast({
        message: failed
          ? "The WhatsApp Business app import stopped. See the details on the import card."
          : "Import from the WhatsApp Business app finished.",
        type: failed ? "warning" : "success",
      });
    }
    last.current = { running, saved };
  }, [status, dispatch, showToast]);

  const start = useCallback(
    async (type) => {
      if (busy || !hid) return;
      const ok = await confirm(CONFIRM[type].text, {
        title: CONFIRM[type].title,
        confirmText: "Import",
        variant: "primary",
      });
      if (!ok) return;

      setBusy(`start:${type}`);
      try {
        await startImport({ hid, type }).unwrap();
        showToast({
          message: "Import started. It runs in the background, you can keep working.",
          type: "success",
        });
      } catch (error) {
        showToast({
          message: getApiErrorMessage(error, "Could not start the import."),
          type: "error",
        });
      } finally {
        setBusy(null);
      }
    },
    [busy, hid, confirm, startImport, showToast],
  );

  const pause = useCallback(
    async (type, paused) => {
      if (busy || !hid) return;
      setBusy(`pause:${type}`);
      try {
        await pauseImport({ hid, type, paused }).unwrap();
        showToast({
          message: paused
            ? "Import paused. Resume it any time."
            : "Import resumed.",
          type: "success",
        });
      } catch (error) {
        showToast({
          message: getApiErrorMessage(
            error,
            paused ? "Could not pause the import." : "Could not resume the import.",
          ),
          type: "error",
        });
      } finally {
        setBusy(null);
      }
    },
    [busy, hid, pauseImport, showToast],
  );

  return {
    status,
    // the buttons only within the 24 hours; the progress while it runs
    visible: Boolean(status?.available && (status.open || status.running)),
    start,
    pause,
    busy,
  };
};
