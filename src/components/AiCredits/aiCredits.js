import { currency as converter, formatMoney as convertedMoney } from "../../utils/currency/CurrencyConverter.js";
// Shared by AI Wallet and AI Credit Management.

// The AI wallet is in rupees: 1 credit = ₹1 (to the paisa). Always ₹, never converted:
// it is what the hotel paid and what each AI use costs (₹0.50 per WhatsApp reply).
export const formatCredits = (value) => {
  const n = Math.round((Number(value) || 0) * 100) / 100;
  // rupees as today (whole stays whole, paise shown when there are any); any other
  // currency picked under "Show prices in" is converted like every other price
  const paise = Number.isInteger(n) ? 0 : 2;
  return convertedMoney(n, { from: "INR", ...(converter.code === "INR" ? { digits: paise, minDigits: paise } : {}) });
};

// in the currency picked in the top bar (utils/currency)
export const formatMoney = (amount, currency = "INR") =>
  convertedMoney(Number(amount) || 0, { from: currency, digits: currency === "INR" && converter.code === "INR" ? 0 : undefined });

// to the paisa (GST lines, totals Razorpay charges)
export const formatMoneyExact = (amount, currency = "INR") =>
  convertedMoney(Number(amount) || 0, { from: currency, digits: currency === "INR" && converter.code === "INR" ? 2 : undefined });

// plain counts (requests, calls, wallets): never ₹
export const formatCount = (value) => (Number(value) || 0).toLocaleString("en-IN");

// provider prices are tiny (per 1M tokens) and in any currency
export const formatPrice = (amount, currency = "USD") =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency,
    maximumFractionDigits: 6,
  }).format(Number(amount) || 0);

// cost per currency: { USD: 0.12, INR: 4.5 } -> "$0.12 · ₹4.50"
// (AI providers bill in different currencies, so costs are never summed across them)
export const costText = (cost = {}) => {
  const entries = Object.entries(cost).filter(([, v]) => v > 0);
  return entries.length ? entries.map(([currency, v]) => formatPrice(v, currency)).join(" · ") : "—";
};

