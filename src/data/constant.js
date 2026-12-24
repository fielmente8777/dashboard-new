import { API_URLS, WS_URL } from "../config/env";

export { BASE_PATH } from "../routes/paths";
// Backend URLs live in src/config/env.js - change them there (or in .env).
export const BASE_URL = API_URLS.core;
export const NEW_BASE_URL = API_URLS.node;
export const SALES_AGEENT_BASE_URL = API_URLS.salesAgent;
export const WS_BASE_URL = WS_URL;
export const NODE_BASE_URL = `${API_URLS.node}/api/v1`;

export const room_type_name = {
  1: "DELUXE",
  2: "SUPER DELUXE",
  3: "SUITE",
  4: "PREMIUM",
  5: "Premiere Retreat",
  6: "Elite Suite",
  7: "Grand Deluxe",
  8: "Imperial Suite",
  9: "Supreme Retreat",
  10: "Royal Deluxe",
  11: "Prestige Suite",
  12: "Exclusive Retreat",
};

export const MarketPlaceService = [
  "OTA Listing",
  "OTA Optimization",
  "OTA Management",
  "Accounting",
  "GST Filing",
  "Performance Marketing",
  "Public Relations (PR)",
  "Linktree Setup",
  "Google Listing",
  "Google Map Iterations",
  "Influencer Marketing",
  "Social Media",
  "Email Marketing",
  "WhatsApp Marketing",
  "Conversational Tool",
  "Custom Website",
  "SEO",
  "Channel Manager",
  "Leads Management",
  "PMS Software",
  "SMS Marketing",
];

export const WEBSOCKET_EVENTS = {
  WHATSAPP_NEW_MESSAGE: "WHATSAPP_NEW_MESSAGE",
  WHATSAPP_AUTO_NEW_MESSAGE: "WHATSAPP_AUTO_NEW_MESSAGE",

  WHATSAPP_NEW_CONVERSATION: "WHATSAPP_NEW_CONVERSATION",
  WHATSAPP_MESSAGE_STATUS: "WHATSAPP_MESSAGE_STATUS",

  META_NEW_LEAD: "META_NEW_LEAD",
  INSTAGRAM_NEW_LEAD: "INSTAGRAM_NEW_LEAD",
  EXOTEL_CALL: "NEW_EXOTEL_CALL",
  EXOTEL_CALL_ANSWERED: "CALL_ANSWERED",
  EXOTEL_CALL_MISSED: "MISSED_CALL",
  // a caller became a lead (gian exotelLeads): { ndid, hId, leadId }
  EXOTEL_NEW_LEAD: "EXOTEL_NEW_LEAD",
  // website chatbot "Speak to our executive" (gian eazbotExecutive.service):
  // { ndid, hid, requestId, visitor, expiresAt } / { ndid, requestId, status }
  EAZBOT_EXECUTIVE_REQUEST: "EAZBOT_EXECUTIVE_REQUEST",
  EAZBOT_EXECUTIVE_CLOSED: "EAZBOT_EXECUTIVE_CLOSED",
  // something new in an accepted live chat: { ndid, hid, requestId }
  EAZBOT_EXECUTIVE_CHAT: "EAZBOT_EXECUTIVE_CHAT",
};

