import { BASE_PATH } from "../../routes/paths";
import { createApi, fetchBaseQuery } from "@reduxjs/toolkit/query/react";
import { API_URLS } from "../../config/env";
import { getToken, isViewerSession } from "../../utils/session";
import { viewerUrl } from "../../utils/viewerAccess";
import { endSession, refreshAccessToken } from "../../utils/appAuth";
import { isAiCreditsBlock, notifyAiCreditsBlocked } from "../../utils/aiCreditsEvents";

// This computer only (npm run dev + .env.local): the Front Desk shows the local gian-new's data.
const LOCAL_DESK_URL = import.meta.env.DEV ? import.meta.env.VITE_LOCAL_FRONT_DESK_URL : "";
const localDesk = (request, api, extraOptions) => {
  if (!LOCAL_DESK_URL) return null;
  // nexon's front desk is live: a local booking's id can be a real booking's there
  if (request.url.startsWith("/frontdesk/")) {
    return { error: { status: 403, data: { message: "Changing a stay's dates is off while testing local data." } } };
  }
  if (!request.url.startsWith("/api/v1/front-desk")) return null;
  const headers = new Headers(request.headers);
  headers.set("Authorization", `Bearer ${import.meta.env.VITE_LOCAL_FRONT_DESK_TOKEN}`);
  return rawBaseQuery({ ...request, url: `${LOCAL_DESK_URL}${request.url}`, headers }, api, extraOptions);
};

const rawBaseQuery = fetchBaseQuery({ baseUrl: "" });

// Every request goes through here. Per endpoint, `extraOptions` can set:
//   service  - which backend to call: "core" (default) | "node" | "salesAgent" | "app"
//   skipAuth - true for public endpoints (login, forgot password, ...)
const baseQuery = async (args, api, extraOptions = {}) => {
  const { service = "core", skipAuth = false } = extraOptions;
  const request = typeof args === "string" ? { url: args } : args;
  const local = localDesk(request, api, extraOptions);
  if (local) return local;
  // a view-only login reads nexon and gian only through gian-new's read-only gateway
  const viewer = isViewerSession() && !(skipAuth && service === "app");

  const headers = new Headers(request.headers);
  const token = skipAuth && !viewer ? null : getToken();
  if (viewer) {
    // the view-only token is the only one this browser has; the gateway swaps it
    headers.set("Authorization", `Bearer ${token}`);
  } else if (token && !headers.has("Authorization")) {
    headers.set("Authorization", `Bearer ${token}`);
  }

  const url = viewer ? viewerUrl(service, request.url) : `${API_URLS[service]}${request.url}`;
  if (!url) {
    // a backend the gateway does not serve (billing, team, GRM ...): answered here
    return { error: { status: 403, data: { error: { code: "VIEW_ONLY", message: VIEW_ONLY_MESSAGE } } } };
  }

  // gian-new sign-in calls (login, refresh, logout) set and read its refresh cookie
  const credentials = service === "app" && !viewer ? "include" : request.credentials;
  let result = await rawBaseQuery({ ...request, url, headers, credentials }, api, extraOptions);

  // gian-new's access token lasts 15 minutes: renew it once with the refresh cookie and try
  // again. gian accepts the same token, so its 401s are renewed too. The sign-in calls
  // themselves never do this (a wrong code is a plain 401).
  // Signed out in another tab (no token left) counts too, on the dashboard's own pages.
  const signedInPage = Boolean(token) || (!skipAuth && window.location.pathname.startsWith(BASE_PATH));
  const renewable =
    (service === "app" || service === "node") && !viewer && signedInPage && !String(request.url).startsWith(AUTH_PATH);
  if (renewable && result.error?.status === 401) {
    const fresh = await refreshAccessToken();
    if (fresh) {
      headers.set("Authorization", `Bearer ${fresh}`);
      result = await rawBaseQuery({ ...request, url, headers, credentials }, api, extraOptions);
      // still refused by gian-new with a brand-new token: the person was switched off or removed
      // (gian refusing it is that page's own error, not a reason to sign out)
      if (service === "app" && result.error?.status === 401) {
        await endSession();
      }
    } else if (fresh === null) {
      // the sign-in is over (expired, signed out elsewhere, password changed)
      await endSession();
    } else {
      // gian-new can't be reached right now: a connection message, not "Invalid token"
      return { error: { status: "FETCH_ERROR", error: "Could not renew the sign-in" } };
    }
  }

  // An AI request stopped by the credit wallet: tell the user once (with a
  // recharge link) and refresh the wallet / AI status everywhere.
  if (result.error && isAiCreditsBlock(result.error.status, result.error.data)) {
    notifyAiCreditsBlocked(result.error.data);
    api.dispatch(baseApi.util.invalidateTags(["AiWallet"]));
  }

  // A view-only token rejected by the gateway: drop it and go back to login.
  // Dashboard v3 signs in with gian-new only; gian-new and gian 401s are handled above. nexon
  // can't read a gian-new token: its 401 means "this call has not moved yet", so the page shows
  // the error instead of signing the person out.
  if (viewer && token && result.error?.status === 401) await endSession();

  return result;
};

const AUTH_PATH = "/api/v1/auth/";

export const VIEW_ONLY_MESSAGE = "This login can only view. Ask the account owner to make changes.";

export const baseApi = createApi({
  reducerPath: "api",
  baseQuery,
  tagTypes: [],
  endpoints: () => ({}),
});

// The answer's body, also for a 4xx/5xx - what the old fetch helpers in
// services/api returned, so pages that read `success` / `responseMessage`
// from it keep working:
//   const response = responseBody(await getTemplates(hid));
// Throws when no answer came back at all (offline, not JSON), as fetch did.
export const responseBody = (result) => {
  if (!result.error) return result.data;
  if (typeof result.error.status === "number") return result.error.data;
  throw result.error;
};

// Providers such as Exotel answer with XML; keep only its <Message> text
// so the toast never shows raw markup.
const readableDetails = (details) => {
  if (typeof details !== "string") return "";
  if (!details.trim().startsWith("<")) return details;
  const match = details.match(/<Message>([\s\S]*?)<\/Message>/i);
  return match ? match[1].trim() : "";
};

export const getApiErrorMessage = (error, fallback = "Something went wrong") => {
  if (error?.status === "FETCH_ERROR") {
    return "Unable to reach the server. Please check your connection.";
  }
  const data = error?.data;
  // the Node APIs answer { error, details? }, the core API { Message }
  const nodeError =
    typeof data?.error === "string"
      ? data.error
      : // gian-new answers { success: false, error: { code, message } }
        typeof data?.error?.message === "string"
        ? data.error.message
        : "";
  const details = readableDetails(data?.details);
  if (nodeError && details) return `${nodeError}: ${details}`;
  return (
    data?.Message ||
    data?.message ||
    data?.msg ||
    data?.responseMessage ||
    nodeError ||
    fallback
  );
};
