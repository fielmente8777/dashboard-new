import { API_URLS } from "../config/env";
import { isSwitchedAccount, isViewerSession } from "./session";
import { getToken } from "./session";
import { pageLabel } from "./viewerPageReporter";
import { LEAD_ACTIONS, OPEN_AGAIN_AFTER_MS, short } from "./leadActivity.js";

// Mutations that are not "a change someone made": reads, previews, AI drafts, chat messages
// (far too many to log one by one), sign-in secrets, and notification housekeeping.
const NOT_LOGGED = new Set([
  "login",
  "googleLogin",
  "forgotPassword",
  "resetPassword",
  "markAllNotificationsRead",
  "markConversationRead",
  "markInstagramConversationRead",
  "markMessengerConversationRead",
  "markNotificationUnread",
  "markNotificationsRead",
  "archiveNotifications",
  "previewAudience",
  "previewLeadsImport",
  "previewOutreach",
  "previewTradeAudience",
  "estimateMediaImport",
  "quotePlan",
  "renderEmail",
  "getAnalyticsStatus",
  "startAnalyticsConnect",
  "suggestKeywords",
  "fetchSheetLink",
  "browseMediaLink",
  "scanImport",
  "checkEmails",
  "checkNewsletterGroups",
  "aiWriteEmail",
  "aiMobileEmail",
  "generateEmailTemplate",
  "generateWhatsAppTemplate",
  "generateGbpReply",
  "generateAiAgentAction",
  "testAiAgent",
  "testAiAgentAction",
  "sendMessage",
  "sendInstagramMessage",
  "sendMessengerMessage",
  "reactInstagramMessage",
  "updateFlowSession",
  "subscribePush",
  "unsubscribePush",
  "sendTestPush",
  "requestTeamWelcomeEmail",
  // gian-new logs every person added itself
  "addTeamMembers",
]);

// Team changes get their own action and a sentence naming the person.
const TEAM_ACTIONS = {
  createUser: (arg) => ({
    action: "team.member_added",
    summary: `Added ${arg?.displayName || arg?.emailId} (${arg?.emailId}) to the team`,
    details: { email: arg?.emailId ?? null },
  }),
  updateUser: (arg) => ({
    action: "team.member_updated",
    summary: `Changed ${arg?.displayName || arg?.emailId} (${arg?.emailId})`,
    details: { email: arg?.emailId ?? null },
  }),
  deleteUser: (arg) => ({
    action: "team.member_removed",
    summary: `Removed ${arg} from the team`,
    details: { email: typeof arg === "string" ? arg : null },
  }),
  changePassword: () => ({ action: "dashboard.action", summary: "Changed their password", details: { endpoint: "changePassword" } }),
};

// "updateLeadForm" -> "Update lead form"
const humanize = (name) => {
  const words = name.replace(/([a-z0-9])([A-Z])/g, "$1 $2").toLowerCase();
  return words.charAt(0).toUpperCase() + words.slice(1);
};

// Only ids, never what was typed: an argument that is a plain id, or the id-like keys of an object.
const ID_KEYS = ["id", "_id", "hid", "leadId", "campaignId", "templateId", "formId", "ruleId", "status"];
const safeDetails = (endpoint, arg) => {
  const details = { endpoint, label: humanize(endpoint) };
  if (typeof arg === "string" || typeof arg === "number") {
    if (String(arg).length <= 64) details.id = String(arg);
  } else if (arg && typeof arg === "object" && !(arg instanceof FormData)) {
    for (const key of ID_KEYS) {
      const value = arg[key];
      if ((typeof value === "string" || typeof value === "number") && String(value).length <= 64) details[key] = String(value);
    }
  }
  return details;
};

/**
 * Tells gian-new what the signed-in user did, for the activity log Eazotel staff read in the
 * admin console. Fire and forget: batched (every 5 s or 10 events), never blocks or breaks a
 * page, gives up quietly when gian-new can't be reached, and stops for the session if the
 * token is refused. Uses fetch, not RTK, so it never triggers the dashboard's own logout.
 */
class ActivityReporter {
  constructor() {
    this.queue = [];
    this.timer = null;
    this.disabled = false;
    // lead / chat id -> { name, assignee, status, openedAt } as last shown (at most 300)
    this.known = new Map();
    if (typeof window !== "undefined") {
      // a closing tab still sends what is waiting
      window.addEventListener("pagehide", () => this.flush(true));
    }
  }

  record(event) {
    if (this.disabled || !getToken()) return;
    this.queue.push({ ...event, at: new Date().toISOString() });
    if (this.queue.length > 50) this.queue.splice(0, this.queue.length - 50);
    if (this.queue.length >= 10) this.flush();
    else if (!this.timer) this.timer = setTimeout(() => this.flush(), 5000);
  }