export const countriesCode = [
  { name: "AFG", code: "+93" },
  { name: "ALB", code: "+355" },
  { name: "DZA", code: "+213" },
  { name: "AND", code: "+376" },
  { name: "AGO", code: "+244" },
  { name: "ATG", code: "+1-268" },
  { name: "ARG", code: "+54" },
  { name: "ARM", code: "+374" },
  { name: "AUS", code: "+61" },
  { name: "AUT", code: "+43" },
  { name: "AZE", code: "+994" },
  { name: "BHS", code: "+1-242" },
  { name: "BHR", code: "+973" },
  { name: "BGD", code: "+880" },
  { name: "BRB", code: "+1-246" },
  { name: "BLR", code: "+375" },
  { name: "BEL", code: "+32" },
  { name: "BLZ", code: "+501" },
  { name: "BEN", code: "+229" },
  { name: "BTN", code: "+975" },
  { name: "BOL", code: "+591" },
  { name: "BIH", code: "+387" },
  { name: "BWA", code: "+267" },
  { name: "BRA", code: "+55" },
  { name: "BRN", code: "+673" },
  { name: "BGR", code: "+359" },
  { name: "BFA", code: "+226" },
  { name: "BDI", code: "+257" },
  { name: "CPV", code: "+238" },
  { name: "KHM", code: "+855" },
  { name: "CMR", code: "+237" },
  { name: "CAN", code: "+12" },
  { name: "CAF", code: "+236" },
  { name: "TCD", code: "+235" },
  { name: "CHL", code: "+56" },
  { name: "CHN", code: "+86" },
  { name: "COL", code: "+57" },
  { name: "COM", code: "+269" },
  { name: "COG", code: "+242" },
  { name: "CRI", code: "+506" },
  { name: "HRV", code: "+385" },
  { name: "CUB", code: "+53" },
  { name: "CYP", code: "+357" },
  { name: "CZE", code: "+420" },
  { name: "DNK", code: "+45" },
  { name: "DJI", code: "+253" },
  { name: "DMA", code: "+1-767" },
  { name: "DOM", code: "+1-809" },
  { name: "TLS", code: "+670" },
  { name: "ECU", code: "+593" },
  { name: "EGY", code: "+20" },
  { name: "SLV", code: "+503" },
  { name: "GNQ", code: "+240" },
  { name: "ERI", code: "+291" },
  { name: "EST", code: "+372" },
  { name: "ETH", code: "+251" },
  { name: "FJI", code: "+679" },
  { name: "FIN", code: "+358" },
  { name: "FRA", code: "+33" },
  { name: "GAB", code: "+241" },
  { name: "GMB", code: "+220" },
  { name: "GEO", code: "+995" },
  { name: "DEU", code: "+49" },
  { name: "GHA", code: "+233" },
  { name: "GRC", code: "+30" },
  { name: "GRD", code: "+1-473" },
  { name: "GTM", code: "+502" },
  { name: "GIN", code: "+224" },
  { name: "GNB", code: "+245" },
  { name: "GUY", code: "+592" },
  { name: "HTI", code: "+509" },
  { name: "HND", code: "+504" },
  { name: "HUN", code: "+36" },
  { name: "ISL", code: "+354" },
  { name: "IND", code: "+91" },
  { name: "IDN", code: "+62" },
  { name: "IRN", code: "+98" },
  { name: "IRQ", code: "+964" },
  { name: "IRL", code: "+353" },
  { name: "ISR", code: "+972" },
  { name: "ITA", code: "+39" },
  { name: "JAM", code: "+1-876" },
  { name: "JPN", code: "+81" },
  { name: "JOR", code: "+962" },
  { name: "KEN", code: "+254" },
  { name: "KIR", code: "+686" },
  { name: "PRK", code: "+850" },
  { name: "KOR", code: "+82" },
  { name: "XKX", code: "+383" },
  { name: "KWT", code: "+965" },
  { name: "KGZ", code: "+996" },
  { name: "LAO", code: "+856" },
  { name: "LVA", code: "+371" },
  { name: "LBN", code: "+961" },
  { name: "LSO", code: "+266" },
  { name: "LBR", code: "+231" },
  { name: "LBY", code: "+218" },
  { name: "LIE", code: "+423" },
  { name: "LTU", code: "+370" },
  { name: "LUX", code: "+352" },
  { name: "MDG", code: "+261" },
  { name: "MWI", code: "+265" },
  { name: "MYS", code: "+60" },
  { name: "MDV", code: "+960" },
  { name: "MLI", code: "+223" },
  { name: "MLT", code: "+356" },
  { name: "MHL", code: "+692" },
  { name: "MRT", code: "+222" },
  { name: "MUS", code: "+230" },
  { name: "MEX", code: "+52" },
  { name: "FSM", code: "+691" },
  { name: "MDA", code: "+373" },
  { name: "MCO", code: "+377" },
  { name: "MNG", code: "+976" },
  { name: "MNE", code: "+382" },
  { name: "MAR", code: "+212" },
  { name: "MOZ", code: "+258" },
  { name: "MMR", code: "+95" },
  { name: "NAM", code: "+264" },
  { name: "NRU", code: "+674" },
  { name: "NPL", code: "+977" },
  { name: "NLD", code: "+31" },
  { name: "NZL", code: "+64" },
  { name: "NIC", code: "+505" },
  { name: "NER", code: "+227" },
  { name: "NGA", code: "+234" },
  { name: "MKD", code: "+389" },
  { name: "NOR", code: "+47" },
  { name: "OMN", code: "+968" },
  { name: "PAK", code: "+92" },
  { name: "PLW", code: "+680" },
  { name: "PSE", code: "+970" },
  { name: "PAN", code: "+507" },
  { name: "PNG", code: "+675" },
  { name: "PRY", code: "+595" },
  { name: "PER", code: "+51" },
  { name: "PHL", code: "+63" },
  { name: "POL", code: "+48" },
  { name: "PRT", code: "+351" },
  { name: "QAT", code: "+974" },
  { name: "ROU", code: "+40" },
  { name: "RUS", code: "+7" },
  { name: "RWA", code: "+250" },
  { name: "KNA", code: "+1-869" },
  { name: "LCA", code: "+1-758" },
  { name: "VCT", code: "+1-784" },
  { name: "WSM", code: "+685" },
  { name: "SMR", code: "+378" },
  { name: "STP", code: "+239" },
  { name: "SAU", code: "+966" },
  { name: "SEN", code: "+221" },
  { name: "SRB", code: "+381" },
  { name: "SYC", code: "+248" },
  { name: "SLE", code: "+232" },
  { name: "SGP", code: "+65" },
  { name: "SVK", code: "+421" },
  { name: "SVN", code: "+386" },
  { name: "SLB", code: "+677" },
  { name: "SOM", code: "+252" },
  { name: "ZAF", code: "+27" },
  { name: "SSD", code: "+211" },
  { name: "ESP", code: "+34" },
  { name: "LKA", code: "+94" },
  { name: "SDN", code: "+249" },
  { name: "SUR", code: "+597" },
  { name: "SWE", code: "+46" },
  { name: "CHE", code: "+41" },
  { name: "SYR", code: "+963" },
  { name: "TWN", code: "+886" },
  { name: "TJK", code: "+992" },
  { name: "TZA", code: "+255" },
  { name: "THA", code: "+66" },
  { name: "TGO", code: "+228" },
  { name: "TON", code: "+676" },
  { name: "TTO", code: "+1-868" },
  { name: "TUN", code: "+216" },
  { name: "TUR", code: "+90" },
  { name: "TKM", code: "+993" },
  { name: "TUV", code: "+688" },
  { name: "UGA", code: "+256" },
  { name: "UKR", code: "+380" },
  { name: "ARE", code: "+971" },
  { name: "GBR", code: "+44" },
  { name: "USA", code: "+1" },
  { name: "URY", code: "+598" },
  { name: "UZB", code: "+998" },
  { name: "VUT", code: "+678" },
  { name: "VAT", code: "+379" },
  { name: "VEN", code: "+58" },
  { name: "VNM", code: "+84" },
  { name: "YEM", code: "+967" },
  { name: "ZMB", code: "+260" },
  { name: "ZWE", code: "+263" },
];

