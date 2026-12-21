import { redirect } from "react-router-dom";
import store from "../redux/Store";
import { loadSession } from "../redux/session";
import {
  getUserNdid,
  selectNeedsOnboarding,
  setHid,
} from "../redux/slice/UserSlice";
import { PAGES, ROUTES, dashboardPath } from "../routes/paths";
import handleLocalStorage from "../utils/handleLocalStorage";
import { getCookie } from "../utils/handleCookies";
import { clearSession, getToken, isViewerSession } from "../utils/session";
import { endedLoginPath } from "../utils/sessionRules";
import { emptyAccountDestination } from "../utils/viewerRules";
import { getLastLocation, rememberLocation } from "../utils/lastLocation";
import { resolveHid } from "../utils/resolveLocation";
import { adoptHandoffSignIn } from "../utils/signInHandoff";

// Runs before a protected page renders: a signed-out user never sees it, and
// the page opens with the account and the selected hotel already known.
export const protectedLoader = async ({ request, params }) => {
  // the website's ?id= link or an old nexon sign-in becomes a gian-new session first
  if (!isViewerSession()) await adoptHandoffSignIn();
  const token = getCookie("token");
  if (!token) {
    // signed in here before (the cookie ran out): say so; a first visit just sees the login page
    const ended = Boolean(getToken());
    if (ended) clearSession();
    throw redirect(ended ? endedLoginPath(ROUTES.LOGIN) : ROUTES.LOGIN);
  }

  // The URL belongs to another hotel than the one this session selected.
  const storedHid = handleLocalStorage("hid");
  if (storedHid && params.hid && params.hid !== String(storedHid)) {
    // signs out, but keeps this browser's light/dark choice
    clearSession();
    throw redirect(endedLoginPath(ROUTES.LOGIN));
  }

  // waits only the first time; afterwards the answers come from the cache
  await store.dispatch(loadSession());
  const state = store.getState();
  const { user, authUser, hid } = state.userProfile;

  // A new account has no hotel yet: send it to onboarding first.
  // A view-only login is never new: an empty account means the dashboard can't
  // find it, so it is signed out with an explanation instead.
  if (selectNeedsOnboarding(state)) {
    const isViewer = isViewerSession();
    if (isViewer) clearSession();
    throw redirect(emptyAccountDestination({ isViewer, onboardingPath: ROUTES.ONBOARDING_FORM }));
  }

  const ndid = getUserNdid(user);
  if (ndid) localStorage.setItem("ndid", ndid);

  // keep the location selected last time, or fall back to the default one
  const nextHid =
    user?.Profile?.hotels && authUser
      ? resolveHid({
          hotels: user.Profile.hotels,
          authUser,
          // after a new sign-in "hid" is empty: the one last open in this account
          storedHid: localStorage.getItem("hid") || getLastLocation(ndid),
        })
      : null;
  if (nextHid && nextHid !== hid) store.dispatch(setHid(nextHid));
  const currentHid = nextHid ?? hid;
  if (nextHid) rememberLocation(ndid, nextHid);

  // An ended or paused subscription no longer redirects to the plans page:
  // DashboardLayout shows the renew screen in place of every page instead
  // (components/SubscriptionLock), so the sidebar and top bar stay.

  // "/" has no page of its own, and another location's url is not this
  // session's: open the selected location's dashboard
  const atRoot = new URL(request.url).pathname === ROUTES.ROOT;
  if (currentHid && (atRoot || (params.hid && params.hid !== currentHid))) {
    throw redirect(dashboardPath(PAGES.HOME, { hid: currentHid }));
  }
  return null;
};

// Every route: start loading the account in the background as soon as there
// is a token (the public pages, e.g. onboarding and plans, read it too).
export const sessionLoader = () => {
  store.dispatch(loadSession());
  return null;
};
