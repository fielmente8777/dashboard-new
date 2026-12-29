import { useSelector } from "react-redux";
import { useLocation, useParams } from "react-router-dom";
import BalanceAlertDialog from "../components/BalanceAlert/BalanceAlertDialog";
import FeatureLock from "../components/SubscriptionLock/FeatureLock";
import { appForPath, hasApp } from "../config/entitlements";
import { BASE_PATH, PAGES } from "../routes/paths";
import { isFullScreenPage } from "../components/chatbot/fullScreenPages";
import Navbar from "../components/Navbar/Navbar";
import Sidebar from "../components/Sidebar/Sidebar";
import SubscriptionLock from "../components/SubscriptionLock/SubscriptionLock";
import { useSubscriptionLock } from "../components/SubscriptionLock/useSubscriptionLock";
import { usePageScroll } from "./usePageScroll";
import ViewOnlyBanner from "../components/ViewOnly/ViewOnlyBanner";
import ViewOnlyPageNotice from "../components/ViewOnly/ViewOnlyPageNotice";
import { isHiddenForViewer } from "../components/ViewOnly/viewOnlyPages";
import { isViewerSession } from "../utils/session";
import { reportViewerPage } from "../utils/viewerPageReporter";
import { activityReporter } from "../utils/activityReporter";
import { Fragment, useEffect } from "react";
import { useAccountPageKey } from "../hooks/useAccountPageKey";
import { useCurrency } from "../hooks/useCurrency";

export default function DashboardLayout({ children }) {
  // an ended or paused subscription shows the renew screen in place of every page
  const lock = useSubscriptionLock();
  // a page whose app the plan doesn't include shows "add it to your plan" instead
  const subscription = useSelector((state) => state.subscription?.subscription);
  const { hid } = useParams();
  const { pathname } = useLocation();
  const page = pathname.replace(`${BASE_PATH}/${hid}`, "").replace(/^\/+|\/+$/g, "");
  const app = appForPath(page);
  // the way out of a lock: the plans page always opens
  const onPlans = page === PAGES.PLANS;
  const missingApp = app && !hasApp(subscription, app) ? app : null;
  // a new page opens at the top; Back returns to where it was
  const scrollRef = usePageScroll();
  // another currency picked (top bar or a page's switcher): the page is drawn again, like
  // Google Ads reloads when its currency changes, so no price is left in the old one
  const { viewKey } = useCurrency();
  // another client or property: the page starts fresh, so an unsaved form never lands in the wrong one
  const { accountKey, leaving } = useAccountPageKey();
  // a view-only login: a banner over every page, and the account-management pages closed
  const viewOnly = isViewerSession();
  const closedForViewer = viewOnly && isHiddenForViewer(page);
  // what a view-only login looks at goes to the account's Activity (utils/viewerPageReporter.js)
  // and what Eazotel staff open inside a client's dashboard goes to the console's Activity
  useEffect(() => {
    if (viewOnly) reportViewerPage(page || "dashboard", hid);
    else activityReporter.pageOpened(page || "dashboard", hid);
  }, [viewOnly, page, hid]);

  return (
    // pinned to the screen and clipped (not just overflow-hidden, which a focus or
    // scrollIntoView can still scroll): only the page area below scrolls, so the sidebar
    // and top bar never slide up and leave a blank strip
    <div className="fixed inset-0 flex overflow-clip">
      <Sidebar />

      <div className="flex-1 min-w-0 h-full flex flex-col overflow-hidden scrollbar-hidden bg-app-bg transition-colors duration-200">
        <div>
          <Navbar />
          {viewOnly && <ViewOnlyBanner />}
        </div>

        <div ref={scrollRef} className="flex-1 h-full overflow-y-auto overflow-x-hidden scrollbar-hidden">
          {leaving ? null : closedForViewer ? (
            <ViewOnlyPageNotice />
          ) : lock.locked && !onPlans ? (
            <SubscriptionLock lock={lock} />
          ) : missingApp ? (
            <FeatureLock app={missingApp} />
          ) : (
            <Fragment key={`${viewKey}:${accountKey}`}>{children}</Fragment>
          )}
          {/* room for the AI assistant button at the bottom right (chatbot/ChatbotWidget.jsx):
              the last row of any page can be scrolled clear of it. Full-screen chat pages
              don't scroll; there the button docks to the right edge instead. */}
          {!isFullScreenPage(pathname) && <div aria-hidden="true" className="h-20 sm:h-24" />}
        </div>
      </div>

      {/* calling balance low / used up: once a day, only for admins and people who can call;
          not while the subscription has ended - the renew screen comes first */}
      {!lock.locked && !viewOnly && <BalanceAlertDialog />}
    </div>
  );
}
