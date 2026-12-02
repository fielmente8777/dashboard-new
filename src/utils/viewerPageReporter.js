import { API_URLS } from "../config/env";
import { SidebarData } from "../data/SideBarData";
import { getToken, isViewerSession } from "./session";

// For view-only logins: the pages they open, sent to gian-new (/api/v1/viewer/activity), so
// the owner and Eazotel see them in Activity. The server drops repeats within 5 minutes; the
// meaningful reads (exports, a lead opened, a recording played) are logged by the gateway
// itself. Nothing is sent for anyone else, and a failure never affects the page.

// every menu entry with its words: [{ link, label }], longest link first
const MENU = SidebarData.flatMap((item) => [
  ...(item.link ? [{ link: item.link, label: item.name }] : []),
  ...(item.subLinks || []).map((sub) => ({ link: sub.link, label: `${item.name} › ${sub.name}` })),
]).sort((a, b) => b.link.length - a.link.length);

const humanize = (page) =>
  page
    .split("/")[0]
    .replace(/[-_]+/g, " ")
    .replace(/^\w/, (c) => c.toUpperCase()) || "Home";

// "leads-management/all-leads" -> "Leads › All leads"
export const pageLabel = (page) => {
  const clean = page.replace(/^\/+|\/+$/g, "");
  const match = MENU.find((m) => clean === m.link || clean.startsWith(`${m.link}/`));
  return match?.label || humanize(clean);
};

let queue = [];
let timer = null;

const flush = () => {
  timer = null;
  const token = getToken();
  if (!queue.length || !token || !isViewerSession()) {
    queue = [];
    return;
  }
  const events = queue.splice(0, 20);
  fetch(`${API_URLS.app}/api/v1/viewer/activity`, {
    method: "POST",
    headers: { "content-type": "application/json", authorization: `Bearer ${token}` },
    body: JSON.stringify({ events }),
    keepalive: true,
  }).catch(() => {
    // offline: these few lines are lost, the page is not affected
  });
};

// Call on every page change while signed in as a viewer. `page` is relative to /dashboard/client/:hid.
export const reportViewerPage = (page, hid) => {
  if (!isViewerSession() || !page) return;
  queue.push({ page: page.slice(0, 200), label: pageLabel(page).slice(0, 120), hid: hid ? String(hid) : null });
  clearTimeout(timer);
  timer = setTimeout(flush, 1500);
};
