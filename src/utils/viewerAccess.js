import { API_URLS } from "../config/env";
import { getToken, isViewerSession } from "./session";

// View-only logins (gian-new viewers module).
//
// A view-only sign-in holds a token that nexon and gian refuse. Every request
// for those two backends goes to gian-new's read-only gateway instead:
//   /api/v1/viewer/proxy/<core|node|app>/<the usual path>
// The gateway lets reads through and refuses changes (403 VIEW_ONLY), and
// talks to nexon / gian with a token that never reaches the browser.
// gian-new ("app") goes through the gateway too: it lets only the Google Ads,
// Analytics and Search Console reads through. Other backends (GRM, sales agent) are not served to viewers.

const GATEWAY_SERVICES = ["core", "node", "app"];

// The gateway URL for a request, or null when this backend is not served to viewers.
export const viewerUrl = (service, path) =>
  GATEWAY_SERVICES.includes(service)
    ? `${API_URLS.app}/api/v1/viewer/proxy/${service}${path}`
    : null;

// For hand-built links (fetch, <audio>, downloads): the normal URL, or for a
// view-only login the gateway URL. `withToken` adds the token as
// ?viewer_token= for elements that can't send an Authorization header.
export const backendUrl = (service, path, { withToken = false } = {}) => {
  if (!isViewerSession()) return `${API_URLS[service]}${path}`;
  const url = viewerUrl(service, path);
  if (!url || !withToken) return url;
  return `${url}${url.includes("?") ? "&" : "?"}viewer_token=${encodeURIComponent(getToken() || "")}`;
};

// Where a view-only session goes when its account comes back empty (no hotel):
// back to sign-in with an explanation, never to onboarding. A viewer can't
// create a hotel, and an empty account means the dashboard can't find it.
export { VIEWER_UNAVAILABLE_PATH } from "./viewerRules";
export const VIEWER_UNAVAILABLE_MESSAGE =
  "This view-only login can't open the dashboard right now. Please ask the account owner or Eazotel support.";

export { isViewerSession };
