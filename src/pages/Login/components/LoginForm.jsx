import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { KeyRound, Mail } from "lucide-react";
import Loader from "../../../components/Loader";
import { codeLoginSchema, loginSchema } from "../../../schema/authSchema";
import FormField from "./FormField";
import {
  inputClassName,
  primaryButtonClassName,
  textLinkClassName,
} from "./formStyles";
import PasswordInput from "./PasswordInput";

// The sign-in form, two ways in, picked with the switch at the top:
//   "password"   (default) email or Login ID + password -> signed in at once
//   "code"       email only -> "Send code" -> the 6-digit code screen (CodeStep)
// The email typed stays when switching (`email` / onEmailChange, owned by the page).
// `remember` / onRememberChange: the "Remember me" box, owned by the page so Google sign-in
// follows it too (see useLogin).

const LOGIN_MODES = [
  { id: "password", label: "Password", icon: KeyRound },
  { id: "code", label: "Email code", icon: Mail },
];

const ModeSwitch = ({ mode, onChange, disabled }) => (
  <div
    role="tablist"
    aria-label="How do you want to sign in?"
    className="grid grid-cols-2 gap-1 rounded-xl bg-app-surface-secondary p-1"
  >
    {LOGIN_MODES.map(({ id, label, icon: Icon }) => {
      const active = mode === id;
      return (
        <button
          key={id}
          type="button"
          role="tab"
          aria-selected={active}
          disabled={disabled}
          onClick={() => onChange(id)}
          className={`flex h-10 items-center justify-center gap-2 rounded-lg text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ternary ${
            active
              ? "bg-app-surface text-app-text shadow-sm ring-1 ring-inset ring-(--app-border)"
              : "text-app-text-muted hover:text-app-text"
          }`}
        >
          <Icon className="size-4" aria-hidden="true" />
          {label}
        </button>
      );
    })}
  </div>
);

const RememberMe = ({ remember, onRememberChange }) => (
  <label htmlFor="remember" className="flex items-center gap-2 text-sm text-app-text-muted cursor-pointer">
    <input
      type="checkbox"
      id="remember"
      className="size-4 accent-ternary"
      checked={remember}
      onChange={(e) => onRememberChange(e.target.checked)}
    />
    Remember me
  </label>
);

// email + password (also a view-only Login ID such as spectra.northwellness)
const PasswordForm = ({ email, onEmailChange, onSubmit, isSubmitting, onForgotPassword, remember, onRememberChange }) => {
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(loginSchema),
    defaultValues: { email, password: "" },
  });

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-5">
      <FormField label="Email or Login ID" htmlFor="email" error={errors.email?.message}>
        <input
          id="email"
          // text, not email: a view-only Login ID (spectra.northwellness) has no "@"
          type="text"
          inputMode="email"
          autoCapitalize="none"
          spellCheck={false}
          autoComplete="username"
          placeholder="you@hotel.com"
          aria-invalid={Boolean(errors.email)}
          className={inputClassName}
          {...register("email", { onChange: (e) => onEmailChange(e.target.value) })}
        />
      </FormField>

      <FormField label="Password" htmlFor="password" error={errors.password?.message}>
        <PasswordInput
          id="password"
          autoComplete="current-password"
          placeholder="Enter your password"
          aria-invalid={Boolean(errors.password)}
          {...register("password")}
        />
      </FormField>

      <div className="flex justify-between items-center">
        <RememberMe remember={remember} onRememberChange={onRememberChange} />
        <button type="button" onClick={onForgotPassword} className={`text-sm ${textLinkClassName}`}>
          Forgot password?
        </button>
      </div>

      <button type="submit" disabled={isSubmitting} className={primaryButtonClassName}>
        {isSubmitting ? "Signing in..." : "Sign in"}
        {isSubmitting ? <Loader size={18} color="white" /> : <SignInIcon />}
      </button>
    </form>
  );
};

// email only: gian-new emails a 6-digit code
const CodeForm = ({ email, onEmailChange, onSubmit, isSubmitting, remember, onRememberChange }) => {
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(codeLoginSchema),
    defaultValues: { email: email.includes("@") ? email : "" },
  });

  return (
    <form onSubmit={handleSubmit(({ email: value }) => onSubmit(value))} noValidate className="space-y-5">
      <FormField label="Email" htmlFor="code-email" error={errors.email?.message}>
        <input
          id="code-email"
          type="email"
          inputMode="email"
          autoCapitalize="none"
          spellCheck={false}
          autoComplete="email"
          placeholder="you@hotel.com"
          aria-invalid={Boolean(errors.email)}
          className={inputClassName}
          {...register("email", { onChange: (e) => onEmailChange(e.target.value) })}
        />
      </FormField>

      <p className="text-sm text-app-text-muted">
        We&apos;ll email you a 6-digit code. No password needed.
      </p>

      <RememberMe remember={remember} onRememberChange={onRememberChange} />

      <button type="submit" disabled={isSubmitting} className={primaryButtonClassName}>
        {isSubmitting ? "Sending code..." : "Send code"}
        {isSubmitting ? <Loader size={18} color="white" /> : <Mail className="size-[18px]" aria-hidden="true" />}
      </button>
    </form>
  );
};

const LoginForm = ({
  mode,
  onModeChange,
  email,
  onEmailChange,
  onSubmit,
  onEmailCode,
  isSubmitting,
  onForgotPassword,
  remember,
  onRememberChange,
}) => (
  <div className="space-y-6">
    <ModeSwitch mode={mode} onChange={onModeChange} disabled={isSubmitting} />
    {mode === "code" ? (
      <CodeForm
        email={email}
        onEmailChange={onEmailChange}
        onSubmit={onEmailCode}
        isSubmitting={isSubmitting}
        remember={remember}
        onRememberChange={onRememberChange}
      />
    ) : (
      <PasswordForm
        email={email}
        onEmailChange={onEmailChange}
        onSubmit={onSubmit}
        isSubmitting={isSubmitting}
        onForgotPassword={onForgotPassword}
        remember={remember}
        onRememberChange={onRememberChange}
      />
    )}
  </div>
);

export default LoginForm;

const SignInIcon = () => {
  return (
    <svg
      width="18"
      height="19"
      viewBox="0 0 18 19"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      <path
        d="M9 18.5V16.5H16V2.5H9V0.5H16C16.55 0.5 17.0208 0.695833 17.4125 1.0875C17.8042 1.47917 18 1.95 18 2.5V16.5C18 17.05 17.8042 17.5208 17.4125 17.9125C17.0208 18.3042 16.55 18.5 16 18.5H9ZM7 14.5L5.625 13.05L8.175 10.5H0V8.5H8.175L5.625 5.95L7 4.5L12 9.5L7 14.5Z"
        fill="white"
      />
    </svg>
  );
};
