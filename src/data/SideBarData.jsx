import {
  BookUser,
  BadgePercent,
  BedDouble,
  BookOpen,
  Bot,
  Sparkles,
  BrainCircuit,
  CalendarCheck,
  CalendarDays,
  ChartNoAxesCombined,
  FileBarChart,
  CircleHelp,
  ClipboardList,
  Coins,
  ConciergeBell,
  Contact,
  CreditCard,
  Eye,
  FileSpreadsheet,
  FileText,
  Hourglass,
  Inbox,
  Globe,
  Hotel,
  Image,
  LayoutDashboard,
  LayoutList,
  Mail,
  MapPin,
  Megaphone,
  MessagesSquare,
  Newspaper,
  Package,
  Palette,
  SlidersHorizontal,
  PenLine,
  PhoneCall,
  ReceiptText,
  Search,
  Settings,
  Share2,
  ShoppingBag,
  ShieldCheck,
  Tags,
  Users,
  Star,
  Wallet,
} from "lucide-react";
import { createElement } from "react";
import { FaFacebookMessenger, FaInstagram, FaMeta, FaWhatsapp } from "react-icons/fa6";
import { RiOpenaiFill } from "react-icons/ri";
import { SiGoogleads, SiGoogleanalytics, SiGooglesearchconsole } from "react-icons/si";
import { SOCIAL_PORTAL_URL } from "../config/env";

// Every icon is drawn in the text colour, so the menu reads as one set.
const top = (icon) => createElement(icon, { size: 18, strokeWidth: 1.75 });
const sub = (icon) => createElement(icon, { size: 15, strokeWidth: 1.75 });
const brand = (icon) => createElement(icon, { size: 14 });

