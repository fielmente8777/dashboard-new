import { useCallback, useEffect, useRef, useState } from "react";
import { useSelector } from "react-redux";
import { useNavigate, useSearchParams } from "react-router-dom";
import { announcePropertyChange } from "../../components/Analytics/analyticsRange";
import { useConfirm } from "../../context/ConfirmContext";
import { useToast } from "../../context/ToastContext";
import { API_URLS } from "../../config/env";
import { useIntegrationStatus } from "../../hooks/useIntegrationStatus";
import { useLazyGetAnalyticsPropertiesQuery } from "../../redux/api/analyticsApi";
import { getApiErrorMessage } from "../../redux/api/baseApi";
import {
  useConnectMetaLeadMutation,
  useDisconnectAnalyticsMutation,
  useDisconnectAppMutation,
  useDisconnectIntegrationMutation,
  useGetAnalyticsStatusMutation,
  useGetExotelOverviewQuery,
  useStartAnalyticsConnectMutation,
  useStartGmailAuthMutation,
  useStartMetaSignInMutation,
} from "../../redux/api/integrationsApi";
import {
  useDisconnectGoogleAdsConnectionMutation,
  useGetGoogleAdsStatusQuery,
  useStartGoogleAdsConnectMutation,
} from "../../redux/api/googleAdsApi";
import GoogleAdsAccountsDialog from "./GoogleAdsAccountsDialog";
import { useGetWhatsAppAccountQuery } from "../../redux/api/whatsappApi";
import { useWhatsAppSignup } from "../../hooks/useWhatsAppSignup";
import { useWhatsAppDisconnect } from "../../hooks/useWhatsAppDisconnect";
import { deleteSenderMailbox, deleteSesSender, emailMarketingApi } from "../../redux/api/emailMarketingApi";
import SenderMailboxDialog from "../../components/Email/SenderMailboxDialog";
import {
  useDisconnectGbpMutation,
  useGetGbpConnectionsQuery,
  useGetGbpLocationsQuery,
  useStartGbpAuthMutation,
  useSyncGbpLocationsMutation,
} from "../../redux/api/gbpApi";
import { integrationPath } from "../../routes/paths";
import { exotelChecks, senderMailboxChecks, whatsappChecks, wooCommerceChecks } from "./integrationHealth";
import {
  ExotelDialog,
  GaPropertyDialog,
  OtpLessDialog,
  WebsiteTrackingDialog,
} from "./IntegrationDialogs";
import { INTEGRATIONS, readPath } from "./integrationsData";
import { useDisconnectShopMutation, useGetShopConnectionQuery } from "../../redux/api/shopSalesApi";
import { WooCommerceDialog } from "./WooCommerce";
import { useDisconnectChatGptAdsMutation } from "../../redux/api/chatgptAdsApi";
import { chatGptAdsChecks } from "../ChatGptAds/chatGptAdsUtils";
import { useChatGptAdsStatus } from "../ChatGptAds/useChatGptAdsStatus";
import { ChatGptAdsDialog } from "./ChatGptAdsIntegration";

// a thrown Error keeps its message; an API error shows what the server said
const errorText = (error, fallback) => getApiErrorMessage(error, error?.message || fallback);

// the hotel and account the connect links are made for
const tenant = () => ({ hid: localStorage.getItem("hid"), ndid: localStorage.getItem("ndid") });

// the dashboard's app ids -> gian-new's, for the apps gian-new disconnects
// (it stops the app itself: Meta pages unlinked, Exotel keys removed, Gmail sync stopped)
const GIAN_NEW_APP = { meta: "meta_leads", exotel: "exotel", gmail: "gmail", google_analytics: "google_analytics" };

