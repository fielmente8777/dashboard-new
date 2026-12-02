import { ROUTES } from "../routes/paths";
import { Navigate, Outlet } from "react-router-dom";
import DashboardLayout from "../layout/DashboardLayout";
import { ContactActionsProvider } from "../components/ContactActions/ContactActionsProvider";
import { useSelector } from "react-redux";
import { selectNeedsOnboarding } from "../redux/slice/UserSlice";
import { clearSession, isViewerSession } from "../utils/session";
import { emptyAccountDestination } from "../utils/viewerRules";

// The session itself is checked by protectedLoader before this renders.
export default function ProtectedRoute() {
  const needsOnboarding = useSelector(selectNeedsOnboarding);

  // A new account has no hotel yet: send it to onboarding first.
  // (Known only once the profile has loaded, so this stays in the component.)
  if (needsOnboarding) {
    // a view-only login never onboards (see protectedLoader)
    const isViewer = isViewerSession();
    if (isViewer) clearSession();
    return <Navigate to={emptyAccountDestination({ isViewer, onboardingPath: ROUTES.ONBOARDING_FORM })} replace />;
  }

  return (
    // every Call / Email button about a guest goes through here
    <ContactActionsProvider>
      <DashboardLayout>
        <Outlet />
      </DashboardLayout>
    </ContactActionsProvider>
  );
}
