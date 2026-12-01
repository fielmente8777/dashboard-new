import { useEffect, useRef } from "react";
import { useDispatch, useSelector } from "react-redux";
import { useNavigate } from "react-router-dom";
import WebSocketClient from "../../../config/websocketClient";
import { WS_BASE_URL } from "../../../data/constant";
import { useTenant } from "../../../hooks/useTenant";
import {
  notificationsApi,
  receiveNotification,
  receiveNotificationsRead,
  useGetNotificationPreferencesQuery,
} from "../../../redux/api/notificationsApi";
import { useToast } from "../../../context/ToastContext";
import { alertNewNotification } from "../../Notifications/notificationAlert";
import { resolveNotificationLink } from "../../Notifications/useNotificationFeed";
import {
  MAX_NOTIFICATIONS,
  notificationReceived,
  notificationsLoaded,
  selectNotifications,
  selectNotificationsOwner,
} from "../../../redux/slice/notificationsSlice";
import { getUserNdid } from "../../../redux/slice/UserSlice";
import { PAGES } from "../../../routes/paths";
import { getAccountToken } from "../../../utils/session";

const storageKey = (ndid) => `notifications:${ndid}`;

// how long a new notification stays in the corner before it slides away
const TOAST_MS = 6000;
const TOAST_TYPE = { urgent: "error", high: "warning" };
// at most this many notification cards at once (one per kind and source); the
// rest go into one "more" card, so a burst never covers the page
const MAX_GROUPS = 2;
const MORE = "more";

// Opens the notifications panel (desktop) or page (phone): the navbar bell listens.
export const OPEN_NOTIFICATIONS_EVENT = "eazotel:open-notifications";
export const openNotifications = () => window.dispatchEvent(new Event(OPEN_NOTIFICATIONS_EVENT));

// one card per kind and source: every new Exotel lead is one card, every new Meta lead another
const groupOf = (n) => `${n.type || n.category || "other"}:${n.data?.source || ""}`;
const isLead = (n) => n.type === "lead.created";

// the card's text for a group of `count` notifications, `latest` the newest
const describeGroup = (key, count, latest) => {
  if (key === MORE) {
    return {
      title: `${count} more new ${count === 1 ? "notification" : "notifications"}`,
      message: latest.title,
    };
  }
  if (count === 1) return { title: latest.body ? latest.title : undefined, message: latest.body || latest.title };
  if (isLead(latest)) {
    const from = latest.data?.sourceLabel || latest.data?.source || "your sources";
    return { title: `${count} new leads from ${from}`, message: `Latest: ${latest.body || latest.title}` };
  }
  return { title: latest.title, message: `${latest.body || ""}${latest.body ? " · " : ""}and ${count - 1} more` };
};

const readSaved = (ndid) => {
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey(ndid)) || "[]");
    return Array.isArray(saved) ? saved.slice(0, MAX_NOTIFICATIONS) : [];
  } catch {
    return [];
  }
};

// A websocket NOTIFICATION as a list entry. Today the only sender is the
// website chatbot, when a visitor opens it (VISITOR_INIT in the Node API).
const toNotification = (data) => ({
  kind: data?.kind || "visitor",
  title: data?.title || data?.name || data?.visitorName || "New website visitor",
  message: data?.message || "started a chat with your website assistant",
  link: data?.link || PAGES.LEADS_VISITORS,
});

// Keeps the signed-in account's notifications live. Mount it once (the navbar does).
//  - server notifications (leads, WhatsApp, ...): subscribes over the
//    websocket and puts new ones straight into the cached lists and the
//    unread count, so the bell updates without polling
//  - website-visitor alerts: kept in this browser, as before
export const useNotifications = () => {
  const dispatch = useDispatch();
  const items = useSelector(selectNotifications);
  const owner = useSelector(selectNotificationsOwner);
  const { hid } = useTenant();
  const ndid =
    useSelector((state) => getUserNdid(state.userProfile.user)) ||
    localStorage.getItem("ndid");

  // types switched off for the dashboard (Notifications → Settings) arrive
  // quietly: no ring, no sound. A ref, so a change doesn't reconnect the socket.
  const prefs = useGetNotificationPreferencesQuery(hid, { skip: !hid });
  const mutedRef = useRef([]);
  mutedRef.current = prefs.data?.preferences?.inApp?.mutedTypes || [];

  // a new server notification also pops up bottom right (like the "saved" toasts),
  // then closes by itself; it stays in the bell and on the Notifications page
  const { showToast } = useToast();
  const navigate = useNavigate();
  const toastRef = useRef(null);
  // the cards showing now: group key -> how many notifications it holds
  const groupsRef = useRef(new Map());
  toastRef.current = (n) => {
    const groups = groupsRef.current;
    let key = groupOf(n);
    if (!groups.has(key) && groups.size >= MAX_GROUPS) key = MORE;
    const count = (groups.get(key) || 0) + 1;
    groups.set(key, count);

    const single = count === 1 && key !== MORE;
    const link = single && n.link ? resolveNotificationLink({ ...n, source: "server" }, hid) : null;
    showToast({
      ...describeGroup(key, count, n),
      groupKey: `notification:${key}`,
      count,
      compact: true,
      type: key === MORE ? "info" : TOAST_TYPE[n.priority] || "info",
      duration: TOAST_MS,
      // one notification opens what it is about; several open the bell, where they all are
      action: link
        ? { label: "View", onClick: () => navigate(link) }
        : { label: "See all in notifications", onClick: openNotifications },
      onClose: () => groups.delete(key),
    });
  };

  useEffect(() => {
    if (ndid) dispatch(notificationsLoaded({ ndid, items: readSaved(ndid) }));
  }, [ndid, dispatch]);

  // saved only once the store holds this account's list, so switching
  // accounts never writes one account's notifications under another
  useEffect(() => {
    if (!ndid || owner !== ndid) return;
    try {
      localStorage.setItem(storageKey(ndid), JSON.stringify(items));
    } catch {
      // storage full or blocked: the list still works for this session
    }
  }, [items, ndid, owner]);

  useEffect(() => {
    if (!ndid) return;
    const client = new WebSocketClient(WS_BASE_URL);

    // the unread total the server just sent, then a refetch for the per-category split
    const setUnread = (unreadCount) => {
      if (typeof unreadCount !== "number" || !hid) return;
      dispatch(
        notificationsApi.util.updateQueryData("getUnreadNotificationCount", hid, (draft) => {
          draft.total = unreadCount;
        }),
      );
      dispatch(notificationsApi.util.invalidateTags(["NotificationCount"]));
    };

    client.connect(
      ({ data, event }) => {
        if (event === "NOTIFICATION" && data?.ndid === ndid) {
          dispatch(notificationReceived(toNotification(data)));
          alertNewNotification();
        } else if (event === "NOTIFICATION_NEW" && data?.notification) {
          dispatch(receiveNotification({ ...data.notification, hid: data.notification.hid ?? hid }));
          setUnread(data.unreadCount);
          if (!mutedRef.current.includes(data.notification.type)) {
            alertNewNotification();
            toastRef.current?.(data.notification);
          }
        } else if (event === "NOTIFICATION_READ" && Array.isArray(data?.ids)) {
          dispatch(receiveNotificationsRead(hid, data.ids));
          setUnread(data.unreadCount);
        }
      },
      // (re)subscribe on every connect; a new hid re-runs this effect
      () => {
        const token = getAccountToken();
        if (token && hid) client.send({ event: "NOTIFICATION_SUBSCRIBE", data: { token, hid } });
      },
    );

    return () => client.close();
  }, [ndid, hid, dispatch]);
};
