import { useCallback } from "react";
import { useConfirm } from "../context/ConfirmContext";
import { useToast } from "../context/ToastContext";
import { getApiErrorMessage } from "../redux/api/baseApi";
import { useDisconnectWhatsAppMutation } from "../redux/api/whatsappApi";
import { useTenant } from "./useTenant";

export const WHATSAPP_DISCONNECT_TEXT =
  "Guest messages will stop reaching the dashboard and nothing can be sent from here. " +
  "A normal number is also taken off the WhatsApp Cloud API. Your credits stay saved, " +
  "and you can connect again any time.";

// where a coexistence business finishes the disconnect on the phone
export const BUSINESS_APP_DISCONNECT_STEPS =
  "WhatsApp Business app > Settings > Account > Business Platform > Disconnect Account";

// Disconnects WhatsApp on Meta and here (POST /whatsapp/account/disconnect).
//   const { disconnect, disconnecting } = useWhatsAppDisconnect({ onDisconnected: recheck });
//   disconnect()            asks first
//   disconnect({ ask: false })  when the caller already asked
// Resolves true when it disconnected.
export const useWhatsAppDisconnect = ({ onDisconnected } = {}) => {
  const { hid } = useTenant();
  const { confirm } = useConfirm();
  const { showToast } = useToast();
  const [disconnectWhatsApp, { isLoading: disconnecting }] = useDisconnectWhatsAppMutation();

  const disconnect = useCallback(
    async ({ ask = true } = {}) => {
      if (!hid || disconnecting) return false;
      if (
        ask &&
        !(await confirm(WHATSAPP_DISCONNECT_TEXT, {
          title: "Disconnect WhatsApp?",
          confirmText: "Disconnect",
        }))
      ) {
        return false;
      }

      try {
        const result = await disconnectWhatsApp(hid).unwrap();
        if (result?.disconnectInApp) {
          showToast({
            message: `WhatsApp disconnected here. To finish, open ${BUSINESS_APP_DISCONNECT_STEPS}.`,
            type: "warning",
          });
        } else {
          showToast({ message: "WhatsApp disconnected", type: "success" });
        }
        await onDisconnected?.(result);
        return true;
      } catch (error) {
        showToast({
          message: getApiErrorMessage(error, "Could not disconnect WhatsApp."),
          type: "error",
        });
        return false;
      }
    },
    [hid, disconnecting, confirm, disconnectWhatsApp, showToast, onDisconnected],
  );

  return { disconnect, disconnecting };
};
