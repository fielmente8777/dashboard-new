// What a team member may open in the menu, per location.
//
// Access is given in gian-new's areas (GET /api/v1/team/members/options: the Add user form, "Add
// several" and the admin console all use that one list). Each area saves one or more flags in the
// member's assigned_location[].accessScope. The menu names below map to the same flags, so what a
// form gives is exactly what the menu shows. Any one flag is enough: members saved by older forms
// may have only one of an area's flags (e.g. whatsappmarketing without whatsapp).

// menu access name -> the flags that open it (gian-new's TEAM_ACCESS_AREAS keys)
export const MENU_ACCESS = {
  WhatsApp: ["whatsapp", "whatsappmarketing"],
  "Email Marketing": ["emailmarketing"],
  "Leads Management": ["enquiriesManagement", "leadgenform"],
  Exotel: ["humanResourceManagement"],
  "Google Analytics": ["analyticsandreporting"],
  "Meta Insights": ["analyticsandreporting"],
  Reports: ["analyticsandreporting"],
  "Shop Sales": ["analyticsandreporting"],
  "Google Ads Insights": ["googleadsinsights"],
  SEO: ["seoManager"],
  "Booking Engine": ["bookingEngine"],
  "Reservation Desk": ["reservationDesk", "booking_engine"],
  "Front Desk": ["frontDesk"],
  GRM: ["guestRequestManagement", "grm"],
  CMS: ["cms", "themes"],
  Eazbot: ["eazbot", "conversationaltool"],
  "Payment Gateway": ["gatewayManager"],
};

// the subscription's appAccess key for a menu entry that a paid app shows (admins)
export const accessScopeMap = {
  "Leads Management": "enquiriesManagement",
  WhatsApp: "whatsapp",
  "Google Ads Insights": "googleadsinsights",
};

// the API stores "on" as the string "true" or as a boolean
export const isGranted = (value) => value === true || value === "true";

// whether a location's flags open this menu entry
export const canUse = (scope, name) => (MENU_ACCESS[name] ?? []).some((flag) => isGranted(scope?.[flag]));
