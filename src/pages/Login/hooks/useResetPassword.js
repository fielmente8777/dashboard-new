import { useToast } from "../../../context/ToastContext";
import { useResendResetCodeMutation, useResetPasswordMutation } from "../../../redux/api/authApi";
import { getApiErrorMessage } from "../../../redux/api/baseApi";
import { forgetResetChallenge, rememberResetChallenge, resetChallengeFor } from "../resetChallenge";
import { useForgotPassword } from "./useForgotPassword";

const RESET_FAILED = "Could not reset your password. Please try again.";

// Sets the new password with the emailed code (gian-new). `challengeId` comes from the link the
// forgot-password step opened, or from this tab's last request for the same email.
export const useResetPassword = ({ challengeId: fromLink, onSuccess } = {}) => {
  const { showToast } = useToast();
  const [resetPasswordMutation, { isLoading }] = useResetPasswordMutation();
  const [resendResetCode, { isLoading: isResendingSame }] = useResendResetCodeMutation();
  const { sendResetEmail, isLoading: isSendingNew } = useForgotPassword();

  const challengeFor = (email) => fromLink || resetChallengeFor(email);

  const resetPassword = async ({ email, otp, password }) => {
    const challengeId = challengeFor(email);
    if (!challengeId) {
      showToast({ message: "Press \"Resend code\" to get a code for this email first.", type: "error" });
      return;
    }
    try {
      await resetPasswordMutation({ challengeId, code: otp, newPassword: password }).unwrap();
      forgetResetChallenge();
      onSuccess?.();
    } catch (error) {
      showToast({
        message: getApiErrorMessage(error, RESET_FAILED),
        type: "error",
      });
    }
  };

  // the same code request again when there is one, else a new one for this email
  const resendCode = async ({ email }) => {
    const challengeId = challengeFor(email);
    if (!challengeId) return sendResetEmail({ email });
    try {
      const answer = await resendResetCode({ challengeId }).unwrap();
      rememberResetChallenge(email, answer?.challengeId ?? challengeId);
      showToast({ message: "A new code is on its way.", type: "success" });
    } catch (error) {
      showToast({ message: getApiErrorMessage(error, "Could not send a new code."), type: "error" });
    }
  };

  return { resetPassword, resendCode, isLoading, isResending: isResendingSame || isSendingNew };
};