export const tableHeaders = [
  { key: "Created_at", label: "Created Time" },
  { key: "Name", label: "Full Name" },
  { key: "Contact", label: "Phone Number" },
  { key: "Email", label: "Email" },
  { key: "notes", label: "Notes" },
  { key: "assignee", label: "Attempted By" },
  { key: "status", label: "Stages" },
  { key: "turnAwayCode", label: "Turn Away Code" },
];

export const Stages = [
  { label: "Open Queries", value: "Open" },
  { label: "Contacted", value: "Contacted" },
  { label: "Converted", value: "Converted" },
  { label: "Out Of Budget", value: "Out Of Budget" },
  { label: "Potential For Later", value: "Potential" },
  { label: "Quotation Provided", value: "Quotation Provided" },
  { label: "Dead Lead", value: "Dead Lead" },
  { label: "Date Sold Out", value: "Date Sold Out" },
  { label: "Duplicate", value: "Duplicate" },
  // three follow-up rounds; "Follow Up" (round 1) keeps its old value so every
  // lead already in follow up stays there
  { label: "Follow up 1", value: "Follow Up" },
  { label: "Follow up 2", value: "Follow Up 2" },
  { label: "Follow up 3", value: "Follow Up 3" },
  { label: "Not Respond", value: "Not Respond" },
  { label: "Qualified", value: "Qualified" },
  { label: "Not Qualified", value: "Not Qualified" },
  { label: "Turn Away", value: "Turn Away" },
  { label: "Closure", value: "Closure" },
  { label: "Hot", value: "Hot" },
];

