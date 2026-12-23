import { getCookie, removeCookie, setCookie } from "./handleCookies.js";
import { LAST_LOCATIONS_KEY } from "./lastLocation.js";

const TOKEN_KEY = "token";
// the route-guard cookie of a gian-new sign-in (setAppSession): "signed in", not a token
const SIGNED_IN_MARKER = "1";

// The token is kept in both places for now: the route guard reads the cookie,
// while the older API calls read localStorage directly.
export const getToken = () => localStorage.getItem(TOKEN_KEY) || null;

// An owner who switches into a client account gets that account's token in
// localStorage, while the cookie keeps their own sign-in:
// the account whose data is shown
// (a gian-new sign-in keeps only the marker "1" in the cookie, never a token: see setAppSession)
const cookieToken = () => {
  const value = getCookie(TOKEN_KEY);
  return value && value !== SIGNED_IN_MARKER ? value : null;
};
export const getAccountToken = () => getToken() || cookieToken() || null;
// the person signed in
export const getSignedInToken = () => cookieToken() || localStorage.getItem(OWN_TOKEN_KEY) || getToken();

// --- staff switched into a client account (the sidebar's account list) ---
// With a gian-new sign-in the cookie holds no token, so the staff member's own token is kept
// here while localStorage "token" is the client's. Goes with the rest of the account storage.
const OWN_TOKEN_KEY = "eazotel_own_token";

export const isSwitchedAccount = () => Boolean(localStorage.getItem(OWN_TOKEN_KEY));

export const openClientSession = (clientToken, ndid) => {
  // switching again from one client to the next keeps the staff member's token
  const own = getSignedInToken();
  if (own) localStorage.setItem(OWN_TOKEN_KEY, own);
  localStorage.setItem(TOKEN_KEY, clientToken);
  localStorage.setItem("ndid", ndid);
};

// a renewed access token of the person signed in: the client account shown stays as it is
export const replaceSignedInToken = (accessToken) => {
  localStorage.setItem(isSwitchedAccount() ? OWN_TOKEN_KEY : TOKEN_KEY, accessToken);
};

// How long the sign-in cookie lives (the route guard reads it):
//   remember true  -> as long as the token itself (nexon / gian-new tokens: 15 days;
//                     a view-only token: its own expiresAt, 12 hours)
//   remember false -> until the browser is closed
//   not given      -> 1 day (staff opening a client account, and every older caller)
const TOKEN_DAYS = 15;

export const cookieLifetime = (remember, expiresAt) => {
  if (remember === undefined) return { days: 1 };
  if (!remember) return { session: true };
  const until = expiresAt ? new Date(expiresAt).getTime() : NaN;
  if (Number.isFinite(until)) return { seconds: Math.max(60, Math.floor((until - Date.now()) / 1000)) };
  return { days: TOKEN_DAYS };
};

export const setSession = (token, { remember, expiresAt } = {}) => {
  // an ordinary sign-in is never view-only (setViewerSession sets the marker after this)
  localStorage.removeItem("eazotel_viewer");
  localStorage.removeItem(OWN_TOKEN_KEY);
  localStorage.setItem(TOKEN_KEY, token);
  setCookie(TOKEN_KEY, token, cookieLifetime(remember, expiresAt));
};

// --- gian-new sign-in (dashboard v3) ---
// gian-new gives a short access token (15 minutes) and keeps the refresh token in its own
// httpOnly cookie (`ez_rt`), which page code can't read. The access token goes where every
// call reads it (localStorage "token"); the "token" cookie is only the route guard's
// "signed in" marker, so it lives as long as the sign-in: 30 days with "Remember me" (gian-new
// keeps a used session alive that long), else until the browser closes. An expired access
// token is renewed by utils/appAuth.js, never by signing in again.
const SIGN_IN_DAYS = 30;

export const setAppSession = (accessToken, { remember } = {}) => {
  localStorage.removeItem(VIEWER_KEY);
  localStorage.removeItem("eazotel_staff_access");
  localStorage.removeItem(OWN_TOKEN_KEY);
  localStorage.setItem(TOKEN_KEY, accessToken);
  setCookie(TOKEN_KEY, SIGNED_IN_MARKER, remember ? { days: SIGN_IN_DAYS } : { session: true });
};

// --- view-only logins ---
// A view-only sign-in (gian-new viewers module) keeps its token like any other, plus this
// marker: every request then goes through gian-new's read-only gateway (baseApi), and the
// screens hide what a viewer can't use. It goes with the rest of the account storage.
const VIEWER_KEY = "eazotel_viewer";

// { loginId, name, hotelName, expiresAt } or null
export const getViewerSession = () => {
  try {
    return JSON.parse(localStorage.getItem(VIEWER_KEY) || "null");
  } catch {
    return null;
  }
};

export const isViewerSession = () => Boolean(getViewerSession());

export const setViewerSession = (token, viewer, expiresAt, remember = false) => {
  setSession(token, { remember, expiresAt });
  localStorage.setItem(VIEWER_KEY, JSON.stringify({ ...viewer, expiresAt }));
};

// Choices that belong to this browser, not to the account: they survive
// signing out, an expired session and switching accounts. (Wiping them made
// the dashboard fall back to the system's light/dark mode after a refresh.)
const DEVICE_PREFERENCES = ["eazotel_color_mode", "eazotel_remember_me", LAST_LOCATIONS_KEY];

// Empties localStorage except the device preferences above.
export const clearAccountStorage = () => {
  const kept = DEVICE_PREFERENCES.map((key) => [key, localStorage.getItem(key)]);
  localStorage.clear();
  kept.forEach(([key, value]) => {
    if (value !== null) localStorage.setItem(key, value);
  });
};

export const clearSession = () => {
  clearAccountStorage();
  removeCookie(TOKEN_KEY);
};
