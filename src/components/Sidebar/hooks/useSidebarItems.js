import { useMemo } from "react";
import { useSelector } from "react-redux";
import { appForPath, hasApp } from "../../../config/entitlements";
import { SidebarData } from "../../../data/SideBarData";
import { useMessengerEnabled } from "../../../hooks/useMessengerEnabled";
import { accessScopeMap, canUse } from "../../../pages/UserMgmt/userAccess";
import { useGetShopConnectionQuery } from "../../../redux/api/shopSalesApi";
import { selectHid } from "../../../redux/slice/UserSlice";
import { isHiddenForViewer } from "../../ViewOnly/viewOnlyPages";
import { isViewerSession } from "../../../utils/session";

// The sidebar entries the signed-in user is allowed to see.
// Admins see every entry (sub-links follow the subscription's app access);
// team members only see what is enabled for them at the selected location.
// Everyone only sees the apps the hotel's plan includes or it bought (config/entitlements.js):
// after the free trial an app that wasn't paid for disappears from the menu.
export const useSidebarItems = () => {
  const authUser = useSelector((state) => state.userProfile.authUser);
  const subscription = useSelector((state) => state.subscription?.subscription);
  const hid = useSelector(selectHid);
  const messengerOn = useMessengerEnabled();
  // one small request per property; "Shop sales" stays hidden until it says a shop is connected
  const shop = useGetShopConnectionQuery(hid, { skip: !hid }).currentData?.shop;
  const hasShop = Boolean(shop);

  return useMemo(() => {
    const isAdmin = Boolean(authUser?.isAdmin);
    const isOwner = authUser?.role === "owner";
    const locationScope = authUser?.assigned_location?.find(
      (location) => String(location?.hid) === String(hid),
    )?.accessScope;

    const canSeeItem = (item) => {
      if (item.ownerOnly) return isOwner;
      if (isAdmin || !item.key || !locationScope) return true;
      return canUse(locationScope, item.key);
    };

    const canSeeSubLink = (subLink) => {
      // the Messenger inbox is switched on per hotel (gian)
      if (subLink.needsMessenger && !messengerOn) return false;
      if (subLink.connected === "woocommerce" && !hasShop) return false;
      // pages grouped from the top level keep their top-level check
      if (subLink.access && !canSeeItem({ key: subLink.access })) return false;
      if (!subLink.key) return true;
      if (isAdmin) {
        const appAccess = subscription?.appAccess;
        return !appAccess || Boolean(appAccess[accessScopeMap[subLink.key]]);
      }
      return canUse(locationScope, subLink.key);
    };

    // a view-only login: no account-management pages (components/ViewOnly/viewOnlyPages.js)
    const viewOnly = isViewerSession();
    const paidFor = (link) => hasApp(subscription, appForPath(link)) && !(viewOnly && isHiddenForViewer(link));

    return SidebarData.filter(canSeeItem)
      // a group is judged by its sub-links (Leads may keep "Meta" without Lead Management)
      .filter((item) => item.subLinks || paidFor(item.link))
      .map((item) =>
        item.subLinks
          ? { ...item, subLinks: item.subLinks.filter((s) => canSeeSubLink(s) && paidFor(s.link)) }
          : item,
      )
      .filter((item) => !item.subLinks || item.subLinks.length > 0);
  }, [authUser, subscription, hid, messengerOn, hasShop]);
};
