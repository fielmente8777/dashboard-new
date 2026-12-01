import { ROUTES } from "../../../routes/paths";
import { useNavigate } from "react-router-dom";
import { useToast } from "../../../context/ToastContext";
import {
  useGoogleLoginMutation,
  useLoginMutation,
  useViewerLoginMutation,
} from "../../../redux/api/authApi";
import { isViewerLoginId } from "../../../utils/viewerRules";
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

  // a Login ID without "@" (spectra.northwellness): a view-only login, signed in by gian-new
  const loginAsViewer = async ({ email, password, remember }) => {
    try {
      const data = await viewerLogin({ loginId: email.trim(), password }).unwrap();
      if (!data?.token) {
        showToast({ message: LOGIN_FAILED, type: "error" });
        return;
      }
      // nothing of an earlier sign-in may stay behind in this browser
      clearSession();
      setViewerSession(data.token, data.viewer, data.expiresAt, Boolean(remember));
      showToast({ message: "Signed in with view-only access", type: "success" });
      navigate(ROUTES.ROOT);
    } catch (error) {
      showToast({
        message: getApiErrorMessage(error, "Wrong login ID or password"),
        type: "error",
      });
    }
  };

  const loginWithPassword = async (credentials) => {
    if (isViewerLoginId(credentials.email)) {
      return loginAsViewer(credentials);
    }
    try {
      const { remember, ...form } = credentials;
      const data = await login(form).unwrap();
      if (!data?.Status || !data?.Token) {
        showToast({ message: LOGIN_FAILED, type: "error" });
        return;
      }

      setSession(data.Token, { remember: Boolean(remember) });
      showToast({
        message: data.Message || "Logged in Successfully",
        type: "success",
      });
      navigate(ROUTES.ROOT);
    } catch (error) {
      showToast({
        message: getApiErrorMessage(error, LOGIN_FAILED),
        type: "error",
      });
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
