import {
  Bot,
  CalendarHeart,
  FilePlus2,
  FileText,
  LayoutDashboard,
  Library,
  MessageSquareReply,
  Reply,
  Wallet,
  Workflow,
  ListTree,
  Settings,
} from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { useSelector } from "react-redux";
import { useNavigate } from "react-router-dom";
import { ReactFlowProvider } from "reactflow";
import WhatsappBusinessSkelton from "../../../components/Skeltons/WhatsappBusinessSkelton";
import { ErrorState } from "../../../components/ui/States";
import FlowBuilder from "../../../components/WhatsappFlow/FlowBuilder";
import { useIntegrationStatus } from "../../../hooks/useIntegrationStatus";
import { useWhatsAppDisconnect } from "../../../hooks/useWhatsAppDisconnect";
import { useToast } from "../../../context/ToastContext";
import {
  getWhatsappAccountDetails,
  getWhatsAppFlows,
  getWhatsAppMessageTemplates,
  getWhatsAppProfile,
  syncWhatsAppProfileFromPage,
  updateWhatsAppProfile,
} from "../../../redux/api/whatsappBusinessApi";
import { useGetGuestMessagesQuery } from "../../../redux/api/guestMessagesApi";
import { selectCurrentLocation } from "../../../redux/slice/UserSlice";
import AccountCard from "./components/AccountCard";
import ThankYouSetup from "./components/ThankYouSetup";
import CoexistenceImportCard from "./components/CoexistenceImportCard";
import AIConfigurationCard from "./components/AIConfigurationCard";
import AutoMessageCard from "./components/AutoMessageCard";
import GuestMessages from "./components/GuestMessages";
import { THANK_YOU_TEMPLATE, thankYouFor } from "./components/templateLibraryData";
import ConnectWhatsApp from "./components/ConnectWhatsApp";
import CreateTemplate from "./components/CreateTemplate";
import Flows from "./components/Flows";
import QuickReplies from "./components/QuickReplies";
import TemplateLibrary from "./components/TemplateLibrary";
import WhatsAppMessageTemplate from "./components/Templates";
import WhatsAppMenu from "./components/WhatsAppMenu";
import WhatsAppProfileCard from "./components/WhatsAppProfileCard";
import WhatsAppSettings from "./components/WhatsAppSettings";
import DisplayNameCard from "./components/DisplayNameCard";
import WhatsappWidgetCard from "./components/WhatsappWidgetCard";
import WhatsAppCreditsCard from "./components/WhatsAppCredits/WhatsAppCreditsCard";
import WhatsappFlow from "./WhatsappFlow/WhatsappFlow";
import { integrationPath } from "../../../routes/paths";
import { isViewerSession } from "../../../utils/session";
import { pageCanFillProfile } from "./components/profileFill";

// The menu, in groups. `section` in the URL (?tab=WhatsApp&section=credits)
// opens one directly.
const MENU = [
  { items: [{ id: "overview", label: "Overview", icon: LayoutDashboard }] },
  {
    title: "Templates",
    items: [
      // `count` is filled in with the number of templates on the account
      { id: "my-templates", label: "My templates", icon: FileText },
      { id: "create-template", label: "Create template", icon: FilePlus2 },
      { id: "template-library", label: "Template library", icon: Library },
    ],
  },
  {
    title: "Automation",
    items: [
      { id: "auto-message", label: "Auto replies", icon: MessageSquareReply },
      { id: "guest-messages", label: "Guest messages", icon: CalendarHeart },
      { id: "quick-replies", label: "Quick replies", icon: Reply },
    ],
  },
  {
    title: "Flows",
    items: [
      { id: "whatsapp-flows", label: "Create flow", icon: Workflow },
      { id: "flows", label: "My flows", icon: ListTree },
      { id: "whatsapp-flow", label: "Chatbot builder", icon: Bot },
    ],
  },
  {
    items: [
      { id: "credits", label: "Credits & usage", icon: Wallet },
      { id: "settings", label: "Settings", icon: Settings },
    ],
  },
];
const SECTION_IDS = MENU.flatMap((group) => group.items.map((item) => item.id));

// old links used other names for some sections
const ALIASES = { templates: "create-template", "create-flow": "whatsapp-flows" };
const toSection = (section, template) => {
  const id = ALIASES[section] || section;
  if (SECTION_IDS.includes(id)) return id;
  return template ? "create-template" : "overview";
};

