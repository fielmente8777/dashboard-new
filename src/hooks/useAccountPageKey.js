import { useEffect, useState } from "react";
import { useToast } from "../context/ToastContext";
import { nextPageView, openedElsewhere } from "../utils/accountFollow";
import { useTenant } from "./useTenant";

const NOTICE_KEY = "eazotel_followed_client";

// The `key` for the open page, see utils/accountFollow.js. When another tab opens a different client,
// this tab loads again at once: until then its requests would already go out as the new client.
// `leaving` takes the page off the screen first. That also removes its "unsaved changes" question,
// so nobody can stay on the old client's form.
export const useAccountPageKey = () => {
  const tenant = useTenant();
  const { showToast } = useToast();
  const [view, setView] = useState({ account: null, key: 0 });
  const [leaving, setLeaving] = useState(false);
  const next = nextPageView(view, tenant);
  if (next !== view) setView(next);

  useEffect(() => {
    const follow = (event) => {
      if (openedElsewhere(event, tenant.ndid)) setLeaving(true);
    };
    window.addEventListener("storage", follow);
    return () => window.removeEventListener("storage", follow);
  }, [tenant.ndid]);

  useEffect(() => {
    if (!leaving) return;
    sessionStorage.setItem(NOTICE_KEY, "1");
    window.location.reload();
  }, [leaving]);

  useEffect(() => {
    if (leaving || !sessionStorage.getItem(NOTICE_KEY)) return;
    sessionStorage.removeItem(NOTICE_KEY);
    showToast({ message: "You opened another client in a different tab, so this tab shows that client too." });
  }, [leaving, showToast]);

  return { accountKey: next.key, leaving };
};