// Meta sends the hotel back with ?meta=connected&linked=&kept=&unlinked= | cancelled | expired | no_pages | failed
export const metaResultToast = (result, params) => {
  const n = (key) => Number(params.get(key) || 0);
  const pages = (count) => `${count} page${count === 1 ? "" : "s"}`;
  if (result === "connected") {
    const linked = n("linked");
    const kept = n("kept");
    const parts = [
      linked ? `Leads from ${pages(linked)} now come to this property.` : "No page was linked to this property.",
      kept ? `${pages(kept)} already send${kept === 1 ? "s" : ""} leads to another of your properties or businesses and stayed there.` : "",
      !linked ? "Contact Eazotel support to link your page." : "",
    ];
    return { message: parts.filter(Boolean).join(" "), type: linked ? undefined : "error" };
  }
  const messages = {
    cancelled: "Meta lead ads was not connected: the Facebook sign-in was cancelled.",
    expired: "The Facebook sign-in took too long. Click Connect again.",
    no_pages: "No Facebook page was chosen. Click Connect again and tick your hotel's page.",
    failed: "Meta lead ads could not be connected. Please try again, or contact Eazotel support.",
  };
  return { message: messages[result] || messages.failed, type: "error" };
};

const GA_CLOSED = { open: false, email: "", properties: [], loading: false, error: "" };

// why the Google sign-in popup came back without a connection
const GA_FAILED = {
  cancelled: "Google Analytics was not connected: the Google sign-in was cancelled.",
  expired: "The Google sign-in took too long. Click Connect again.",
};

const openPopup = (url, name) => {
  const width = 500;
  const height = 620;
  const left = window.screen.width / 2 - width / 2;
  const top = window.screen.height / 2 - height / 2;
  return window.open(url, name, `width=${width},height=${height},top=${top},left=${left}`);
};