// `section` comes from the address (settings/whatsapp/<section>); `onSectionChange` puts the
// chosen section there, so a refresh opens the same one.
const WhatsAppBusiness = ({ template = false, section = null, onSectionChange }) => {
  const { showToast } = useToast();
  const { integrationStatus, checkIntegrationStatus, isLoadingIntegrationStatus } =
    useIntegrationStatus();

  const [active, setShown] = useState(() => toSection(section, template));
  const setActive = useCallback(
    (id) => {
      setShown(id);
      onSectionChange?.(id);
    },
    [onSectionChange],
  );
  const [statusChecked, setStatusChecked] = useState(false);
  const [account, setAccount] = useState({ data: null, loading: false, failed: false });
  const [templates, setTemplates] = useState([]);
  const [templatesLoaded, setTemplatesLoaded] = useState(false);
  const [flows, setFlows] = useState({});
  const [profile, setProfile] = useState({});
  // { code, message } when WhatsApp could not give the profile (disconnected number, Meta down)
  const [profileProblem, setProfileProblem] = useState(null);
  // the hotel's Facebook Page details on Meta, offered for the empty profile fields
  const [facebookPage, setFacebookPage] = useState(null);
  // the last automatic fill from the Facebook Page: { filled: [...], pageLink }
  const [profileSync, setProfileSync] = useState(null);
  // properties already synced on this visit (one try each; the server also allows one per 6 hours)
  const syncTried = useRef(new Set());
  const navigate = useNavigate();
  const hotelProfile = useSelector((state) => state.userProfile.user?.Profile);
  // the property's own name, as in the sidebar; the account's name can be a login
  const propertyName = useSelector(selectCurrentLocation)?.local || hotelProfile?.hotelName;
  const selectedHid = useSelector((state) => state.userProfile.hid);
  const [isProfileSaving, setIsProfileSaving] = useState(false);
  // what "Create template" opens: blank, a library or AI template, or one to edit
  // (aiCheck: set for an AI template, the numbers in it to check)
  const [templateDraft, setTemplateDraft] = useState({ data: null, mode: "create" });

  const isConnected = Boolean(integrationStatus?.metaWhatsapp);
  // in the menu only while the server has guest messages switched on
  const guestMessages = useGetGuestMessagesQuery(selectedHid, { skip: !selectedHid || !isConnected });
  const hasGuestMessages = Boolean(guestMessages.currentData?.available);

  // follow links that change the section while the page is open
  useEffect(() => {
    setShown(toSection(section, template));
  }, [section, template]);

  const recheckStatus = useCallback(async () => {
    await checkIntegrationStatus();
    setStatusChecked(true);
  }, [checkIntegrationStatus]);

  useEffect(() => {
    recheckStatus();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const fetchAccount = useCallback(async () => {
    setAccount((prev) => ({ ...prev, loading: true, failed: false }));
    try {
      const response = await getWhatsappAccountDetails();
      const data = response?.result?.docs;
      setAccount({ data: data || null, loading: false, failed: !data });
    } catch {
      setAccount({ data: null, loading: false, failed: true });
    }
  }, []);

  // Auto-detect: when the hotel's Facebook Page has what the WhatsApp profile is missing
  // (text or logo), copy it in. Only empty fields; Edit changes anything afterwards.
  const autoSyncProfile = useCallback(
    async (doc, page) => {
      const hid = selectedHid;
      if (!hid || !page || isViewerSession() || syncTried.current.has(hid)) return;
      if (!pageCanFillProfile(doc, page)) return;
      syncTried.current.add(hid);
      try {
        const response = await syncWhatsAppProfileFromPage();
        const sync = response?.result?.sync;
        if (response?.success && sync?.status === "synced") {
          setProfile(response.result.doc || doc);
          setProfileSync({ filled: sync.filled || [], pageLink: sync.pageLink });
          showToast({ message: `Filled ${(sync.filled || []).join(", ")} from your Facebook Page` });
        }
      } catch {
        // the card still offers "Use Facebook Page details"
      }
    },
    [selectedHid, showToast],
  );

  const fetchProfile = useCallback(async () => {
    try {
      const response = await getWhatsAppProfile();
      if (response?.success) {
        const doc = response?.result?.doc || {};
        const page = response?.result?.facebookPage || null;
        setProfile(doc);
        setFacebookPage(page);
        setProfileProblem(null);
        autoSyncProfile(doc, page);
      } else {
        setProfileProblem({ code: response?.code, message: response?.responseMessage });
      }
    } catch {
      setProfileProblem({ code: "meta_unavailable", message: "Couldn't load the business profile." });
    }
  }, [autoSyncProfile]);

  useEffect(() => {
    if (!isConnected) return;

    fetchAccount();
    fetchProfile();
    getWhatsAppMessageTemplates()
      .then((response) => {
        if (!response?.success) return;
        setTemplates(response?.result?.docs?.data || []);
        setTemplatesLoaded(true);
      })
      .catch(() => {});
    getWhatsAppFlows()
      .then((response) => {
        if (response?.success) setFlows(response?.result?.docs?.flow || {});
      })
      .catch(() => {});
  }, [isConnected, fetchAccount, fetchProfile]);

  const saveProfile = async (data) => {
    setIsProfileSaving(true);
    try {
      const formData = new FormData();
      if (data.about) formData.append("about", data.about);
      if (data.description) formData.append("description", data.description);
      if (data.vertical) formData.append("vertical", data.vertical);
      if (data.email) formData.append("email", data.email);
      if (data.address) formData.append("address", data.address);
      if (data.websites) {
        const websites = Array.isArray(data.websites) ? data.websites : [data.websites];
        formData.append("websites", JSON.stringify(websites));
      }
      // a new picture is uploaded as `file`, an existing one is kept by URL
      if (data.image instanceof File) formData.append("file", data.image);
      else if (typeof data.image === "string") {
        formData.append("profile_picture_url", data.image);
      }

      const response = await updateWhatsAppProfile(formData);
      if (!response?.success) {
        if (response?.code === "disconnected") setProfileProblem({ code: response.code, message: response.responseMessage });
        throw new Error(response?.responseMessage);
      }
      showToast({ message: "Profile updated" });
      fetchProfile();
      return true;
    } catch (error) {
      showToast({
        message: error?.message || "Could not update the profile.",
        type: "error",
      });
      return false;
    } finally {
      setIsProfileSaving(false);
    }
  };

  // the "My templates" list reports every change, so the menu count stays right
  const templatesChanged = useCallback((list) => {
    setTemplates(list);
    setTemplatesLoaded(true);
  }, []);

  // hooks before the early returns below
  const { disconnect, disconnecting } = useWhatsAppDisconnect({
    onDisconnected: recheckStatus,
  });

  if (!statusChecked) return <WhatsappBusinessSkelton />;

  if (!isConnected) {
    return (
      <ConnectWhatsApp
        onRecheck={recheckStatus}
        rechecking={isLoadingIntegrationStatus}
      />
    );
  }

  if (account.failed) {
    return (
      <div className="px-3 py-4 sm:px-5 sm:py-5">
        <ErrorState
          message="Could not load your WhatsApp account."
          onRetry={fetchAccount}
        />
      </div>
    );
  }

  if (!account.data) return <WhatsappBusinessSkelton />;

  const { waba, business, phoneNumber, onboardingType } = account.data;

  const autoRepliesSaved = (autoMessage) =>
    setAccount((prev) => ({ ...prev, data: { ...prev.data, autoMessage } }));

  const thankYouSetup = (className) => (
    <ThankYouSetup
      className={className}
      autoMessage={account.data.autoMessage}
      templates={templates}
      templatesLoaded={templatesLoaded}
      phoneNumberId={phoneNumber?.id}
      notification={account.data.notification}
      propertyName={propertyName}
      displayName={phoneNumber?.verifiedName}
      onTemplate={(made) => setTemplates((list) => [made, ...list])}
      onSaved={autoRepliesSaved}
    />
  );

  const open = (id) => {
    if (id === "create-template") setTemplateDraft({ data: null, mode: "create" });
    setActive(id);
  };

  const editTemplate = (data, mode) => {
    setTemplateDraft({ data, mode });
    setActive("create-template");
  };

  const openAiDraft = (data, aiCheck) => {
    setTemplateDraft({ data, mode: "create", aiCheck: aiCheck || [] });
    setActive("create-template");
  };

  const menu = MENU.map((group) => ({
    ...group,
    items: group.items
      .filter((item) => item.id !== "guest-messages" || hasGuestMessages)
      .map((item) => (item.id === "my-templates" && templatesLoaded ? { ...item, count: templates.length } : item)),
  }));

  return (
    <div className="flex h-full min-h-0 flex-col md:flex-row">
      <WhatsAppMenu groups={menu} active={active} onSelect={open} />

      <div className="min-w-0 flex-1 overflow-y-auto px-3 py-4 scrollbar-hidden sm:px-5 sm:py-5">
        {active === "overview" && (
          <div className="grid gap-4 lg:grid-cols-2">
            {thankYouSetup("lg:col-span-2")}
            {/* coexistence numbers, first 24 hours: import from the WhatsApp Business app */}
            <CoexistenceImportCard
              className="lg:col-span-2"
              enabled={onboardingType === "coexistence" || Boolean(phoneNumber?.isOnBizApp)}
            />
            <div className="flex flex-col gap-4">
              <AccountCard
                waba={waba}
                business={business}
                phoneNumber={phoneNumber}
                onboardingType={onboardingType}
                onDisconnect={() => disconnect()}
                disconnecting={disconnecting}
              />
              <DisplayNameCard />
              <WhatsappWidgetCard phoneNumber={phoneNumber} />
            </div>
            <WhatsAppProfileCard
              profile={profile}
              problem={profileProblem}
              hotelProfile={hotelProfile}
              hid={selectedHid}
              facebookPage={facebookPage}
              sync={profileSync}
              loading={isProfileSaving}
              onSave={saveProfile}
              onRetry={fetchProfile}
              onReconnect={() => navigate(integrationPath("whatsapp"))}
            />
          </div>
        )}

        {active === "my-templates" && (
          <WhatsAppMessageTemplate
            onCreate={() => open("create-template")}
            onEdit={(t) => editTemplate(t, "edit")}
            onAiDraft={openAiDraft}
            onLoaded={templatesChanged}
          />
        )}

        {active === "create-template" && (
          <CreateTemplate
            key={`${templateDraft.mode}-${templateDraft.data?.id ?? templateDraft.data?.name ?? "new"}`}
            initialData={templateDraft.data}
            mode={templateDraft.mode}
            aiCheck={templateDraft.aiCheck}
            onClose={() =>
              open(templateDraft.mode === "edit" || templateDraft.aiCheck ? "my-templates" : "template-library")
            }
            onSaved={() => open("my-templates")}
          />
        )}

        {active === "template-library" && (
          <TemplateLibrary
            onSelectTemplate={(picked) =>
              editTemplate(picked.id === THANK_YOU_TEMPLATE.id ? thankYouFor(propertyName) : picked, "create")
            }
          />
        )}

        {active === "auto-message" && (
          <div className="grid items-start gap-4 lg:grid-cols-2">
            {thankYouSetup("lg:col-span-2")}
            <AutoMessageCard
              phoneNumberId={phoneNumber?.id}
              autoMessage={account.data.autoMessage}
              templates={templates}
              templatesLoaded={templatesLoaded}
              flows={flows || []}
              notification={account.data.notification}
              onSaved={autoRepliesSaved}
            />
            <AIConfigurationCard phoneNumber={phoneNumber} ai={account.data.ai} />
          </div>
        )}

        {active === "guest-messages" && <GuestMessages hid={selectedHid} />}
        {active === "quick-replies" && <QuickReplies />}
        {active === "whatsapp-flows" && <WhatsappFlow onPublished={() => setActive("flows")} />}
        {active === "flows" && <Flows onCreate={() => setActive("whatsapp-flows")} />}
        {active === "whatsapp-flow" && (
          <ReactFlowProvider>
            <FlowBuilder />
          </ReactFlowProvider>
        )}

        {active === "credits" && (
          <div className="w-full max-w-5xl">
            <WhatsAppCreditsCard />
          </div>
        )}

        {active === "settings" && (
          <WhatsAppSettings
            account={account.data}
            onOpen={open}
            onRefresh={fetchAccount}
            refreshing={account.loading}
            onDisconnect={() => disconnect()}
            disconnecting={disconnecting}
          />
        )}
      </div>
    </div>
  );
};

export default WhatsAppBusiness;