  remember(id, info) {
    if (!id) return;
    const key = String(id);
    const merged = { ...this.known.get(key), ...info };
    this.known.delete(key);
    this.known.set(key, merged);
    if (this.known.size > 300) this.known.delete(this.known.keys().next().value);
  }

  /**
   * Someone opened a lead ("lead") or a WhatsApp chat ("chat"): logged once per record
   * every 10 minutes, with who is set as Attempted by at that moment.
   */
  opened(kind, id, { name, assignee, status } = {}, hid = null) {
    if (!id) return;
    const before = this.known.get(String(id));
    this.remember(id, { name, assignee, status });
    if (before?.openedAt && Date.now() - before.openedAt < OPEN_AGAIN_AFTER_MS) return;
    this.remember(id, { openedAt: Date.now() });
    const chat = kind === "chat";
    this.record({
      action: "dashboard.action",
      hid: hid ? String(hid) : null,
      summary: `Opened ${chat ? "the WhatsApp chat with" : "lead"} ${short(name) || (chat ? "a guest" : "")}`.trim(),
      details: {
        endpoint: chat ? "openChat" : "openLead",
        label: chat ? "Opened a chat" : "Opened a lead",
        [chat ? "conversationId" : "leadId"]: String(id),
        attemptedBy: short(assignee) || null,
        status: status ? String(status) : null,
      },
    });
  }

  /**
   * An Eazotel staff member inside a client's dashboard (after "Open dashboard") opened a page:
   * logged once per page every 10 minutes, so the console's Activity shows where they went.
   * Nothing is sent for the hotel's own users (their page views aren't logged).
   */
  pageOpened(page, hid = null) {
    if (!page || !isSwitchedAccount()) return;
    const key = `page:${page}`;
    const before = this.known.get(key);
    if (before?.openedAt && Date.now() - before.openedAt < OPEN_AGAIN_AFTER_MS) return;
    this.remember(key, { openedAt: Date.now() });
    const label = pageLabel(page).slice(0, 120);
    this.record({
      action: "dashboard.action",
      hid: hid ? String(hid) : null,
      summary: `Opened ${label}`,
      details: { endpoint: "openPage", label: "Opened a page", page: page.slice(0, 200) },
    });
  }

  /** From the RTK middleware: one fulfilled mutation. */
  mutationDone(endpoint, arg, hid) {
    if (NOT_LOGGED.has(endpoint)) return;
    const known = (id) => (id ? this.known.get(String(id)) : undefined);
    const lead = LEAD_ACTIONS[endpoint]?.(arg, known);
    if (lead?.after) for (const id of lead.ids || []) if (id) this.remember(id, lead.after);
    const special = lead ? { action: lead.action, summary: lead.summary, details: lead.details } : TEAM_ACTIONS[endpoint]?.(arg);
    this.record({
      action: special?.action ?? "dashboard.action",
      hid: hid ? String(hid) : null,
      summary: special?.summary?.slice(0, 200) ?? null,
      details: special?.details ?? safeDetails(endpoint, arg),
    });
  }

  flush(closing = false) {
    clearTimeout(this.timer);
    this.timer = null;
    const token = getToken();
    // a view-only login changes nothing, so there is nothing to report
    if (this.disabled || !token || isViewerSession() || this.queue.length === 0) return;
    const events = this.queue.splice(0, 20);
    fetch(`${API_URLS.app}/api/v1/team/activity`, {
      method: "POST",
      headers: { "content-type": "application/json", authorization: `Bearer ${token}` },
      body: JSON.stringify({ events }),
      keepalive: closing,
    })
      .then((res) => {
        if (res.status === 401 || res.status === 403) this.disabled = true;
      })
      .catch(() => {
        // offline or gian-new asleep: these few lines are lost, the dashboard is not affected
      });
    if (this.queue.length) this.timer = setTimeout(() => this.flush(), 1000);
  }
}

export const activityReporter = new ActivityReporter();

// RTK middleware: every mutation that worked is reported (see NOT_LOGGED for the exceptions).
export const activityMiddleware = (store) => (next) => (action) => {
  const result = next(action);
  try {
    if (action?.meta?.arg?.type === "mutation" && action.meta.requestStatus === "fulfilled") {
      const { endpointName, originalArgs } = action.meta.arg;
      if (endpointName === "login" || endpointName === "googleLogin") {
        // reported a moment later, once the new token is stored
        setTimeout(() => activityReporter.record({ action: "member.signed_in", hid: null, summary: null, details: null }), 1500);
      } else {
        activityReporter.mutationDone(endpointName, originalArgs, store.getState()?.userProfile?.hid);
      }
    }
  } catch {
    // the log must never break the dashboard
  }
  return result;
};
