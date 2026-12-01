import { useCallback, useEffect, useRef, useState } from "react";
import { META_APP_ID, META_WHATSAPP_CONFIG_ID } from "../config/env";
import { useToast } from "../context/ToastContext";
import { getApiErrorMessage } from "../redux/api/baseApi";
import {
  useCompleteWhatsAppSignupMutation,
  useConnectWhatsAppMutation,
} from "../redux/api/whatsappApi";
import { isFacebookOrigin, loadFacebookSdk } from "../utils/facebookSdk";
import { useTenant } from "./useTenant";

export const SIGNUP_MODE = {
  // a new number, or one moved off the WhatsApp Business app (normal Embedded Signup)
  cloudApi: "cloud_api",
  // the number stays on the WhatsApp Business app and is also used here
  coexistence: "coexistence",
};

// Meta's WA_EMBEDDED_SIGNUP message usually comes before FB.login's callback,
// but not always: wait this long for it before finishing without it
const SESSION_WAIT_MS = 3000;

export const sdkSignupEnabled = Boolean(META_APP_ID && META_WHATSAPP_CONFIG_ID);

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// the old flow's popup: watched for at most this long
const LEGACY_WATCH_MS = 15 * 60 * 1000;
const POPUP_SIZE = { width: 640, height: 760 };

// a popup window centred over this browser window (empty until given a URL)
const openCenteredPopup = () => {
  const width = Math.min(POPUP_SIZE.width, window.screen.availWidth);
  const height = Math.min(POPUP_SIZE.height, window.screen.availHeight);
  const left = Math.max(0, Math.round(window.screenX + (window.outerWidth - width) / 2));
  const top = Math.max(0, Math.round(window.screenY + (window.outerHeight - height) / 2));
  return window.open(
    "",
    "whatsapp-signup",
    `popup=yes,width=${width},height=${height},left=${left},top=${top}`,
  );
};