// The follow-up rounds, in order. Each needs a follow-up date.
export const FOLLOW_UP_STAGES = ["Follow Up", "Follow Up 2", "Follow Up 3"];
// for a stage filter that means "any follow-up round" (the API takes "a,b,c")
export const ALL_FOLLOW_UPS = FOLLOW_UP_STAGES.join(",");
export const isFollowUpStage = (stage) => FOLLOW_UP_STAGES.includes(stage);
// the stage a new follow-up date puts a lead in: its own round if it is in one, else round 1
export const followUpStageFor = (current) =>
  isFollowUpStage(current) ? current : FOLLOW_UP_STAGES[0];
// the round after this one (round 3 stays round 3)
export const nextFollowUpStage = (current) => {
  const index = FOLLOW_UP_STAGES.indexOf(current);
  return FOLLOW_UP_STAGES[Math.min(index + 1, FOLLOW_UP_STAGES.length - 1)];
};

export const Property = [
  {
    label: "HOTEL AMAITI",
    value: "Hotel Amaiti",
  },
  {
    label: "CHARME DE PONDICHERRY",
    value: "Charme De Pondicherry",
  },
];

// Why a lead was turned away: the code is what is saved on the lead (turnAwayCode).
// The client's codes first, then the older ones (kept: leads already carry them).
// "Location issue" is LI because LO already means "Lost to other hotel".
export const TURN_AWAY_CODES = [
  { code: "GE", meaning: "General Enquiry" },
  { code: "DP", meaning: "Deposit Pending" },
  { code: "DC", meaning: "Date in change" },
  { code: "NA", meaning: "Not Available" },
  { code: "NR", meaning: "No Response" },
  { code: "LO", meaning: "Lost to other hotel" },
  { code: "FP", meaning: "Future Plan" },
  { code: "WC", meaning: "Wrong Contact" },
  { code: "GR", meaning: "Group Requirements" },
  { code: "AP", meaning: "Approval Pending" },
  { code: "FU", meaning: "Follow up required" },
  { code: "LI", meaning: "Location Issue" },
  { code: "RE", meaning: "Rate Expectations" },
];

// "GE - General Enquiry"; a code from the old list (GD, JE, LC...) still on
// some leads is shown as it is
export const turnAwayLabel = (code) => {
  if (!code) return "";
  const known = TURN_AWAY_CODES.find((item) => item.code === code);
  return known?.meaning ? `${known.code} - ${known.meaning}` : code;
};

export const TurnAwayCode = TURN_AWAY_CODES.map(({ code }) => ({
  label: turnAwayLabel(code),
  value: code,
}));

export const Sources = [
  // { label: "All Sources", value: "" },
  { label: "Eazbot", value: "eazbot" },
  { label: "Webform", value: "webform" },
  { label: "WhatsApp", value: "whatsapp" },
  { label: "Facebook", value: "facebook" },
  { label: "Google", value: "google" },
  { label: "Vistors", value: "visitors" },
  { label: "Exotel", value: "exotel" },
  { label: "Insta - Ad & DM", value: "insta_ad_dm" },
  { label: "Instagram DM", value: "instagram" },
  { label: "Front desk", value: "front_desk" },
  { label: "Booking Engine", value: "booking_engine" },
  { label: "Email", value: "email" },
  { label: "Other", value: "other" },
];

