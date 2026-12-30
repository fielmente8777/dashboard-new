import { useMemo } from "react";
import WhatsAppBusiness from "../Channels/Whatsapp/WhatsAppBusiness";
import Setting from "../Setting/Setting";
import Eazobot from "../Eazobot/Eazobot";
import Integration from "../AppIntegration/Integration";
import Usermanagement from "../UserMgmt/Usermanagement";
import Wallet from "../Wallet/Wallet";
import Notification from "./Notification/Notification";
import DeveloperApi from "./DeveloperApi/DeveloperApi";
import AiKeys from "./AiKeys/AiKeys";
import AiKnowledge from "./AiKnowledge/AiKnowledge";
import InstagramMessenger from "./InstagramMessenger/InstagramMessenger";
import ClientListSettings from "./ClientList/ClientListSettings";
import { isStaffLogin } from "../../components/Sidebar/hooks/useClientAccounts";
import HomePageSettings from "./HomePage/HomePageSettings";
import { Navigate, useNavigate, useParams, useSearchParams } from "react-router-dom";
import Subscription from "../Wallet/Subscription";
import { useSelector } from "react-redux";
import Tabs from "../../components/ui/Tabs";
import { settingsPath } from "../../routes/paths";

// "Team Management" / "team-management" / "team management" -> "team-management"
const toSlug = (value = "") =>
  String(value).trim().toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

// Every tab is its own page (settings/<slug>; WhatsApp and Instagram & Messenger also
// settings/<slug>/<section>),
// so a refresh or a shared link opens the same tab. Old ?tab= links are sent on to it.
const Settings = () => {
  const { subscription } = useSelector((state) => state?.subscription);
  const params = useParams();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();

  // a full-bleed tab's side menu puts its section in the address (overview = the tab itself)
  const openSection = useMemo(() => {
    const opener = (tab) => (id) => navigate(settingsPath(tab, id === "overview" ? undefined : id));
    return { whatsapp: opener("whatsapp"), dm: opener("instagram-messenger") };
  }, [navigate]);

  const TABS = [
    { key: "Profile", label: "Profile", component: <Setting /> },
    {
      key: "WhatsApp",
      label: "WhatsApp",
      component: <WhatsAppBusiness section={params.section || null} onSectionChange={openSection.whatsapp} />,
      // lays out its own side menu edge to edge
      fullBleed: true,
    },
    {
      key: "Instagram & Messenger",
      label: "Instagram & Messenger",
      component: (
        <InstagramMessenger section={params.section || null} onSectionChange={openSection.dm} />
      ),
      fullBleed: true,
    },
    { key: "Eazbot", label: "Eazbot", component: <Eazobot /> },
    { key: "Integration", label: "Integration", component: <Integration /> },
    {
      key: "Team Management",
      label: "Team Management",
      component: <Usermanagement />,
    },
    // what the home page shows, per property
    { key: "Home page", label: "Home page", component: <HomePageSettings /> },
    { key: "Notification", label: "Notification", component: <Notification /> },
    { key: "Developer API", label: "Developer API", component: <DeveloperApi /> },
    // the client's own OpenAI / Claude key instead of Eazotel AI credits
    { key: "AI knowledge", label: "AI knowledge", component: <AiKnowledge /> },
    { key: "AI keys", label: "AI keys", component: <AiKeys /> },
    // Eazotel / Fielmente logins: which client lists the sidebar's switcher shows
    ...(isStaffLogin() ? [{ key: "Client list", label: "Client list", component: <ClientListSettings /> }] : []),
    // { key: "EazWallet", label: "EazWallet", component: <Wallet /> },
    { key: "Subscription", label: "Subscription", component: <Subscription /> },
  ].map((t) => ({ ...t, slug: toSlug(t.key) }));
  // WhatsApp and Eazbot only with the matching app access
  const visible = TABS.filter(
    (t) =>
      !(t.key === "WhatsApp" && !subscription?.appAccess?.["whatsapp"]) &&
      !(t.key === "Eazbot" && !subscription?.appAccess?.["eazbot"]),
  );

  // an old link: settings?tab=WhatsApp&section=credits (or &template=true) -> settings/whatsapp/credits
  const oldTab = searchParams.get("tab");
  if (oldTab || !params.tab) {
    const slug = toSlug(oldTab) || TABS[0].slug;
    const section =
      searchParams.get("section") || (searchParams.get("template") ? "create-template" : undefined);
    return <Navigate replace to={settingsPath(slug, slug === "whatsapp" ? section : undefined)} />;
  }

  const active = TABS.find((t) => t.slug === toSlug(params.tab));
  // a mistyped address, or an app this plan doesn't have: the first tab instead. Only once the
  // plan has loaded, so a refresh on settings/whatsapp doesn't jump to Profile while it loads.
  const notAllowed = active && subscription && !visible.includes(active);
  if (!active || notAllowed) return <Navigate replace to={settingsPath(visible[0].slug)} />;

  return (
    <div className="flex h-full w-full flex-col">
      {/* Tabs (WhatsApp and Eazbot only with the matching app access) */}
      {/* on phones the row scrolls sideways; the faded edges hint at more tabs */}
      <div className="shrink-0 overflow-x-auto border-b border-app-border! px-3 py-2.5 sm:px-5 scrollbar-hidden max-sm:mask-[linear-gradient(to_right,transparent,black_12px,black_calc(100%-28px),transparent)]">
        <Tabs
          tabs={(visible.includes(active) ? visible : [...visible, active]).map((t) => ({
            value: t.slug,
            label: t.label,
          }))}
          value={active.slug}
          className="flex-nowrap!"
          onChange={(slug) => navigate(settingsPath(slug))}
        />
      </div>

      {/* Content */}
      <div
        className={`min-h-0 flex-1 overflow-y-auto scrollbar-hidden ${
          active?.fullBleed ? "" : "px-3 py-4 sm:px-5 sm:py-5"
        }`}
      >
        {active?.fullBleed ? (
          active.component
        ) : (
          <div className="mx-auto w-full max-w-7xl">{active?.component}</div>
        )}
      </div>
    </div>
  );
};

export default Settings;
