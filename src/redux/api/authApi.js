import { baseApi } from "./baseApi";

// Signing in, dashboard v3: gian-new only (`service: "app"`), always two steps.
//   step 1  email + password, Google, or "email me a code"  -> { challengeId, sentTo, expiresAt, resendAfterSeconds, isNewAccount }
//   step 2  the 6-digit code from the email                 -> { accessToken, expiresAt, user, ... } + the ez_rt refresh cookie
// gian-new answers { success, data } or { success: false, error: { code, message } }.
const data = (response) => response?.data ?? null;
const app = { service: "app", skipAuth: true };

export const authApi = baseApi.injectEndpoints({
  endpoints: (build) => ({
    // step 1, email + password. A wrong password is refused here (401 INVALID_CREDENTIALS).
    startPasswordLogin: build.mutation({
      query: ({ email, password }) => ({
        url: "/api/v1/auth/login",
        method: "POST",
        body: { email, password },
      }),
      transformResponse: data,
      extraOptions: app,
    }),

    // step 1, Google: `idToken` is the `credential` the Google button returns. A new email makes
    // a new account once the code is right (isNewAccount: true).
    startGoogleLogin: build.mutation({
      query: (idToken) => ({
        url: "/api/v1/auth/google",
        method: "POST",
        body: { idToken },
      }),
      transformResponse: data,
      extraOptions: app,
    }),

    // step 1 without a password. The same answer whether or not the email has an account.
    requestLoginCode: build.mutation({
      query: ({ email }) => ({
        url: "/api/v1/auth/otp/request",
        method: "POST",
        body: { email },
      }),
      transformResponse: data,
      extraOptions: app,
    }),

    // step 2: the session. The refresh token comes back as gian-new's httpOnly cookie.
    verifyLoginCode: build.mutation({
      query: ({ challengeId, code }) => ({
        url: "/api/v1/auth/otp/verify",
        method: "POST",
        body: { challengeId, code },
      }),
      transformResponse: data,
      extraOptions: app,
    }),

    resendLoginCode: build.mutation({
      query: ({ challengeId }) => ({
        url: "/api/v1/auth/otp/resend",
        method: "POST",
        body: { challengeId },
      }),
      transformResponse: data,
      extraOptions: app,
    }),

    // Forgot password: emails a reset code -> { challengeId, sentTo, expiresAt, resendAfterSeconds }
    forgotPassword: build.mutation({
      query: ({ email }) => ({
        url: "/api/v1/auth/password/forgot",
        method: "POST",
        body: { email },
      }),
      transformResponse: data,
      extraOptions: app,
    }),

    resendResetCode: build.mutation({
      query: ({ challengeId }) => ({
        url: "/api/v1/auth/password/forgot/resend",
        method: "POST",
        body: { challengeId },
      }),
      transformResponse: data,
      extraOptions: app,
    }),

    // 204: every device is signed out; the person signs in with the new password
    resetPassword: build.mutation({
      query: ({ challengeId, code, newPassword }) => ({
        url: "/api/v1/auth/password/reset",
        method: "POST",
        body: { challengeId, code, newPassword },
      }),
      extraOptions: app,
    }),

    // A view-only login (Login ID such as spectra.northwellness, no mailbox), on gian-new.
    // -> { token, expiresAt, viewer: { loginId, name, hotelName } }
    viewerLogin: build.mutation({
      query: ({ loginId, password }) => ({
        url: "/api/v1/viewer/login",
        method: "POST",
        body: { loginId, password },
      }),
      transformResponse: data,
      extraOptions: app,
    }),
  }),
});

export const {
  useStartPasswordLoginMutation,
  useStartGoogleLoginMutation,
  useRequestLoginCodeMutation,
  useVerifyLoginCodeMutation,
  useResendLoginCodeMutation,
  useForgotPasswordMutation,
  useResendResetCodeMutation,
  useResetPasswordMutation,
  useViewerLoginMutation,
} = authApi;