// PRE BOOKING
// PAYMENT (Booking.com)
// POST BOOKING – PRE ARRIVAL, PROPERTY RULES
// IN STAY – SUPPORT (FOOD ORDER, LATE CHECKOUT ETC)
// POST STAY
// PARTERSHIP
// NON RELEVANT

export const LeadStatus = [
  {
    label: "Pre Booking",
    value: "Pre Booking",
  },
  {
    label: "Payment",
    value: "Payment",
  },
  {
    label: "Post Booking",
    value: "Others",
  },
  {
    label: "Post Booking",
    value: "Others",
  },
  {
    label: "Post Booking",
    value: "Others",
  },

  {
    label: "Post Booking",
    value: "Others",
  },
  {
    label: "Post Booking",
    value: "Others",
  },
  {
    label: "Post Booking",
    value: "Others",
  },
];

// PRE BOOKING
// PAYMENT
// POST BOOKING
// IN STAY
// POST STAY
// PARTERSHIP
// NON RELEVANT

// MASTER SEGREGATION

// MASTER SEGREGATION
// PRE BOOKING
// PAYMENT
// POST BOOKING
// IN STAY
// POST STAY
// PARTERSHIP
// NON RELEVANT

// export const MasterSegregation = [
//   {
//     label: "PRE BOOKING",
//     value: "Pre Booking",
//     children: [{ label: "Payment", value: "Payment" }],
//   },
//   {
//     label: "POST BOOKING",
//     value: "Post Booking",
//     children: [
//       { label: "Pre Arrival", value: "Pre Arrival" },
//       { label: "Property Rules", value: "Property Rules" },
//     ],
//   },
//   {
//     label: "IN STAY SUPPORT",
//     value: "In Stay Support",
//     children: [
//       { label: "Food Order", value: "Food Order" },
//       { label: "Late Checkout", value: "Late Checkout" },
//     ],
//   },
//   {
//     label: "POST STAY",
//     value: "Post Stay",
//     children: [
//       { label: "Partnership", value: "Partnership" },
//       { label: "Non Relevant", value: "Non Relevant" },
//     ],
//   },
// ];
export const MasterSegregation = [
  // { value: "Master Segregation", label: "MASTER SEGREGATION" },
  { value: "Payment", label: "PAYMENT" },
  { value: "Post Booking", label: "POST BOOKING" },
  { value: "Pre Booking", label: "PRE BOOKING" },
  { value: "In Stay", label: "IN STAY" },
  { value: "Post Stay", label: "POST STAY" },
  { value: "Partnership", label: "PARTNERSHIP" },
  { value: "Non Relevant", label: "NON RELEVANT" },
];

// GUEST TYPE
export const GuestType = [
  {
    label: "Solo",
    value: "Solo",
  },
  {
    label: "Couple",
    value: "Couple",
  },
  {
    label: "Family",
    value: "Family",
  },
  {
    label: "Group",
    value: "Group",
  },
  {
    label: "Corporate",
    value: "Corporate",
  },
];

// PRIORITY
export const Priority = [
  {
    label: "Low",
    value: "Low",
  },
  {
    label: "Medium",
    value: "Medium",
  },
  {
    label: "High",
    value: "High",
  },
];

export const LOCAL_STORAGE = {
  AllLeadsPage: "all-leads-page",
  MetaLeadsPage: "meta-leads-page",
  WhatsappPage: "whatsapp-page",
  WebformPage: "webform-page",
  EazbotPage: "eazbot-page",
  GoogleAdsPage: "google-ads-page",
  AllVisitorsPage: "all-visitors-page",
};

export const TEMPLATE_FILTER = [
  { label: "All", value: "" },
  { label: "Utility", value: "UTILITY" },
  { label: "Marketing", value: "MARKETING" },
  { label: "Authentication", value: "AUTHENTICATION" },
];

// a stage's name as shown ("Follow Up" -> "Follow up 1"); unknown ones as they are
export const stageLabel = (value) =>
  Stages.find((stage) => stage.value === value)?.label || value;
