import { getCookie, removeCookie, setCookie } from "./handleCookies.js";

const TOKEN_KEY = "token";

// The token is kept in both places for now: the route guard reads the cookie,
// while the older API calls read localStorage directly.
export const getToken = () => localStorage.getItem(TOKEN_KEY) || null;

// An owner who switches into a client account gets that account's token in
// localStorage, while the cookie keeps their own sign-in:
// the account whose data is shown
export const getAccountToken = () => getToken() || getCookie(TOKEN_KEY) || null;
// the person signed in
export const getSignedInToken = () => getCookie(TOKEN_KEY) || getToken();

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
  localStorage.setItem(TOKEN_KEY, token);
  setCookie(TOKEN_KEY, token, cookieLifetime(remember, expiresAt));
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
const DEVICE_PREFERENCES = ["eazotel_color_mode", "eazotel_remember_me"];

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
