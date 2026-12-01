import { Smartphone } from "lucide-react";
import Button from "../../../../components/ui/Button";
import { SIGNUP_MODE } from "../../../../hooks/useWhatsAppSignup";

// The two ways to connect WhatsApp, for the connect screens:
// - a new number (or one moved to the Cloud API), the usual Embedded Signup;
// - coexistence: the number stays on the WhatsApp Business app on the phone.
// `signup` is useWhatsAppSignup(); the second option only shows when the SDK
// signup is set up (Meta ids in env.js).
const WhatsAppSignupOptions = ({ signup, primaryClassName = "" }) => (
  <div className="mt-6 flex flex-col gap-2">
    <Button
      size="lg"
      className={`w-full ${primaryClassName}`}
      loading={signup.busy === SIGNUP_MODE.cloudApi}
      disabled={Boolean(signup.busy)}
      onClick={() => signup.start(SIGNUP_MODE.cloudApi)}
    >
      Connect WhatsApp Business
    </Button>

    {signup.coexistenceAvailable && (
      <>
        <div className="my-1 flex items-center gap-3 text-xs text-app-text-faint">
          <span className="h-px flex-1 bg-app-border" />
          or
          <span className="h-px flex-1 bg-app-border" />
        </div>
        <Button
          size="lg"
          variant="secondary"
          icon={Smartphone}
          className="w-full"
          loading={signup.busy === SIGNUP_MODE.coexistence}
          disabled={Boolean(signup.busy)}
          onClick={() => signup.start(SIGNUP_MODE.coexistence)}
        >
          Use my WhatsApp Business app number
        </Button>
        <p className="text-xs leading-relaxed text-app-text-muted">
          Keep the WhatsApp Business app on your phone and use the same number
          here too.
        </p>
      </>
    )}
  </div>
);

export default WhatsAppSignupOptions;
