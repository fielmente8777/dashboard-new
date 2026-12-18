import { z } from "zod";

const email = z
  .string()
  .trim()
  .min(1, "Email is required")
  .email("Enter a valid email address");

// A view-only Login ID (e.g. spectra.northwellness) has no "@": it signs in
// through gian-new instead of the email sign-in (see useLogin, utils/viewerRules.js).
import { VIEWER_LOGIN_ID } from "../utils/viewerRules";
export { VIEWER_LOGIN_ID };

export const loginSchema = z.object({
  email: z
    .string()
    .trim()
    .min(1, "Email or Login ID is required")
    .refine(
      (value) => VIEWER_LOGIN_ID.test(value) || z.string().email().safeParse(value).success,
      "Enter a valid email address or Login ID",
    ),
  password: z.string().min(1, "Password is required"),
});

export const forgotPasswordSchema = z.object({ email });

// "Email code" sign-in: an email only (a view-only Login ID has no mailbox)
export const codeLoginSchema = z.object({ email });

export const OTP_LENGTH = 6;

// Shown as a live checklist under the new password field.
export const PASSWORD_RULES = [
  { label: "At least 8 characters", test: (value) => value.length >= 8 },
  { label: "One letter", test: (value) => /[A-Za-z]/.test(value) },
  { label: "One number", test: (value) => /\d/.test(value) },
];

export const resetPasswordSchema = z
  .object({
    email,
    otp: z
      .string()
      .regex(new RegExp(`^\\d{${OTP_LENGTH}}$`), `Enter the ${OTP_LENGTH}-digit code`),
    password: z
      .string()
      .min(8, "Password must be at least 8 characters")
      .regex(/[A-Za-z]/, "Password must contain a letter")
      .regex(/\d/, "Password must contain a number"),
    confirmPassword: z.string().min(1, "Please confirm your password"),
  })
  .refine((values) => values.password === values.confirmPassword, {
    message: "Passwords do not match",
    path: ["confirmPassword"],
  });