// The dashboard menu.
//   key    - on a top-level entry: the access area that shows it to team members
//            (MENU_ACCESS in pages/UserMgmt/userAccess.js: the flags of gian-new's team areas)
//            on a sub-link: the subscription app that shows it
//   section - heading the entry is listed under (consecutive entries share it)
//   access - on a sub-link: the same check as a top-level `key`, for pages
//            that were top-level before being grouped
//   connected - on a sub-link: shown only when the property has connected this app
//   ownerOnly - shown only to Eazotel owner accounts (platform admin pages)
// A group with no visible sub-link is hidden.
export const SidebarData = [
  {
    name: "Dashboard",
    link: ``,
    icon: top(LayoutDashboard),
  },
  {
    name: "Live Chat",
    section: "Engage",
    link: `channel`,
    key: "WhatsApp",
    icon: top(MessagesSquare),
    subLinks: [
      // WhatsApp, Instagram, Messenger and Chatbot are tabs inside the inbox
      { name: "Inbox", link: `channel/inbox`, icon: sub(Inbox) },
      // WhatsApp chats whose 24-hour reply window is closing
      { name: "Reply windows", link: `channel/wa/reply-windows`, icon: sub(Hourglass) },
      { name: "WhatsApp", link: `channel/wa/chat`, icon: brand(FaWhatsapp) },
     { name: "Instagram", link: `channel/ig/chat`, icon: brand(FaInstagram) },
      { name: "Messenger", link: `channel/fb/chat`, icon: brand(FaFacebookMessenger), needsMessenger: true },
    ],
  },
  {
    name: "Leads",
    section: "Engage",
    link: `leads-management`,
    key: "Leads Management",
    icon: top(Users),
    subLinks: [
      { name: "All leads", link: `leads-management/all-leads`, icon: sub(LayoutList) },
      { name: "Meta", link: `leads-management/meta-leads`, icon: brand(FaMeta) },
      { name: "Google Ads", link: `leads-management/google-ads-leads`, icon: brand(SiGoogleads) },
      { name: "WhatsApp", link: `leads-management/whatsapp`, icon: brand(FaWhatsapp) },
      // { name: "Instagram", link: `leads-management/instagram`, icon: brand(FaInstagram) },
      { name: "Webform", link: `leads-management/webform-leads`, icon: sub(FileSpreadsheet) },
      { name: "Eazbot", link: `leads-management/eazbot-leads`, icon: sub(Bot) },
      { name: "Exotel", link: `leads-management/exotel-leads`, icon: sub(PhoneCall) },
      { name: "Visitors", link: `leads-management/all-visitors`, icon: sub(Eye) },
    ],
  },
  {
    name: "Contacts",
    section: "Engage",
    link: `contacts`,
    key: "Leads Management",
    icon: top(Contact),
  },
  {
    name: "Trade Directory",
    section: "Engage",
    link: `trade-directory`,
    icon: top(BookUser),
  },
  {
    name: "Marketing",
    section: "Engage",
    link: `marketing`,
    icon: top(Megaphone),
    subLinks: [
      {
        name: "WhatsApp campaigns",
        link: `marketing/whatsapp-marketing`,
        access: "WhatsApp",
        icon: brand(FaWhatsapp),
      },
      {
        name: "Email campaigns",
        link: `marketing/email-marketing`,
        access: "Email Marketing",
        icon: sub(Mail),
      },
      { name: "Newsletter", link: `newsletter`, access: "Email Marketing", icon: sub(Newspaper) },
      // {
      //   name: "Social media",
      //   link: SOCIAL_PORTAL_URL,
      //   access: "Social Media",
      //   icon: sub(Share2),
      // },
    ],
  },
  {
    name: "Calls",
    section: "Engage",
    key: "Exotel",
    link: `calls-management`,
    icon: top(PhoneCall),
  },
  {
    // the whole-dashboard report (PDF, email, monthly): every plan has it
    name: "Reports",
    section: "Grow",
    link: `reports`,
    // team members: with "Analytics & Meta insights" (front-desk users get no reports)
    key: "Reports",
    icon: top(FileBarChart),
  },
  {
    name: "Insights",
    section: "Grow",
    link: `insights`,
    icon: top(ChartNoAxesCombined),
    subLinks: [
      {
        name: "Google Analytics",
        link: `insights-analytics/google-analytics`,
        access: "Google Analytics",
        icon: brand(SiGoogleanalytics),
      },
      {
        name: "Search Console",
        link: `insights-analytics/google-console`,
        access: "Google Analytics",
        icon: brand(SiGooglesearchconsole),
      },
      {
        name: "Google Ads",
        link: `google-ads-insights`,
        access: "Google Ads Insights",
        icon: brand(SiGoogleads),
      },
      {
        name: "ChatGPT Ads",
        link: `chatgpt-ads`,
        access: "Google Ads Insights",
        icon: brand(RiOpenaiFill),
      },
      {
        name: "Meta",
        link: `meta-insights`,
        access: "Meta Insights",
        icon: brand(FaMeta),
      },
      {
        name: "Shop sales",
        link: `shop-sales`,
        access: "Shop Sales",
        connected: "woocommerce",
        icon: sub(ShoppingBag),
      },
    ],
  },
  {
    name: "SEO",
    section: "Grow",
    key: "SEO",
    link: `seo`,
    icon: top(Search),
    subLinks: [
      { name: "Local SEO", link: `seo/local-seo`, icon: sub(MapPin) },
      // hidden until Google approves the Business Profile API and reviews run on gian-new
      // { name: "Google reviews", link: `gmb/reviews`, icon: sub(Star) },
      { name: "Website SEO", link: `seo/website-seo`, icon: sub(Globe) },
    ],
  },
  {
    name: "Booking Engine",
    section: "Operations",
    key: "Booking Engine",
    link: `booking-engine`,
    icon: top(CalendarCheck),
    subLinks: [
      { name: "Rooms setup", link: `booking-engine/rooms-setup`, icon: sub(BedDouble) },
      { name: "Rooms & inventory", link: `booking-engine/rooms-and-inventory`, icon: sub(Package) },
      { name: "Price packages", link: `booking-engine/price-packages`, icon: sub(Tags) },
      { name: "Ads packages", link: `booking-engine/ads-packages`, icon: sub(Megaphone) },
      { name: "Engine settings", link: `booking-engine/settings`, icon: sub(SlidersHorizontal) },
      { name: "Customization", link: `booking-engine/customization`, icon: sub(Palette) },
    ],
  },
  {
    name: "Front Office",
    section: "Operations",
    link: `front-office`,
    icon: top(Hotel),
    subLinks: [
      {
        name: "Reservation desk",
        link: `reservation-desk`,
        access: "Reservation Desk",
        icon: sub(ClipboardList),
      },
      {
        name: "Front desk",
        link: `front-desk`,
        access: "Front Desk",
        icon: sub(ConciergeBell),
      },
      {
        name: "Guest requests",
        link: `grm/all-requests`,
        access: "GRM",
        icon: sub(MessagesSquare),
      },
      {
        name: "Guest services",
        link: `grm/configuration`,
        access: "GRM",
        icon: sub(SlidersHorizontal),
      },
      {
        name: "Request settings",
        link: `grm/settings`,
        access: "GRM",
        icon: sub(Settings),
      },
    ],
  },
  {
    name: "Website Content",
    section: "Setup",
    link: `cms`,
    key: "CMS",
    icon: top(Globe),
    subLinks: [
      { name: "Profile and links", link: `cms/profile-and-links`, icon: sub(Contact) },
      { name: "Gallery", link: `cms/gallery`, icon: sub(Image) },
      { name: "Offers", link: `cms/offers`, icon: sub(BadgePercent) },
      { name: "Events", link: `cms/events`, icon: sub(CalendarDays) },
      { name: "Blogs", link: `cms/blogs`, icon: sub(PenLine) },
      { name: "FAQ", link: `cms/faq`, icon: sub(CircleHelp) },
      { name: "Privacy policy", link: `cms/privacy-policy`, icon: sub(ShieldCheck) },
      { name: "Terms & conditions", link: `cms/terms-and-conditions`, icon: sub(FileText) },
      {
        name: "Cancellation & refund",
        link: `cms/cancellation-and-refund-policy`,
        icon: sub(ReceiptText),
      },
    ],
  },
  {
    name: "AI Assistant",
    section: "Setup",
    link: `ai`,
    key: "Eazbot",
    icon: top(BrainCircuit),
    subLinks: [
      { name: "Knowledge base", link: `knowledge-base`, icon: sub(BookOpen) },
      { name: "AI agents", link: `ai-agents`, icon: sub(Sparkles) },
      { name: "AI training", link: `ai-training`, icon: sub(Bot) },
    ],
  },
  {
    name: "Credits & Wallet",
    section: "Setup",
    link: `ai-wallet`,
    icon: top(Wallet),
  },
  {
    name: "Payment Gateway",
    section: "Setup",
    link: `payment-gateway`,
    key: "Payment Gateway",
    icon: top(CreditCard),
  },
  {
    name: "AI Credit Management",
    section: "Admin",
    link: `admin/ai-credits`,
    ownerOnly: true,
    icon: top(Coins),
  },
];
