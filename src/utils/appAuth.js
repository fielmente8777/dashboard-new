import { API_URLS } from "../config/env";
import { replaceAccessToken } from "./session";

// gian-new sign-in helpers that run outside RTK Query (baseApi calls them, so they can't use it).
//
// The refresh token is gian-new's httpOnly `ez_rt` cookie: the browser sends it by itself with
// `credentials: "include"`. Each refresh gives a new access token and a new cookie.

const AUTH_URL = `${API_URLS.app}/api/v1/auth`;

let pending = null;

// A new access token, or null when the sign-in is over (expired, signed out on another device,
// password changed, removed from the team). Requests that fail together share one refresh:
// gian-new answers a second refresh with the same cookie as theft and ends the session.
export const refreshAccessToken = () => {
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
    if (!res.ok) return null;
    const token = (await res.json())?.data?.accessToken;
    if (!token) return null;
    replaceAccessToken(token);
    return token;
  } catch {
    // offline or gian-new down: not a sign-out; the caller shows the error
    return undefined;
  }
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
