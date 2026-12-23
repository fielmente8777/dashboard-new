import { API_URLS } from "../config/env";
import { getToken, isSwitchedAccount, setAppSession } from "./session";

// Moves a sign-in that started somewhere else onto a gian-new session (dashboard v3):
//
// 1. The website's links: dashboard.eazotel.com/?id=<token> (after its login or onboarding).
//    The token leaves the address bar before anything else loads.
// 2. An old nexon token already in this browser (signed in on the v2 dashboard).
//
// A nexon token (HS256) is swapped at gian-new's POST /api/v1/auth/legacy/exchange for a
// normal session: a 15-minute access token plus the ez_rt refresh cookie. A gian-new token
// (RS256) is used as it is. nexon keeps working for the Android app either way.

/** set while a staff member looks at a client account from the admin console */
export const STAFF_ACCESS_KEY = "eazotel_staff_access";

const EXCHANGE_URL = `${API_URLS.app}/api/v1/auth/legacy/exchange`;

/** the token's signing algorithm, or null when it isn't a JWT */
export const tokenAlgorithm = (token) => {
  try {
    const part = String(token).split(".")[0].replace(/-/g, "+").replace(/_/g, "/");
    return JSON.parse(atob(part)).alg ?? null;
  } catch {
    return null;
  }
};

export const isNexonToken = (token) => tokenAlgorithm(token) === "HS256";

/** the ?id= token of the website's links, removed from the address bar */
export const takeLinkToken = () => {
  const url = new URL(window.location.href);
  const token = url.searchParams.get("id");
  if (!token || !tokenAlgorithm(token)) return null;
  url.searchParams.delete("id");
  window.history.replaceState(null, "", `${url.pathname}${url.search}${url.hash}`);
  return token;
};

/** a gian-new access token for a nexon token, or null when gian-new refuses it */
export const exchangeNexonToken = async (token) => {
  try {
    const res = await fetch(EXCHANGE_URL, {
      method: "POST",
      credentials: "include",
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!res.ok) return null;
    return (await res.json())?.data?.accessToken ?? null;
  } catch {
    return null;
  }
};

/**
 * Runs before the route guard. True when this browser now has a gian-new sign-in from a link
 * or an old token; false when there was nothing to move (or the old token was refused).
 */
export const adoptHandoffSignIn = async () => {
  const linked = takeLinkToken();
  // staff looking at a client: that token must never become a sign-in as the client
  if (!linked && (localStorage.getItem(STAFF_ACCESS_KEY) || isSwitchedAccount())) return false;
  const token = linked ?? getToken();
  if (!token) return false;
  if (!isNexonToken(token)) {
    if (linked) setAppSession(linked, { remember: true });
    return Boolean(linked);
  }
  const accessToken = await exchangeNexonToken(token);
  if (!accessToken) return false;
  setAppSession(accessToken, { remember: true });
  return true;
};
