import {
  Bot,
  CalendarCheck,
  ChartLine,
  Contact,
  Hotel,
  Megaphone,
  MessageCircle,
  PhoneCall,
  Plug,
  Puzzle,
  Share2,
  Target,
  Webhook,
} from "lucide-react";

export const APP_ICONS = {
  whatsapp: MessageCircle,
  lead_management: Target,
  exotel: PhoneCall,
  crm: Contact,
  booking_engine: Hotel,
  eazbot: Bot,
  webhook: Webhook,
  wordpress_webhook: Puzzle,
  grm: CalendarCheck,
  meta: ChartLine,
  googleadsinsights: Megaphone,
  social_media: Share2,
};
export const appIcon = (code) => APP_ICONS[code] || Plug;

export const SUPPORT_LABELS = {
  none: "Community help",
  standard: "Email support",
  premium: "Priority support",
  enterprise: "Dedicated account manager",
};

// the support column of "Compare plans"
export const SUPPORT_SHORT = {
  none: "Community",
  standard: "Email",
  premium: "Priority",
  enterprise: "Dedicated account manager",
};

export const PHASE_LABELS = {
  none: "No plan yet",
  trial: "Free trial",
  active: "Active",
  ending: "Ending soon",
  ended: "Ended",
  stopped: "Paused",
};

export const PHASE_TONES = { none: "gray", trial: "blue", active: "green", ending: "amber", ended: "red", stopped: "red" };

export const day = (value) =>
  value ? new Date(value).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" }) : "—";

export const cycleWords = (months) => (months === 1 ? "month" : months === 12 ? "year" : `${months} months`);

export const limitText = (value, unit) => (value < 0 ? `Unlimited ${unit}` : `${Number(value).toLocaleString("en-IN")} ${unit}`);

// A plan's monthly price after the cycle's discount, rupees.
export const effectiveMonthly = (price, cycle) => Math.round(price * (1 - (cycle?.discountPercent || 0) / 100));

// Whether this hotel can pay for the plan online (mirrors the server's rule).
export const purchasable = (plan) => plan.price > 0 && plan.code !== "TRIAL";

// What one more full user and one front-desk user cost on this plan, rupees per month
// (a plan may set its own; null = the catalogue's price, 0 = included).
export const userPrices = (plan, settings) => ({
  extraUser: plan?.extraUserPrice ?? settings?.seatPrice ?? 0,
  frontDesk: plan?.frontDeskUserPrice ?? settings?.frontDeskSeatPrice ?? 0,
});

// "1 full user included", "3 full users included", "Unlimited users"
export const includedUsersText = (plan) => {
  const n = plan?.limits?.teamMembers ?? 1;
  if (n < 0) return "Unlimited users";
  return `${n} full ${n === 1 ? "user" : "users"} included`;
};

export const usersWord = (n) => (n === 1 ? "user" : "users");
