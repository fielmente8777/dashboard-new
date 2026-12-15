import { ROUTES } from "../../routes/paths";
import { createApi, fetchBaseQuery } from "@reduxjs/toolkit/query/react";
import { API_URLS } from "../../config/env";
import { clearSession, getToken, isViewerSession } from "../../utils/session";
import { viewerUrl } from "../../utils/viewerAccess";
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
//   service  - which backend to call: "core" (default) | "node" | "salesAgent" | "grm"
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

  const result = await rawBaseQuery({ ...request, url, headers }, api, extraOptions);

  // An AI request stopped by the credit wallet: tell the user once (with a
  // recharge link) and refresh the wallet / AI status everywhere.
  if (result.error && isAiCreditsBlock(result.error.status, result.error.data)) {
    notifyAiCreditsBlocked(result.error.data);
    api.dispatch(baseApi.util.invalidateTags(["AiWallet"]));
  }

  // Session expired or token rejected: drop it and go back to login.
  if (token && result.error?.status === 401) {
    clearSession();
    window.location.assign(ROUTES.LOGIN);
  }

  return result;
};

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
