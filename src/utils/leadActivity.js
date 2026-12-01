// Lead, chat and booking activity as sentences for the team activity log (activityReporter).
// Plain functions, no Vite settings, so `node --test` can run them.

export const short = (value, max = 60) => {
  const text = String(value ?? "").trim();
  return text.length > max ? `${text.slice(0, max - 1)}…` : text;
};
export const OPEN_AGAIN_AFTER_MS = 10 * 60 * 1000;

// Lead and booking changes as sentences, naming the lead ("Changed Attempted by on lead
// Priya Sharma from Riya to Aman"). `known` is what the dashboard last showed for that lead
// or chat (see ActivityReporter.opened), so the old value can be named.
export const LEAD_ACTIONS = {
  updateLead: (arg, known) => {
    if (!arg || typeof arg !== "object") return null;
    const id = String(arg.leadId || arg.conversationId || "");
    const before = known(arg.leadId) || known(arg.conversationId) || {};
    const parts = [];
    if (arg.status) parts.push(`moved it to ${arg.status}${arg.turnAwayCode ? ` (${arg.turnAwayCode})` : ""}`);
    if ("assignee" in arg) {
      const to = short(arg.assignee) || "nobody";
      parts.push(
        before.assignee && short(before.assignee) !== to
          ? `changed Attempted by from ${short(before.assignee)} to ${to}`
          : `set Attempted by to ${to}`,
      );
    }
    if (Array.isArray(arg.notes)) parts.push("updated its notes");
    if ("followUpDate" in arg && !arg.status) parts.push(arg.followUpDate ? "set a follow-up" : "removed the follow-up");
    if (!parts.length) return null;
    const sentence = parts.join(", ");
    return {
      action: "dashboard.action",
      summary: `${sentence.charAt(0).toUpperCase()}${sentence.slice(1)} on ${before.name ? `lead ${short(before.name)}` : "a lead"}`,
      details: {
        endpoint: "updateLead",
        label: "Lead",
        leadId: id,
        ...(arg.status && { status: String(arg.status) }),
        ...("assignee" in arg && { assignee: short(arg.assignee) || null, previousAssignee: short(before.assignee) || null }),
      },
      after: { ...(arg.status && { status: arg.status }), ...("assignee" in arg && { assignee: arg.assignee }) },
      ids: [arg.leadId, arg.conversationId],
    };
  },
  createReservation: (arg) => ({
    action: "dashboard.action",
    summary:
      arg?.createdVia === "lead"
        ? `Converted lead ${short(arg?.guestName) || ""} to a booking`.replace("  ", " ")
        : `Made a new booking for ${short(arg?.guestName) || "a guest"}`,
    details: {
      endpoint: "createReservation",
      label: "Booking",
      createdVia: arg?.createdVia || null,
      leadId: arg?.leadId ? String(arg.leadId) : null,
      checkIn: arg?.checkIn || null,
      total: typeof arg?.total === "number" ? arg.total : null,
    },
  }),
  createLead: (arg) => ({
    action: "dashboard.action",
    summary: `Added lead ${short(arg?.Name) || ""}${arg?.created_from ? ` (source: ${arg.created_from})` : ""}`.replace("  ", " "),
    details: { endpoint: "createLead", label: "New lead", source: arg?.created_from || null, status: arg?.status || null },
  }),
  makeCall: (arg) => ({
    action: "dashboard.action",
    summary: `Called ${short(arg?.guestName) || "a guest"} through Exotel`,
    details: { endpoint: "makeCall", label: "Call", leadId: arg?.leadId ? String(arg.leadId) : null, source: arg?.guestSource || null },
  }),
};