// Everything the Integrations list and an app's own page share: which apps
// are connected, connecting and disconnecting them (with the dialogs some
// apps need), and the live health of the apps that report it.
//
//   const integrations = useIntegrations();
//   integrations.isConnected(app); integrations.connect(app);
//   return <>{...}{integrations.dialogs}</>;
export const useIntegrations = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { showToast } = useToast();
  const { confirm } = useConfirm();
  const { subscription } = useSelector((state) => state?.subscription);
  const { integrationStatus, apps, checkIntegrationStatus } = useIntegrationStatus();
  const [disconnectApp] = useDisconnectAppMutation();
  const [startMetaSignIn] = useStartMetaSignInMutation();

  const [getGaStatus] = useGetAnalyticsStatusMutation();
  const [getGaProperties] = useLazyGetAnalyticsPropertiesQuery();
  const [startGaConnect] = useStartAnalyticsConnectMutation();
  const [disconnectGa] = useDisconnectAnalyticsMutation();
  const [connectMetaLead] = useConnectMetaLeadMutation();
  const [startGoogleAdsConnect] = useStartGoogleAdsConnectMutation();
  const [disconnectGoogleAds] = useDisconnectGoogleAdsConnectionMutation();
  const googleAdsStatus = useGetGoogleAdsStatusQuery();
  // the Google Ads account picker: { connectionId, problem } after a hotel signs in with Google
  const [googleAdsPick, setGoogleAdsPick] = useState(null);
  const [startGmailAuth] = useStartGmailAuthMutation();
  const [disconnectIntegration] = useDisconnectIntegrationMutation();
  const [startGbpAuth] = useStartGbpAuthMutation();
  const [syncGbpLocations] = useSyncGbpLocationsMutation();
  const [disconnectGbp] = useDisconnectGbpMutation();
  // Google Business Profile has no flag per hotel: it is connected when the
  // account signed in with Google (gian-new) or has listings synced
  const gbp = useGetGbpLocationsQuery();
  const gbpLocations = gbp.data || [];
  const gbpConnections = useGetGbpConnectionsQuery().data || [];

  const [loaded, setLoaded] = useState(false);
  const [busyId, setBusyId] = useState(null);
  const [dialog, setDialog] = useState(null); // "exotel" | "otp-less" | "tracking" | "mailbox" | "woocommerce" | "chatgpt-ads"
  const [isGaConnected, setIsGaConnected] = useState(false);
  const [ga, setGa] = useState(GA_CLOSED);
  // stops listening for the Google Analytics sign-in popup
  const stopGaRef = useRef(null);
  // set while the user signs in to an app in another tab
  const awaitingRef = useRef(false);
  // Google Business Profile only lists the listings after a sync
  const awaitingGbpRef = useRef(false);

  const checkGaStatus = useCallback(async () => {
    const hid = localStorage.getItem("hid");
    if (!hid) return;
    try {
      const data = await getGaStatus(hid).unwrap();
      setIsGaConnected(Boolean(data?.connected));
    } catch {
      // keeps the last known status
    }
  }, [getGaStatus]);

  const refresh = useCallback(async () => {
    await Promise.all([checkIntegrationStatus(), checkGaStatus()]);
    setLoaded(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [checkGaStatus]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  // WhatsApp: Meta's signup popup (JS SDK, or the old signup in a popup), and
  // a disconnect that also reaches Meta
  const whatsappSignup = useWhatsAppSignup({ onConnected: refresh });
  const whatsappDisconnect = useWhatsAppDisconnect({ onDisconnected: refresh });

  // back from a sign-in tab: show the new status without a reload
  useEffect(() => {
    const onFocus = () => {
      if (!awaitingRef.current) return;
      awaitingRef.current = false;
      if (awaitingGbpRef.current) {
        awaitingGbpRef.current = false;
        // fails quietly when the user closed the Google tab without connecting
        syncGbpLocations().catch(() => {});
      }
      refresh();
    };
    window.addEventListener("focus", onFocus);
    return () => window.removeEventListener("focus", onFocus);
  }, [refresh, syncGbpLocations]);

  // the property's own mailbox for campaign emails (same as Email marketing's compose window)
  const mailboxHid = tenant().hid;
  const mailboxQuery = emailMarketingApi.useGetSenderMailboxQuery({ hid: mailboxHid },
    // it can also be connected from the compose window: always ask afresh
    { skip: !mailboxHid, refetchOnMountOrArgChange: true },
  );
  const senderMailbox = mailboxQuery.data?.result?.mailbox || null;
  // the property's own address verified in Amazon SES (comes first when verified)
  const senderSes = mailboxQuery.data?.result?.ses || null;
  const mailboxPresets = mailboxQuery.data?.result?.presets || [];

  // the property's WooCommerce shop (gian: services/shopSales)
  const shopQuery = useGetShopConnectionQuery(mailboxHid, { skip: !mailboxHid, refetchOnMountOrArgChange: true });
  const shop = shopQuery.currentData?.shop ?? null;
  const [disconnectShop] = useDisconnectShopMutation();

  // the property's ChatGPT Ads accounts (gian-new: modules/chatgpt-ads)
  const chatGptAds = useChatGptAdsStatus(mailboxHid);
  const [disconnectChatGptAds] = useDisconnectChatGptAdsMutation();

  const isConnected = useCallback(
    (app) =>
      app.id === "google_analytics"
        ? (apps?.apps?.google_analytics ? apps.apps.google_analytics.connected : isGaConnected)
        : app.id === "gmb"
          ? gbpLocations.length > 0 || gbpConnections.length > 0
          : app.id === "senderMailbox"
            ? Boolean(senderMailbox || senderSes)
            : app.id === "woocommerce"
              ? Boolean(shop)
              : Boolean(app.statusKey && readPath(integrationStatus, app.statusKey)),
    [integrationStatus, apps, isGaConnected, gbpLocations.length, gbpConnections.length, senderMailbox, senderSes, shop],
  );
  const isLocked = (app) =>
    Boolean(app.access && subscription?.appAccess && !subscription.appAccess[app.access]);

  // live health, only for the apps that are connected
  const hid = tenant().hid;
  const byId = (id) => INTEGRATIONS.find((app) => app.id === id);
  const exotelOn = loaded && isConnected(byId("exotel"));
  const whatsappOn = loaded && isConnected(byId("metaWhatsapp"));
  const exotel = useGetExotelOverviewQuery(hid, { skip: !hid || !exotelOn });
  const whatsapp = useGetWhatsAppAccountQuery(hid, { skip: !hid || !whatsappOn });
  const health = {
    exotel: { query: exotel, checks: exotelOn ? exotelChecks(exotel.data) : [] },
    metaWhatsapp: { query: whatsapp, checks: whatsappOn ? whatsappChecks(whatsapp.data) : [] },
    senderMailbox: { query: mailboxQuery, checks: senderMailboxChecks(senderMailbox, senderSes) },
    woocommerce: { query: shopQuery, checks: wooCommerceChecks(shop) },
    chatgptads: { query: chatGptAds, checks: chatGptAdsChecks(chatGptAds.currentData) },
    // e.g. pages of the hotel's own Facebook sign-in that nobody linked: their leads are not saved
    meta: {
      query: null,
      checks: (apps?.apps?.meta_leads?.warnings || []).map((w) => ({
        id: w.code,
        label: "Facebook pages",
        status: "warn",
        detail: w.message,
      })),
    },
  };

  // the Analytics properties of the Google account just signed in to
  const loadGaProperties = async (email) => {
    setGa({ ...GA_CLOSED, open: true, email, loading: true });
    try {
      const data = await getGaProperties(tenant().hid).unwrap();
      setGa({ ...GA_CLOSED, open: true, email: data.email, properties: data.properties });
    } catch (error) {
      setGa({ ...GA_CLOSED, open: true, email, error: errorText(error, "Could not load your Analytics properties.") });
    }
  };

  // the sign-in popup of Google Analytics answers with a message to this window
  const connectGa = async () => {
    stopGaRef.current?.();
    // on the click itself: a popup opened after the request gets blocked
    const popup = openPopup("", "GoogleAnalyticsAuth");
    if (!popup) {
      showToast({ message: "Your browser blocked the Google window. Allow pop-ups for this page, then try again.", type: "error" });
      return;
    }
    const onMessage = (event) => {
      if (event.origin !== new URL(API_URLS.app).origin) return;
      const { type, email, reason } = event.data || {};
      if (type !== "GOOGLE_OAUTH_SUCCESS" && type !== "GOOGLE_OAUTH_FAILED") return;
      stopGaRef.current?.();
      if (type === "GOOGLE_OAUTH_SUCCESS") loadGaProperties(email);
      else showToast({ message: GA_FAILED[reason] || "Google Analytics could not be connected. Please try again.", type: "error" });
    };
    stopGaRef.current = () => window.removeEventListener("message", onMessage);
    window.addEventListener("message", onMessage);
    try {
      const { url } = await startGaConnect(tenant().hid).unwrap();
      popup.location.href = url;
    } catch (error) {
      popup.close();
      stopGaRef.current();
      showToast({ message: errorText(error, "Could not start connecting Google Analytics."), type: "error" });
    }
  };

  useEffect(() => () => stopGaRef.current?.(), []);

  // gian-new sends the user back from Google with ?gmail=connected|cancelled|error
  const gmailResult = searchParams.get("gmail");
  useEffect(() => {
    if (!gmailResult) return;
    const messages = {
      connected: { message: "Gmail connected" },
      cancelled: { message: "Gmail was not connected: the Google sign-in was cancelled.", type: "error" },
      error: {
        message: "Gmail could not be connected. Please try again, or contact Eazotel support if it keeps failing.",
        type: "error",
      },
    };
    showToast(messages[gmailResult] || messages.error);
    if (gmailResult === "connected") refresh();
    const next = new URLSearchParams(searchParams);
    next.delete("gmail");
    navigate({ search: next.toString() }, { replace: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gmailResult]);

  // gian-new sends the user back from Google with
  // ?googleAds=connected&connection=<id>[&problem=…] | cancelled | expired | failed | agency_login
  const googleAdsResult = searchParams.get("googleAds");
  useEffect(() => {
    if (!googleAdsResult) return;
    const connection = searchParams.get("connection");
    const messages = {
      cancelled: { message: "Google Ads was not connected: the Google sign-in was cancelled.", type: "error" },
      expired: { message: "The Google sign-in took too long. Click Connect again.", type: "error" },
      agency_login: {
        message:
          "That's Eazotel's own Google login, which can't be connected to one hotel. Sign in with your hotel's Google account, or ask your Eazotel account manager to link your Google Ads.",
        type: "error",
      },
      failed: { message: "Google Ads could not be connected. Please try again, or contact Eazotel support.", type: "error" },
    };
    if (googleAdsResult === "connected" && connection) {
      setGoogleAdsPick({ connectionId: connection, problem: searchParams.get("problem") });
    } else {
      showToast(messages[googleAdsResult] || messages.failed);
    }
    const next = new URLSearchParams(searchParams);
    ["googleAds", "connection", "problem"].forEach((k) => next.delete(k));
    navigate({ search: next.toString() }, { replace: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [googleAdsResult]);

  // back from the shop's own Approve page: ?woocommerce=back&success=1|0
  const shopResult = searchParams.get("woocommerce");
  useEffect(() => {
    if (!shopResult) return;
    if (searchParams.get("success") === "1") {
      showToast({ message: "Shop connected. Its orders are arriving now." });
      shopQuery.refetch();
      navigate(integrationPath("woocommerce"), { replace: true });
      return;
    }
    showToast({ message: "The shop was not connected: the approval was cancelled.", type: "error" });
    navigate({ search: "" }, { replace: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [shopResult]);

  const metaResult = searchParams.get("meta");
  useEffect(() => {
    if (!metaResult) return;
    showToast(metaResultToast(metaResult, searchParams));
    if (metaResult === "connected") refresh();
    const next = new URLSearchParams(searchParams);
    ["meta", "linked", "kept", "unlinked", "pages"].forEach((k) => next.delete(k));
    navigate({ search: next.toString() }, { replace: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [metaResult]);

  const closeGa = () => setGa(GA_CLOSED);

  // The tab is opened on the click itself and pointed at the sign-in page once
  // the API answers; opening it after the await gets it eaten by popup blockers
  // whenever the backend is slow to wake up.
  const openInNewTab = async (request, pickUrl, name) => {
    const tab = window.open("", "_blank");
    try {
      const response = await request();
      const url = pickUrl(response);
      if (!url) throw new Error(response?.responseMessage);
      awaitingRef.current = true;
      if (tab && !tab.closed) {
        tab.opener = null;
        tab.location.href = url;
      } else {
        window.open(url, "_blank");
      }
    } catch (error) {
      tab?.close();
      showToast({ message: errorText(error, `Could not start connecting ${name}.`), type: "error" });
    }
  };

  const connect = async (app) => {
    setBusyId(app.id);
    try {
      switch (app.id) {
        case "metaWhatsapp":
          // the popup has to open on the click itself (no await before it)
          return whatsappSignup.start();
        case "meta":
          // gian-new runs the sign-in once Meta is moved there; until then gian does
          return apps?.capabilities?.metaSignIn
            ? await openInNewTab(() => startMetaSignIn(tenant().hid).unwrap(), (r) => r?.url, app.name)
            : await openInNewTab(
                () => connectMetaLead(tenant()).unwrap(),
                (r) => r?.result?.docs?.authUrl,
                app.name,
              );
        case "googleadsinsights": {
          // same tab: Google sends the user back to this page to pick the accounts
          try {
            const data = await startGoogleAdsConnect({ hid: tenant().hid || undefined }).unwrap();
            if (!data?.url) throw new Error();
            window.location.href = data.url;
          } catch (error) {
            showToast({ message: errorText(error, "Could not start connecting Google Ads."), type: "error" });
          }
          return;
        }
        case "gmail": {
          const data = await startGmailAuth(tenant().hid).unwrap();
          if (!data?.url) throw new Error();
          window.location.href = data.url;
          return;
        }
        case "google_analytics":
          return await connectGa();
        case "gmb":
          awaitingGbpRef.current = true;
          return await openInNewTab(
            () => startGbpAuth(tenant().ndid).unwrap(),
            (r) => r?.googleAuthUrl,
            app.name,
          );
        case "exotel":
          return setDialog("exotel");
        case "otp-less":
          return setDialog("otp-less");
        case "WebsiteTracking":
          return setDialog("tracking");
        case "senderMailbox":
          return setDialog("mailbox");
        case "woocommerce":
          if (shopQuery.currentData?.canManage === false) {
            showToast({ message: "Only the account owner or an admin can connect the shop.", type: "error" });
            return;
          }
          return setDialog("woocommerce");
        case "chatgptads":
          if (chatGptAds.currentData?.canManage === false) {
            showToast({ message: "Only the account owner or an admin can connect ChatGPT Ads.", type: "error" });
            return;
          }
          return setDialog("chatgpt-ads");
        default:
          return;
      }
    } catch {
      showToast({ message: `Could not start connecting ${app.name}.`, type: "error" });
    } finally {
      setBusyId(null);
    }
  };

  // what disconnecting really stops, said before it happens
  const disconnectText = (app) => {
    if (app.id === "meta") {
      const pages = (apps?.apps?.meta_leads?.details?.pages || []).map((p) => p.name || p.pageId);
      return pages.length
        ? `New leads from ${pages.join(", ")} will no longer reach this property. Leads already saved stay. You can connect again any time.`
        : "New Facebook and Instagram form leads will no longer reach this property. You can connect again any time.";
    }
    if (app.id === "exotel") {
      return "Calls from the dashboard stop for this property. Your Exotel keys are removed unless another of your properties still uses them.";
    }
    if (app.id === "woocommerce") {
      return "The key and the orders saved here are deleted, and Shop sales closes. Your shop itself is not touched. You can connect it again any time.";
    }
    if (app.id === "chatgptads") {
      return "The key and the numbers saved here are deleted. Your ads in ChatGPT keep running. Also delete the key in ChatGPT Ads Manager if you no longer need it.";
    }
    if (app.id === "gmail") return "Your mailbox stops syncing with the dashboard. Emails already synced stay.";
    return `${app.name} will stop syncing with your dashboard. You can connect it again any time.`;
  };

  const disconnect = async (app) => {
    // asks, disconnects on Meta too and shows its own messages
    if (app.id === "metaWhatsapp") return whatsappDisconnect.disconnect();

    const confirmed = await confirm(disconnectText(app), {
      title: `Disconnect ${app.name}?`,
      confirmText: "Disconnect",
    });
    if (!confirmed) return false;

    setBusyId(app.id);
    try {
      if (app.id === "senderMailbox") {
        if (senderSes) await deleteSesSender();
        if (senderMailbox) await deleteSenderMailbox();
        await mailboxQuery.refetch();
      } else if (app.id === "woocommerce") {
        await disconnectShop(tenant().hid).unwrap();
      } else if (app.id === "chatgptads") {
        for (const a of chatGptAds.currentData?.accounts || []) await disconnectChatGptAds(a.accountId).unwrap();
        await checkIntegrationStatus();
      } else if (app.id === "gmb") {
        // every Google account this client connected
        const accounts = [
          ...new Set([...gbpConnections.map((c) => c.googleAccountId), ...gbpLocations.map((l) => l.googleAccountId)].filter(Boolean)),
        ];
        await Promise.all(accounts.map((id) => disconnectGbp(id).unwrap()));
      } else if (app.id === "googleadsinsights") {
        // the hotel's own Google sign-ins; accounts Eazotel linked stay until Eazotel removes them
        const own = googleAdsStatus.data?.connections || [];
        if (!own.length) {
          throw new Error("Eazotel manages your Google Ads accounts. Ask your Eazotel account manager to remove them.");
        }
        for (const c of own) await disconnectGoogleAds(c.id).unwrap();
        await checkIntegrationStatus();
      } else if (GIAN_NEW_APP[app.id] && apps) {
        const result = await disconnectApp({ hid: tenant().hid, app: GIAN_NEW_APP[app.id] }).unwrap();
        if (app.id === "google_analytics") {
          setIsGaConnected(false);
          localStorage.removeItem("activePropertyId");
          window.dispatchEvent(new CustomEvent("dashboard_property_changed", { detail: {} }));
        }
        await checkIntegrationStatus();
        showToast({ message: result?.message || `${app.name} disconnected` });
        return true;
      } else if (app.id === "google_analytics") {
        await disconnectGa(tenant().hid).unwrap();
        setIsGaConnected(false);
        localStorage.removeItem("activePropertyId");
        window.dispatchEvent(new CustomEvent("dashboard_property_changed", { detail: {} }));
      } else {
        const response = await disconnectIntegration({
          hid: tenant().hid,
          id: app.disconnectId || app.statusKey,
        }).unwrap();
        if (!response?.success) throw new Error(response?.responseMessage);
        await checkIntegrationStatus();
      }
      showToast({ message: `${app.name} disconnected` });
      return true;
    } catch (error) {
      showToast({ message: errorText(error, `Could not disconnect ${app.name}.`), type: "error" });
      return false;
    } finally {
      setBusyId(null);
    }
  };

  const dialogs = (
    <>
      {googleAdsPick && (
        <GoogleAdsAccountsDialog
          connectionId={googleAdsPick.connectionId}
          problem={googleAdsPick.problem}
          onClose={() => setGoogleAdsPick(null)}
          onLinked={refresh}
        />
      )}
      <ExotelDialog
        open={dialog === "exotel"}
        onClose={() => setDialog(null)}
        onConnected={async () => {
          setDialog(null);
          await checkIntegrationStatus();
          navigate(integrationPath("exotel"));
        }}
      />
      <OtpLessDialog open={dialog === "otp-less"} onClose={() => setDialog(null)} />
      <WebsiteTrackingDialog open={dialog === "tracking"} onClose={() => setDialog(null)} />
      <SenderMailboxDialog
        open={dialog === "mailbox"}
        onClose={() => setDialog(null)}
        mailbox={senderMailbox}
        ses={senderSes}
        presets={mailboxPresets}
        onChange={() => mailboxQuery.refetch()}
      />
      <WooCommerceDialog
        open={dialog === "woocommerce"}
        shop={shop}
        oneClick={Boolean(shopQuery.currentData?.oneClick)}
        onClose={() => setDialog(null)}
        onConnected={() => {
          setDialog(null);
          navigate(integrationPath("woocommerce"));
        }}
      />
      <ChatGptAdsDialog
        open={dialog === "chatgpt-ads"}
        onClose={() => setDialog(null)}
        onConnected={async () => {
          setDialog(null);
          await checkIntegrationStatus();
          navigate(integrationPath("chatgpt-ads"));
        }}
      />
      <GaPropertyDialog
        open={ga.open}
        email={ga.email}
        properties={ga.properties}
        loading={ga.loading}
        error={ga.error}
        onClose={closeGa}
        onSaved={(propertyId) => {
          // Search Console works off this property
          announcePropertyChange(propertyId);
          closeGa();
          refresh();
        }}
      />
    </>
  );

  return {
    // wait for the mailbox and the shop too, or they flash "Connect" before they are known
    loaded: loaded && !mailboxQuery.isLoading && !shopQuery.isLoading,
    refresh,
    integrationStatus,
    // gian-new's answer per app (summary, warnings, details), null when it did not answer
    apps,
    gbpLocations,
    isConnected,
    isLocked,
    busyId,
    connect,
    disconnect,
    health,
    // opens the Exotel keys form, also to replace keys that are already saved
    editExotelKeys: () => setDialog("exotel"),
    // the shop's key form, also to replace a saved key
    editShopKey: () => setDialog("woocommerce"),
    // the ChatGPT Ads key form: a new key of a connected account, or another account
    editChatGptAdsKey: () => setDialog("chatgpt-ads"),
    senderMailbox,
    senderSes,
    // the mailbox dialog: status, Send test, edit the password, disconnect
    manageSenderMailbox: () => setDialog("mailbox"),
    chooseGoogleAdsAccounts: (connectionId) => setGoogleAdsPick({ connectionId, problem: null }),
    googleAdsStatus,
    dialogs,
  };
};