// Connects WhatsApp with Meta's Embedded Signup (Facebook JS SDK):
//
//   const signup = useWhatsAppSignup({ onConnected: (result) => refetch() });
//   <Button onClick={() => signup.start()} loading={signup.busy === "cloud_api"} />
//   <Button onClick={() => signup.start(SIGNUP_MODE.coexistence)} />
//
// FB.login opens Meta's popup; when it finishes, the code and the account Meta
// reports (WABA, phone number) go to POST /whatsapp/meta/callback. `result`
// says whether it ended up a coexistence number ({ onboardingType }).
// Without the Meta ids in env.js it falls back to the old signup in a centred
// popup (no coexistence there); `coexistenceAvailable` is false then.
export const useWhatsAppSignup = ({ onConnected } = {}) => {
  const { hid, ndid } = useTenant();
  const { showToast } = useToast();
  const [completeSignup] = useCompleteWhatsAppSignupMutation();
  const [connectLegacy] = useConnectWhatsAppMutation();
  const [busy, setBusy] = useState(null); // null | SIGNUP_MODE value
  const [sdkReady, setSdkReady] = useState(false);
  const sessionRef = useRef(null);
  const onConnectedRef = useRef(onConnected);

  useEffect(() => {
    onConnectedRef.current = onConnected;
  }, [onConnected]);

  // load the SDK early: FB.login has to run on the click itself, or the
  // popup is blocked
  useEffect(() => {
    if (!sdkSignupEnabled) return;
    let alive = true;
    loadFacebookSdk().then((FB) => {
      if (alive) setSdkReady(Boolean(FB));
    });
    return () => {
      alive = false;
    };
  }, []);

  // what the popup reports: FINISH, FINISH_WHATSAPP_BUSINESS_APP_ONBOARDING,
  // CANCEL ({ current_step }) or ERROR ({ error_message })
  useEffect(() => {
    if (!sdkSignupEnabled) return;
    const onMessage = (event) => {
      if (!isFacebookOrigin(event.origin)) return;
      let data;
      try {
        data = typeof event.data === "string" ? JSON.parse(event.data) : event.data;
      } catch {
        return;
      }
      if (data?.type === "WA_EMBEDDED_SIGNUP") sessionRef.current = data;
    };
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, []);

  const finish = useCallback(
    async (code) => {
      // local wait for the popup's message, not a server poll
      for (let waited = 0; !sessionRef.current && waited < SESSION_WAIT_MS; waited += 100) {
        await sleep(100);
      }
      const session = sessionRef.current;
      const info = session?.data || {};

      try {
        const result = await completeSignup({
          hid,
          code,
          event: session?.event,
          wabaId: info.waba_id,
          phoneNumberId: info.phone_number_id,
          businessId: info.business_id,
        }).unwrap();

        const isCoexistence = result?.onboardingType === SIGNUP_MODE.coexistence;
        showToast({
          message: isCoexistence
            ? "WhatsApp connected. Your WhatsApp Business app keeps working on your phone."
            : "WhatsApp connected",
          type: "success",
        });
        onConnectedRef.current?.(result);
      } catch (error) {
        showToast({
          message: getApiErrorMessage(error, "Could not finish connecting WhatsApp."),
          type: "error",
        });
      } finally {
        setBusy(null);
      }
    },
    [completeSignup, hid, showToast],
  );

  // stop watching the old flow's popup (unmount, or a new start)
  const legacyWatchRef = useRef(null);
  useEffect(() => () => legacyWatchRef.current?.(), []);

  // the old flow: the backend's signup URL in a popup in the middle of the
  // screen, over this tab. The popup is opened on the click so popup blockers
  // let it through. Its last page closes it; when it closes (or this window
  // gets the focus back) `onConnected(null)` reloads the status.
  const startLegacy = useCallback(async () => {
    legacyWatchRef.current?.();
    setBusy(SIGNUP_MODE.cloudApi);
    const popup = openCenteredPopup();
    if (!popup) {
      setBusy(null);
      showToast({
        message: "Your browser blocked the WhatsApp sign-in window. Allow pop-ups for this site and try again.",
        type: "error",
      });
      return;
    }

    try {
      const url = await connectLegacy({ hid, ndid, popup: true }).unwrap();
      if (!url) throw new Error();
      popup.location.href = url;
    } catch (error) {
      popup.close();
      setBusy(null);
      showToast({
        message: getApiErrorMessage(error, "Could not start the WhatsApp connection."),
        type: "error",
      });
      return;
    }

    // Meta's pages may cut the link to the popup, so `closed` can turn true
    // early: the focus coming back is the second signal. Both just reload.
    const reload = () => onConnectedRef.current?.(null);
    let timer = null;
    const stop = () => {
      clearInterval(timer);
      clearTimeout(giveUp);
      window.removeEventListener("focus", onFocus);
      legacyWatchRef.current = null;
    };
    const onFocus = () => {
      if (popup.closed) {
        stop();
        setBusy(null);
        reload();
      }
    };
    timer = setInterval(() => {
      if (!popup.closed) return;
      clearInterval(timer);
      setBusy(null);
      reload();
    }, 1000);
    const giveUp = setTimeout(() => {
      stop();
      setBusy(null);
    }, LEGACY_WATCH_MS);
    window.addEventListener("focus", onFocus);
    legacyWatchRef.current = stop;
  }, [connectLegacy, hid, ndid, showToast]);

  const start = useCallback(
    (mode = SIGNUP_MODE.cloudApi) => {
      if (busy) return;
      if (!hid) {
        showToast({ message: "Pick a property first.", type: "error" });
        return;
      }

      if (!sdkSignupEnabled) {
        if (mode === SIGNUP_MODE.coexistence) {
          showToast({
            message: "Connecting a WhatsApp Business app number is not set up yet.",
            type: "error",
          });
          return;
        }
        startLegacy();
        return;
      }

      if (!sdkReady || !window.FB) {
        showToast({
          message: "Meta sign-in is still loading (or blocked by an ad blocker). Try again in a moment.",
          type: "warning",
        });
        loadFacebookSdk().then((FB) => setSdkReady(Boolean(FB)));
        return;
      }

      sessionRef.current = null;
      setBusy(mode);

      // the callback must be a plain function: the SDK rejects async ones
      window.FB.login(
        (response) => {
          const code = response?.authResponse?.code;
          if (code) {
            finish(code);
            return;
          }

          setBusy(null);
          const session = sessionRef.current;
          if (session?.event === "ERROR") {
            showToast({
              message: session.data?.error_message || "Meta could not finish the signup.",
              type: "error",
            });
          } else {
            showToast({ message: "WhatsApp signup was closed before it finished.", type: "info" });
          }
        },
        {
          config_id: META_WHATSAPP_CONFIG_ID,
          response_type: "code",
          override_default_response_type: true,
          extras: {
            setup: {},
            sessionInfoVersion: "3",
            ...(mode === SIGNUP_MODE.coexistence && {
              featureType: "whatsapp_business_app_onboarding",
            }),
          },
        },
      );
    },
    [busy, hid, sdkReady, finish, startLegacy, showToast],
  );

  return {
    start,
    busy,
    coexistenceAvailable: sdkSignupEnabled,
  };
};
