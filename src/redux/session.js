import { sessionApi } from "./api/sessionApi";
import { getAccountToken } from "../utils/session";

// The account whose data is shown. (Dashboard v3 signs in with gian-new only: one token. The
// old owner client-switcher, which kept a second token, went with nexon.)
const getToken = getAccountToken;

// Loading and refreshing what every page needs about the signed-in account.
// One gian-new call (GET /api/v1/session); its answer lands in the userProfile and
// subscription slices (see their extraReducers).

const { getSession, getWebsiteData } = sessionApi.endpoints;

// the cache keeps the answers; nothing has to stay subscribed
const ONCE = { subscribe: false };
const FRESH = { subscribe: false, forceRefetch: true };

// Starts the session load if it is not loaded yet for this token. Resolves once it is in
// (a cached answer resolves at once) with [result], where result.data is the profile in
// nexon's getuser shape, as callers such as the onboarding form read it.
export const loadSession =
  ({ force = false } = {}) =>
  async (dispatch) => {
    const token = getToken();
    if (!token) return [];
    const result = await dispatch(getSession.initiate(token, force ? FRESH : ONCE));
    return [{ ...result, data: result.data?.profile }];
  };

// The website data of one location (the selected one by default).
export const loadWebsiteData =
  (hid, { force = false } = {}) =>
  (dispatch, getState) => {
    const token = getToken();
    if (!token) return Promise.resolve();
    const id = hid ?? getState().userProfile.hid;
    return dispatch(
      getWebsiteData.initiate(
        { token, hid: id == null ? null : String(id) },
        force ? FRESH : ONCE,
      ),
    );
  };

// The profile, the plan and the access all come from the same answer, so both reload it.
export const refreshProfile = () => (dispatch) => dispatch(loadSession({ force: true }));

export const refreshSubscription = () => (dispatch) => dispatch(loadSession({ force: true }));

export const refreshWebsiteData = (hid) => loadWebsiteData(hid, { force: true });
