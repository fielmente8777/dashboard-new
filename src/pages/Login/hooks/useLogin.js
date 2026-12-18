import { useState } from "react";
import { useDispatch } from "react-redux";
import { ROUTES } from "../../../routes/paths";
import { useNavigate } from "react-router-dom";
import { useToast } from "../../../context/ToastContext";
import {
  useRequestLoginCodeMutation,
  useResendLoginCodeMutation,
  useStartGoogleLoginMutation,
  useStartPasswordLoginMutation,
  useVerifyLoginCodeMutation,
  useViewerLoginMutation,
} from "../../../redux/api/authApi";
import { isViewerLoginId, shouldTryViewerAfter } from "../../../utils/viewerRules";
import { baseApi, getApiErrorMessage } from "../../../redux/api/baseApi";
import { clearSession, setAppSession, setViewerSession } from "../../../utils/session";

const LOGIN_FAILED = "Login failed. Please enter correct username and password";
const GOOGLE_LOGIN_FAILED = "Failed to authenticate. Please try again.";
const CODE_FAILED = "That code didn't work. Check the email and try again.";

// Signing in (dashboard v3, gian-new), three ways:
//   email + password  -> signed in at once
//   Google            -> signed in at once (a new email becomes a new account)
//   "email me a code" -> a 6-digit code is emailed; the code screen signs in
// (gian-new can be set to ask for the code after a password or Google too, AUTH_LOGIN_CODE_METHODS:
// then its answer has `challengeId` instead of `accessToken` and the code screen opens.)
// `pending` is that answer while the code screen is open:
//   { challengeId, sentTo, expiresAt, resendAfterSeconds, isNewAccount, email, remember }
export const useLogin = () => {
  const navigate = useNavigate();
  const dispatch = useDispatch();
  const { showToast } = useToast();
  const [pending, setPending] = useState(null);

  const [startPasswordLogin, { isLoading: isPasswordStarting }] = useStartPasswordLoginMutation();
  const [startGoogleLogin, { isLoading: isGoogleLoggingIn }] = useStartGoogleLoginMutation();
  const [requestLoginCode, { isLoading: isCodeRequesting }] = useRequestLoginCodeMutation();
  const [verifyLoginCode, { isLoading: isVerifying }] = useVerifyLoginCodeMutation();
  const [resendLoginCode, { isLoading: isResending }] = useResendLoginCodeMutation();
  const [viewerLogin, { isLoading: isViewerLoggingIn }] = useViewerLoginMutation();
  const isLoggingIn = isPasswordStarting || isViewerLoggingIn || isCodeRequesting;

  const toCodeScreen = (answer, extra) => {
    setPending({ ...answer, ...extra });
    showToast({ message: `We emailed a 6-digit code to ${answer.sentTo}`, type: "success" });
  };

  // A gian-new session: keep its token and open the dashboard. The route guard sends an
  // account with no hotel yet to onboarding.
  const finishSignIn = (session, { remember, isNew = false }) => {
    // nothing of an earlier sign-in may stay behind in this browser
    clearSession();
    dispatch(baseApi.util.resetApiState());
    setAppSession(session.accessToken, { remember });
    setPending(null);
    showToast({ message: isNew ? "Your account is ready" : "Logged in Successfully", type: "success" });
    navigate(ROUTES.ROOT);
  };

  // gian-new answers a session (signed in) or, when it asks for a code, a challenge
  const signedInOrCode = (answer, extra) => {
    if (answer?.accessToken) finishSignIn(answer, extra);
    else if (answer?.challengeId) toCodeScreen(answer, extra);
    else throw new Error(LOGIN_FAILED);
  };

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
      dispatch(baseApi.util.resetApiState());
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
    const { remember, email, password } = credentials;
    try {
      const answer = await startPasswordLogin({ email: email.trim(), password }).unwrap();
      signedInOrCode(answer, { email: email.trim(), remember: Boolean(remember) });
    } catch (error) {
      await failed(getApiErrorMessage(error, LOGIN_FAILED));
    }
  };

  // "Email me a code instead": no password. gian-new answers the same for unknown emails.
  const loginWithEmailCode = async ({ email, remember }) => {
    try {
      const answer = await requestLoginCode({ email: email.trim() }).unwrap();
      toCodeScreen(answer, { email: email.trim(), remember: Boolean(remember) });
    } catch (error) {
      showToast({ message: getApiErrorMessage(error, "Could not send a code. Please try again."), type: "error" });
    }
  };

  const loginWithGoogle = async ({ credential }, remember = false) => {
    try {
      const answer = await startGoogleLogin(credential).unwrap();
      // a first Google sign-in makes the account; the route guard then opens onboarding
      signedInOrCode(answer, { remember: Boolean(remember) });
    } catch (error) {
      showToast({
        message: getApiErrorMessage(error, GOOGLE_LOGIN_FAILED),
        type: "error",
      });
    }
  };

  // Step 2. Returns false when the code was wrong, so the screen can clear it.
  const verifyCode = async (code) => {
    if (!pending) return false;
    try {
      const session = await verifyLoginCode({ challengeId: pending.challengeId, code }).unwrap();
      if (!session?.accessToken) throw new Error(CODE_FAILED);
      finishSignIn(session, { remember: pending.remember, isNew: pending.isNewAccount });
      return true;
    } catch (error) {
      const codeName = error?.data?.error?.code;
      // too many wrong codes or the code ran out: this sign-in can't go on
      if (["OTP_EXPIRED", "OTP_ATTEMPTS_EXCEEDED"].includes(codeName)) setPending(null);
      showToast({ message: getApiErrorMessage(error, CODE_FAILED), type: "error" });
      return false;
    }
  };

  const resendCode = async () => {
    if (!pending) return;
    try {
      const answer = await resendLoginCode({ challengeId: pending.challengeId }).unwrap();
      setPending((current) => (current ? { ...current, ...answer } : current));
      showToast({ message: `A new code is on its way to ${answer?.sentTo ?? pending.sentTo}`, type: "success" });
    } catch (error) {
      showToast({ message: getApiErrorMessage(error, "Could not send a new code."), type: "error" });
    }
  };

  const handleGoogleError = () => {
    showToast({ message: "Login failed. Please try again", type: "error" });
  };

  return {
    pending,
    cancelCode: () => setPending(null),
    loginWithPassword,
    loginWithEmailCode,
    loginWithGoogle,
    verifyCode,
    resendCode,
    handleGoogleError,
    isLoggingIn,
    isGoogleLoggingIn,
    isVerifying,
    isResending,
  };
};
