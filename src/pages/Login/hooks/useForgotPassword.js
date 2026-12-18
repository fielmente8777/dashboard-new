import { useToast } from "../../../context/ToastContext";
import { useForgotPasswordMutation } from "../../../redux/api/authApi";
import { getApiErrorMessage } from "../../../redux/api/baseApi";
import { rememberResetChallenge } from "../resetChallenge";

const RESET_FAILED = "There was an error sending the email. Please try again.";

// Emails a reset code (gian-new). onSuccess gets { email, challengeId }.
export const useForgotPassword = ({ onSuccess } = {}) => {
  const { showToast } = useToast();
  const [forgotPassword, { isLoading }] = useForgotPasswordMutation();

  const sendResetEmail = async (values) => {
    try {
      const answer = await forgotPassword({ email: values.email.trim() }).unwrap();
      rememberResetChallenge(values.email, answer?.challengeId);
      showToast({
        message: "If this email has an account, a reset code is on its way.",
        type: "success",
      });
      onSuccess?.({ ...values, challengeId: answer?.challengeId ?? null });
      return answer;
    } catch (error) {
      showToast({
        message: getApiErrorMessage(error, RESET_FAILED),
        type: "error",
      });
      return null;
    }
  };

  return { sendResetEmail, isLoading };
};
