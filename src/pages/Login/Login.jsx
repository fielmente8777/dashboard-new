import { useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import Notice from "../../components/ui/Notice";
import { VIEWER_UNAVAILABLE_MESSAGE } from "../../utils/viewerAccess";
import { ONBOARDING_SIGNUP_URL } from "../../config/env";
import { ROUTES } from "../../routes/paths";
import { ENDED_MESSAGE, ENDED_PARAM } from "../../utils/sessionRules";
import AuthLayout from "./components/AuthLayout";
import CodeStep from "./components/CodeStep";
import ForgotPasswordForm from "./components/ForgotPasswordForm";
import { textLinkClassName } from "./components/formStyles";
import GoogleSignInButton from "./components/GoogleSignInButton";
import LoginForm from "./components/LoginForm";
import { useForgotPassword } from "./hooks/useForgotPassword";
import { useLogin } from "./hooks/useLogin";

const Login = () => {
  const navigate = useNavigate();
  const [isForgotPassword, setIsForgotPassword] = useState(false);
  // how to sign in: "password" (default) or "code" (email only, then the emailed code);
  // /login?method=code opens on the code
  const [mode, setMode] = useState(() =>
    new URLSearchParams(window.location.search).get("method") === "code" ? "code" : "password",
  );
  // the email typed, kept when switching between the two
  const [email, setEmail] = useState("");
  // "Remember me": ticked = signed in for 15 days, not ticked = until the browser closes
  const [remember, setRemember] = useState(() => localStorage.getItem("eazotel_remember_me") === "1");
  const changeRemember = (on) => {
    setRemember(on);
    // the box comes back as it was left, on this browser
    localStorage.setItem("eazotel_remember_me", on ? "1" : "0");
  };
  // sent back here by the route guard: a view-only login whose account came back empty
  const [searchParams] = useSearchParams();
  const viewerUnavailable = searchParams.get("viewer") === "unavailable";
  // signed out because the session ran out (utils/appAuth endSession)
  const sessionEnded = searchParams.has(ENDED_PARAM);

  const {
    pending,
    cancelCode,
    loginWithPassword,
    loginWithEmailCode,
    loginWithGoogle,
    verifyCode,
    resendCode,
    handleGoogleError,
    isLoggingIn,
    isVerifying,
    isResending,
  } = useLogin();
  // Once the code is emailed, go straight to the screen where it is entered.
  const { sendResetEmail, isLoading: isSendingReset } = useForgotPassword({
    onSuccess: ({ email, challengeId }) =>
      navigate(
        `${ROUTES.RESET_PASSWORD}?email=${encodeURIComponent(email.trim())}&c=${encodeURIComponent(challengeId ?? "")}`,
      ),
  });

  // step 2 of every sign-in: the code gian-new emailed
  if (pending) {
    return (
      <AuthLayout title="Check your email" subtitle="We emailed you a sign-in code. It works for a few minutes.">
        <CodeStep
          pending={pending}
          onVerify={verifyCode}
          onResend={resendCode}
          onCancel={cancelCode}
          isVerifying={isVerifying}
          isResending={isResending}
        />
      </AuthLayout>
    );
  }

  if (isForgotPassword) {
    return (
      <AuthLayout
        title="Forgot password?"
        subtitle="Enter your email and we will send you a reset code."
      >
        <ForgotPasswordForm
          onSubmit={sendResetEmail}
          isSubmitting={isSendingReset}
          onBackToLogin={() => setIsForgotPassword(false)}
        />
        <p className="text-sm text-center text-app-text-muted">
          Already have a code?{" "}
          <Link to={ROUTES.RESET_PASSWORD} className={textLinkClassName}>
            Enter it here
          </Link>
        </p>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout
      title="Welcome back"
      subtitle="Sign in to access your account."
    >
      {viewerUnavailable && <Notice tone="warning">{VIEWER_UNAVAILABLE_MESSAGE}</Notice>}
      {sessionEnded && (
        <Notice tone="warning" role="alert">
          {ENDED_MESSAGE}
        </Notice>
      )}
      <LoginForm
        mode={mode}
        onModeChange={setMode}
        email={email}
        onEmailChange={setEmail}
        onSubmit={(credentials) => loginWithPassword({ ...credentials, remember })}
        onEmailCode={(value) => loginWithEmailCode({ email: value, remember })}
        isSubmitting={isLoggingIn}
        onForgotPassword={() => setIsForgotPassword(true)}
        remember={remember}
        onRememberChange={changeRemember}
      />

      <div className="flex items-center gap-4">
        <span className="h-px flex-1 bg-(--app-border-strong)" />
        <span className="text-xs uppercase tracking-wide text-app-text-faint">
          or
        </span>
        <span className="h-px flex-1 bg-(--app-border-strong)" />
      </div>

      <GoogleSignInButton
        onSuccess={(response) => loginWithGoogle(response, remember)}
        onError={handleGoogleError}
      />

      <p className="text-sm text-center text-app-text-muted">
        Don&apos;t have an account?{" "}
        <Link to={ONBOARDING_SIGNUP_URL} className={textLinkClassName}>
          Sign up
        </Link>
      </p>
    </AuthLayout>
  );
};

export default Login;
