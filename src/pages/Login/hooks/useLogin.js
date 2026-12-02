import { ROUTES } from "../../../routes/paths";
import { useNavigate } from "react-router-dom";
import { useToast } from "../../../context/ToastContext";
import {
  useGoogleLoginMutation,
  useLoginMutation,
  useViewerLoginMutation,
} from "../../../redux/api/authApi";
import { isViewerLoginId, shouldTryViewerAfter } from "../../../utils/viewerRules";
import { getApiErrorMessage } from "../../../redux/api/baseApi";
import { clearSession, setSession, setViewerSession } from "../../../utils/session";

const LOGIN_FAILED = "Login failed. Please enter correct username and password";
const GOOGLE_LOGIN_FAILED = "Failed to authenticate. Please try again.";

export const useLogin = () => {
  const navigate = useNavigate();
  const { showToast } = useToast();
  const [login, { isLoading: isEmailLoggingIn }] = useLoginMutation();
  const [viewerLogin, { isLoading: isViewerLoggingIn }] = useViewerLoginMutation();
  const isLoggingIn = isEmailLoggingIn || isViewerLoggingIn;
  const [googleLogin, { isLoading: isGoogleLoggingIn }] =
    useGoogleLoginMutation();

  // A view-only login, signed in by gian-new: a short Login ID (spectra.northwellness), or an
  // email Login ID after the normal sign-in said no (`quiet`). Quiet: a plain "wrong ID or
  // password" (or a busy/unreachable gian-new) is not shown, the caller shows its own message.
  // Returns true when it handled the sign-in (signed in, or showed a view-only error).
  const loginAsViewer = async ({ email, password, remember }, { quiet = false } = {}) => {
    try {
      const data = await viewerLogin({ loginId: email.trim(), password }).unwrap();
      if (!data?.token) {
        if (!quiet) showToast({ message: LOGIN_FAILED, type: "error" });
        return !quiet;
      }
      // nothing of an earlier sign-in may stay behind in this browser
      clearSession();
      setViewerSession(data.token, data.viewer, data.expiresAt, Boolean(remember));
      showToast({ message: "Signed in with view-only access", type: "success" });
      navigate(ROUTES.ROOT);
      return true;
    } catch (error) {
      const code = error?.data?.error?.code;
      const plainFailure =
        !code || code === "VIEWER_LOGIN_FAILED" || error?.status === 429 || error?.status === 404 || error?.status === "FETCH_ERROR";
      if (quiet && plainFailure) return false;
      showToast({
        message: getApiErrorMessage(error, "Wrong login ID or password"),
        type: "error",
      });
      return true;
    }
  };

  const loginWithPassword = async (credentials) => {
    if (isViewerLoginId(credentials.email)) {
      return loginAsViewer(credentials);
    }
    // An email may also be a view-only Login ID (name@company.com). gian-new never lets one be
    // a real account too, so it is tried only when the normal sign-in says no.
    const failed = async (message) => {
      if (shouldTryViewerAfter(credentials.email) && (await loginAsViewer(credentials, { quiet: true }))) return;
      showToast({ message, type: "error" });
    };
    try {
      const { remember, ...form } = credentials;
      const data = await login(form).unwrap();
      if (!data?.Status || !data?.Token) {
        await failed(LOGIN_FAILED);
        return;
      }

      setSession(data.Token, { remember: Boolean(remember) });
      showToast({
        message: data.Message || "Logged in Successfully",
        type: "success",
      });
      navigate(ROUTES.ROOT);
    } catch (error) {
      await failed(getApiErrorMessage(error, LOGIN_FAILED));
    }
  };

  const loginWithGoogle = async ({ credential }, remember = false) => {
    try {
      const data = await googleLogin(credential).unwrap();
      if (!data?.status || !data?.token) {
        showToast({ message: GOOGLE_LOGIN_FAILED, type: "error" });
        return;
      }

      setSession(data.token, { remember: Boolean(remember) });
      showToast({ message: "Logged in Successfully", type: "success" });
      navigate(
        data.onboarding ? ROUTES.ROOT : ROUTES.ONBOARDING_FORM,
      );
    } catch (error) {
      showToast({
        message: getApiErrorMessage(error, GOOGLE_LOGIN_FAILED),
        type: "error",
      });
    }
  };

  const handleGoogleError = () => {
    showToast({ message: "Login failed. Please try again", type: "error" });
  };

  return {
    loginWithPassword,
    loginWithGoogle,
    handleGoogleError,
    isLoggingIn,
    isGoogleLoggingIn,
  };
};
