import { isViewerSession } from "../../utils/session";
import {
  CreditCard,
  LogOut,
  Moon,
  QrCode,
  Settings,
  Store,
  Sun,
} from "lucide-react";
import { openEazStore } from "../Popup/eazStore";
import { useColorMode } from "../../hooks/useColorMode";
import { useEffect, useRef, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { Link, useNavigate } from "react-router-dom";
import { selectCurrentLocation, setHid } from "../../redux/slice/UserSlice";
import HotelAvatar from "../ui/HotelAvatar";
import { PAGES, ROUTES, dashboardPath } from "../../routes/paths";
import { clearSession } from "../../utils/session";
import { endAppSession } from "../../utils/appAuth";
import { baseApi } from "../../redux/api/baseApi";
import Icon from "../ui/Icon";
import { BILLING_PORTAL_URL } from "../../config/env";
import { PLAY_STORE_URL } from "../../config/assets";
import { FaGooglePlay } from "react-icons/fa6";

const itemClassName =
  "flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left text-sm font-medium text-app-text transition-colors hover:bg-app-surface-secondary";

// The avatar in the navbar and the account menu it opens.
// On phones the navbar hides its theme and EazStore buttons, so the menu lists them instead.
const UserMenu = () => {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const menuRef = useRef(null);
  const [isOpen, setIsOpen] = useState(false);
  const { user: hotel, authUser } = useSelector((state) => state.userProfile);
  const { isDarkMode, toggleColorMode } = useColorMode();

  const name = authUser?.userName || hotel?.Profile?.hotelName || "";
  // the hotel's logo (selected property's website logo), else the first letter
  const logoUrl = useSelector(selectCurrentLocation)?.logoUrl || null;
  const viewOnly = isViewerSession();
  const role = viewOnly
    ? "View only"
    : authUser?.role === "owner"
      ? "Owner"
      : authUser?.isAdmin
        ? "Admin"
        : "Team member";

  useEffect(() => {
    if (!isOpen) return;

    const onPointerDown = (e) => {
      if (!menuRef.current?.contains(e.target)) setIsOpen(false);
    };
    const onKeyDown = (e) => {
      if (e.key === "Escape") setIsOpen(false);
    };

    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [isOpen]);

  const handleLogout = async () => {
    setIsOpen(false);
    // a gian-new sign-in: end it there too, so its refresh cookie stops working
    if (!isViewerSession()) await endAppSession();
    clearSession();
    dispatch(baseApi.util.resetApiState());
    dispatch(setHid(null));
    navigate(ROUTES.LOGIN);
  };

  return (
    <div ref={menuRef}>
      <button
        type="button"
        aria-label="Account menu"
        aria-haspopup="menu"
        aria-expanded={isOpen}
        onClick={() => setIsOpen((prev) => !prev)}
        title="Account"
        className={`flex size-9 items-center justify-center rounded-full ring-2 transition hover:brightness-110 ${isOpen ? "ring-ternary/60" : "ring-transparent"}`}
      >
        <HotelAvatar name={name} logoUrl={logoUrl} className="size-9 rounded-full text-sm" letterClassName="bg-primary text-white dark:bg-white/10" alt="" />
      </button>

      {isOpen && (
        <div
          role="menu"
          className="anim-menu fixed right-3 top-17 z-[9970] w-64 max-w-[calc(100vw-1.5rem)] rounded-xl border border-app-border! bg-app-surface p-1.5 text-app-text shadow-xl sm:right-5"
        >
          <div className="flex items-center gap-3 px-3 py-2.5">
            <HotelAvatar name={name} logoUrl={logoUrl} className="size-10 rounded-full text-sm" letterClassName="bg-primary text-white" alt="" />
            <span className="min-w-0">
              <span className="block truncate text-sm font-semibold capitalize">
                {name}
              </span>
              {authUser?.emailId && (
                <span className="block truncate text-xs text-app-text-muted">
                  {authUser.emailId}
                </span>
              )}
              <span className="mt-1 inline-block rounded-full bg-app-surface-secondary px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-app-text-muted">
                {role}
              </span>
            </span>
          </div>

          <div className="my-1 h-px bg-app-border" />

          {/* the navbar has no room for EazStore on phones */}
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              setIsOpen(false);
              openEazStore();
            }}
            className={`${itemClassName} mb-1 bg-ternary/10 text-ternary! hover:bg-ternary/15! sm:hidden`}
          >
            <Icon icon={Store} />
            EazStore
            <span className="ml-auto text-[11px] font-normal text-app-text-muted">Apps &amp; services</span>
          </button>

          {!viewOnly && (
            <Link
              role="menuitem"
              to={dashboardPath(PAGES.SETTINGS)}
              onClick={() => setIsOpen(false)}
              className={itemClassName}
            >
              <Icon icon={Settings} className="text-app-text-muted" />
              Settings
            </Link>
          )}
          <button
            type="button"
            role="menuitem"
            onClick={toggleColorMode}
            className={`${itemClassName} sm:hidden`}
          >
            <Icon icon={isDarkMode ? Sun : Moon} className="text-app-text-muted" />
            {isDarkMode ? "Light mode" : "Dark mode"}
          </button>
          <a
            role="menuitem"
            href={BILLING_PORTAL_URL}
            target="_blank"
            rel="noreferrer"
            onClick={() => setIsOpen(false)}
            className={itemClassName}
          >
            <Icon icon={CreditCard} className="text-app-text-muted" />
            Account &amp; Billing
          </a>
          <Link
            role="menuitem"
            to={dashboardPath(PAGES.QR_CODE)}
            onClick={() => setIsOpen(false)}
            className={itemClassName}
          >
            <Icon icon={QrCode} className="text-app-text-muted" />
            QR Code
          </Link>
          <a
            role="menuitem"
            href={PLAY_STORE_URL}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => setIsOpen(false)}
            className={itemClassName}
          >
            <FaGooglePlay className="size-4 text-emerald-500" />
            Get the Android app
          </a>

          <div className="my-1 h-px bg-app-border" />

          <button
            type="button"
            role="menuitem"
            onClick={handleLogout}
            className={`${itemClassName} text-red-500`}
          >
            <Icon icon={LogOut} />
            Sign Out
          </button>
        </div>
      )}
    </div>
  );
};

export default UserMenu;
