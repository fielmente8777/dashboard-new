import { ArrowUpRight, BookOpen, Link2, Users } from "lucide-react";
import SettingsCard from "../../../../components/ui/SettingsCard";
import { PAGES, dashboardPath, integrationPath, settingsPath } from "../../../../routes/paths";
import LinkButton from "./LinkButton";

const ROWS = [
  {
    icon: Users,
    title: "Leads from chats",
    description:
      "In the inbox, the guest's details panel saves a chat as a lead, with its stage, notes and who handles it. Those leads are in All leads.",
    link: { to: dashboardPath(PAGES.LEADS_ALL), label: "All leads" },
  },
  {
    icon: BookOpen,
    title: "What the AI knows",
    description: "The AI answers Instagram and Messenger guests from this property's knowledge base, under the hotel name set there.",
    link: { to: settingsPath("ai-knowledge"), label: "AI knowledge" },
  },
  {
    icon: Link2,
    title: "Facebook connection",
    description: "The Facebook Pages and Instagram accounts this hotel has linked, and the button to disconnect them.",
    link: { to: integrationPath("meta-lead-ads"), label: "Facebook connection" },
  },
];

// Settings › Instagram & Messenger › Leads & knowledge: where the rest of these chats is managed.
const LeadsSection = () => (
  <div className="flex w-full max-w-4xl flex-col gap-4">
    {ROWS.map((row) => (
      <SettingsCard
        key={row.title}
        icon={row.icon}
        title={row.title}
        description={row.description}
        actions={
          <LinkButton to={row.link.to} icon={ArrowUpRight}>
            {row.link.label}
          </LinkButton>
        }
      />
    ))}
  </div>
);

export default LeadsSection;
