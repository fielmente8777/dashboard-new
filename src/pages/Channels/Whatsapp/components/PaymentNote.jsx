const BILLING_URL = "https://business.facebook.com/latest/whatsapp_manager/overview";

// Without a payment method in Meta, WhatsApp refuses every message a business sends
// first, and nothing here shows it until a lead's chat says "Not delivered".
const PaymentNote = () => (
  <p className="text-xs text-app-text-muted">
    WhatsApp also needs a payment method on your number.{" "}
    <a
      href={BILLING_URL}
      target="_blank"
      rel="noreferrer"
      className="font-medium text-blue-600 hover:underline dark:text-blue-300"
    >
      Check it in Meta&apos;s WhatsApp Manager
    </a>
    : if it says &ldquo;Missing valid payment method&rdquo;, add one, or messages are not delivered.
  </p>
);

export default PaymentNote;