export const formatTokens = (value) => {
  const n = Number(value) || 0;
  if (n >= 1_000_000_000) return `${(n / 1_000_000_000).toFixed(n >= 10_000_000_000 ? 0 : 1)}B`;
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(n >= 10_000_000 ? 0 : 1)}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(n >= 10_000 ? 0 : 1)}K`;
  return String(n);
};

export const formatDate = (value) =>
  value
    ? new Date(value).toLocaleDateString("en-IN", {
        day: "numeric",
        month: "short",
        year: "numeric",
      })
    : "—";

export const formatDateTime = (value) =>
  value
    ? new Date(value).toLocaleString("en-IN", {
        day: "numeric",
        month: "short",
        hour: "numeric",
        minute: "2-digit",
      })
    : "—";

// what each billed AI operation is called (AiUsageLog.service)
export const SERVICE_LABELS = {
  chatbot: "AI Chatbot",
  knowledge_base: "Knowledge base (embeddings)",
  knowledge_base_extraction: "Knowledge base generation",
  knowledge_base_media: "Knowledge base media (image analysis)",
  voice_input: "Voice input",
  whatsapp_ai: "WhatsApp AI replies",
  whatsapp_ai_agent: "WhatsApp AI agent",
  whatsapp_voice: "WhatsApp voice notes",
  whatsapp_template_ai: "WhatsApp AI templates",
  whatsapp_ai_test: "WhatsApp AI agent (test chats)",
  instagram_ai: "Instagram AI agent",
  instagram_ai_test: "Instagram AI agent (test chats)",
  messenger_ai: "Messenger AI agent",
  messenger_ai_test: "Messenger AI agent (test chats)",
  ai_agent_action_generate: "AI agent: create action",
  ai_agent_skill_generate: "AI agent: create skill",
  ai_agent_website_setup: "AI agent: website training",
  website_chatbot: "Website chatbot (Eazbot)",
  email_template_ai: "AI email templates",
  email_write_ai: "AI email writing",
  email_mobile_ai: "AI email mobile layout",
  review_reply: "AI review replies",
  report_ai: "Report AI summaries",
  report_translate: "Report translations",
  unattributed: "Not linked to a client",
};
export const serviceLabel = (id) => SERVICE_LABELS[id] ?? id ?? "—";

// The apps the wallet page charts, each with its own fixed colour (chartTheme slots, checked
// with the dataviz validator: slots 1-3 pass in light and dark; Messenger takes slot 4, the next
// one in the fixed order of index.css). Every other AI feature is folded into "other". A colour
// follows the app, never its rank.
export const USAGE_APPS = [
  { id: "whatsapp", label: "WhatsApp", color: "var(--chart-1)" },
  { id: "instagram", label: "Instagram", color: "var(--chart-2)" },
  { id: "website_chatbot", label: "Website chatbot", color: "var(--chart-3)" },
  { id: "messenger", label: "Messenger", color: "var(--chart-4)" },
  { id: "other", label: "Other AI tools", color: "var(--chart-other)" },
];
// the apps whose usage is per guest chat (gian CHAT_GROUPS)
export const CHAT_APPS = USAGE_APPS.filter((app) => app.id !== "other");
export const usageAppOf = (id) => (CHAT_APPS.some((app) => app.id === id) ? id : "other");

// ₹0.5 -> "₹0.50" (a price per use always shows paise), or the picked currency
export const formatPerUse = (value) =>
  convertedMoney(Math.round((Number(value) || 0) * 100) / 100, { from: "INR", digits: 2, minDigits: 2 });

// why a use failed, in words (provider error codes from gian's usage log)
const FAILURES = {
  insufficient_quota: "AI provider out of credit",
  credit_balance_exhausted: "AI provider out of credit",
  rate_limit_exceeded: "AI provider busy",
  http_429: "AI provider busy",
  http_500: "AI provider error",
  http_502: "AI provider error",
  http_503: "AI provider unavailable",
  AI_CREDITS_EXHAUSTED: "Wallet empty",
};
export const failureText = (error) => (error ? FAILURES[error] ?? "Failed" : "Failed");

// the usage breakdown's rows: an app that combines several services (gian:
// services/aiCredits/usageBreakdown.service.ts), otherwise one service
const USAGE_GROUP_LABELS = { whatsapp: "WhatsApp", instagram: "Instagram", messenger: "Messenger", website_chatbot: "Website chatbot" };
export const usageGroupLabel = (id) => USAGE_GROUP_LABELS[id] ?? serviceLabel(id);

export const PROVIDER_LABELS = {
  sarvam: "Sarvam",
  openai: "OpenAI",
  anthropic: "Anthropic Claude",
  groq: "Groq",
  gemini: "Google Gemini",
};

export const KIND_LABELS = { chat: "Chat", embedding: "Embeddings", stt: "Speech-to-text" };
export const providerLabel = (id) => PROVIDER_LABELS[id] ?? id ?? "—";

export const TRANSACTION_TYPES = {
  purchase: { label: "Purchase", tone: "blue" },
  usage: { label: "Usage", tone: "gray" },
  adjustment: { label: "Adjustment", tone: "sky" },
};

// badge tone for every status the two pages show
export const STATUS_TONES = {
  active: "green",
  completed: "green",
  inactive: "gray",
  pending: "amber",
  failed: "red",
  suspended: "red",
};

export const capitalize = (text = "") => text.charAt(0).toUpperCase() + text.slice(1);

// "healthy" | "low" | "critical" | "empty", from the balance and the
// thresholds set in AI Credit Management > Credit settings
export const creditState = (balance, { low = 1000, critical = 250 } = {}) => {
  if (balance <= 0) return "empty";
  if (balance < critical) return "critical";
  if (balance < low) return "low";
  return "healthy";
};

// "YYYY-MM-DD" (local) -> the instant the day starts / ends, for the usage API
export const dayStartISO = (date) => (date ? new Date(`${date}T00:00:00`).toISOString() : undefined);
export const dayEndISO = (date) => (date ? new Date(`${date}T23:59:59.999`).toISOString() : undefined);

// a fresh key per admin action, so a double-click or retry applies once
export const newIdempotencyKey = () =>
  globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2, 12)}`;
