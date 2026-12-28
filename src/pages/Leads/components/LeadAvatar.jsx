import { Bot, FileText, Globe, Phone, Upload, UserRound } from "lucide-react";
import { createElement } from "react";
import { FaFacebookMessenger, FaInstagram, FaMeta, FaWhatsapp } from "react-icons/fa6";
import { SiGoogleads } from "react-icons/si";
import { getLeadInitials, getSourceStyle } from "../leadUtils";

// the small badge in the avatar's corner: where the lead came from
const SOURCE_BADGES = {
  facebook: { icon: FaMeta, className: "bg-blue-600 text-white" },
  meta: { icon: FaMeta, className: "bg-blue-600 text-white" },
  whatsapp: { icon: FaWhatsapp, className: "bg-emerald-500 text-white" },
  instagram: { icon: FaInstagram, className: "bg-gradient-to-br from-amber-400 via-pink-500 to-purple-600 text-white" },
  messenger: { icon: FaFacebookMessenger, className: "bg-blue-600 text-white" },
  insta_ad_dm: { icon: FaInstagram, className: "bg-gradient-to-br from-amber-400 via-pink-500 to-purple-600 text-white" },
  google_ads: { icon: SiGoogleads, className: "bg-amber-500 text-white" },
  google: { icon: SiGoogleads, className: "bg-amber-500 text-white" },
  exotel: { icon: Phone, className: "bg-teal-500 text-white" },
  eazbot: { icon: Bot, className: "bg-pink-500 text-white" },
  webform: { icon: FileText, className: "bg-violet-500 text-white" },
  visitors: { icon: Globe, className: "bg-sky-500 text-white" },
  manual_import: { icon: Upload, className: "bg-gray-500 text-white" },
};

const SIZES = {
  sm: { box: "size-9 text-xs", person: 18, badge: "size-4 -right-0.5 -bottom-0.5", badgeIcon: 9 },
  md: { box: "size-10 text-sm", person: 20, badge: "size-[18px] -right-0.5 -bottom-0.5", badgeIcon: 10 },
  lg: { box: "size-14 text-xl rounded-xl", person: 28, badge: "size-6 -right-1 -bottom-1", badgeIcon: 13 },
};

// The lead's picture: their initials, or a person when there is no name yet
// (e.g. a guest who rang the Exotel number), tinted by the source, with the
// source's logo in the corner.
const LeadAvatar = ({ lead, size = "sm" }) => {
  const initials = getLeadInitials(lead);
  const styles = SIZES[size] || SIZES.sm;
  const badge = SOURCE_BADGES[lead?.created_from];

  return (
    <span className="relative inline-flex shrink-0" aria-hidden="true">
      <span
        className={`flex items-center justify-center rounded-full font-semibold ring-1 ring-inset ring-black/5 dark:ring-white/10 ${styles.box} ${getSourceStyle(lead)}`}
      >
        {initials ||
          createElement(UserRound, { size: styles.person, strokeWidth: 1.75 })}
      </span>
      {badge && (
        <span
          className={`absolute flex items-center justify-center rounded-full shadow-sm ring-2 ring-app-surface ${styles.badge} ${badge.className}`}
        >
          {createElement(badge.icon, { size: styles.badgeIcon })}
        </span>
      )}
    </span>
  );
};

export default LeadAvatar;
