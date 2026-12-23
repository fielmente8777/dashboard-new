import { API_URLS } from "../config/env";
import { ROUTES } from "../routes/paths";
import { clearSession, getToken, isSwitchedAccount, isViewerSession, openClientSession, replaceSignedInToken } from "./session";
import { endedLoginPath, isClientClosed, isSignInOver } from "./sessionRules";

// gian-new sign-in helpers that run outside RTK Query (baseApi calls them, so they can't use it).
//
// The refresh token is gian-new's httpOnly `ez_rt` cookie: the browser sends it by itself with
// `credentials: "include"`. Each refresh gives a new access token and a new cookie.

const AUTH_URL = `${API_URLS.app}/api/v1/auth`;
// staff: the clients they may switch into, and opening one
export const SWITCH_URL = `${API_URLS.app}/api/v1/admin/dashboard-switch/clients`;

let pending = null;

// A new access token of the person signed in, or null when the sign-in is over (expired, signed out on another device,
// password changed, removed from the team). Requests that fail together share one refresh:
// gian-new answers a second refresh with the same cookie as theft and ends the session.
export const refreshSignedInToken = () => {
  if (!pending) {
    pending = requestRefresh().finally(() => {
      pending = null;
    });
  }
  return pending;
};

const requestRefresh = async (attempt = 1) => {
  try {
    const res = await fetch(`${AUTH_URL}/refresh`, { method: "POST", credentials: "include" });
    // another tab is refreshing with the same cookie right now: wait a moment and retry
    if (res.status === 409 && attempt < 3) {
      await new Promise((resolve) => setTimeout(resolve, 400 * attempt));
      return requestRefresh(attempt + 1);
    }
    if (!res.ok) return isSignInOver(res.status) ? null : undefined;
    const token = (await res.json())?.data?.accessToken;
    if (!token) return undefined;
    replaceSignedInToken(token);
    return token;
  } catch {
    // offline or gian-new down: not a sign-out; the caller shows the error
    return undefined;
  }
};

// A new token for the account being shown. Normally that is the person's own; while staff are
// switched into a client it is that client's again (its token lasts an hour), never the staff
// member's own: the page would show the client's name over another account's data.
export const refreshAccessToken = async () => {
  const own = await refreshSignedInToken();
  if (!own || !isSwitchedAccount()) return own;
  reopening ??= reopenClient(own).finally(() => {
    reopening = null;
  });
  return reopening;
};

let reopening = null;

const reopenClient = async (ownToken) => {
  try {
    const ndid = localStorage.getItem("ndid");
    const res = await fetch(`${SWITCH_URL}/${encodeURIComponent(ndid)}/open`, {
      method: "POST",
      headers: { Authorization: `Bearer ${ownToken}` },
    });
    if (isClientClosed(res.status)) return null;
    const opened = res.ok ? (await res.json())?.data : null;
    if (!opened?.token) return undefined;
    openClientSession(opened.token, opened.ndid);
    return opened.token;
  } catch {
    return undefined;
  }
};

// The sign-in is over: sign out here and open the login page, which says why. Never settles
// while the page is leaving, so no "Invalid token" message flashes up in between.
export const endSession = () => {
  clearSession();
  // already there (an old sign-in found while opening the login page): nothing to explain
  if (window.location.pathname === ROUTES.LOGIN) return Promise.resolve();
  window.location.assign(endedLoginPath(ROUTES.LOGIN));
  return new Promise(() => {});
};

// fetch() with the sign-in token, for calls outside RTK Query (downloads, recordings, the AI
// chat): like baseApi, an expired token is renewed once, and a finished sign-in signs out.
export const authFetch = async (url, options = {}) => {
  const send = (token) =>
    fetch(url, { ...options, headers: { ...options.headers, Authorization: `Bearer ${token}` } });
  const token = getToken();
  // signed out in another tab
  if (!token) await endSession();
  const response = await send(token);
  if (response.status !== 401) return response;
  // a view-only token can't be renewed
  const fresh = isViewerSession() ? null : await refreshAccessToken();
  if (fresh === null) await endSession();
  if (!fresh) throw new Error("Unable to reach the server. Please try again in a moment.");
  return send(fresh);
};

// Ends this device's session on gian-new (its refresh cookie stops working). Best effort: the
// browser signs out locally even when gian-new can't be reached.
export const endAppSession = async () => {
  try {
    await fetch(`${AUTH_URL}/logout`, { method: "POST", credentials: "include" });
  } catch {
    // nothing more to do offline
  }
};
