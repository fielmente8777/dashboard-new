# WhatsApp credits

**Settings → WhatsApp → Credits** (`/dashboard/client/:hid/settings/whatsapp/credits`). A hotel pays Eazotel in
advance for its WhatsApp messages. This page shows what is left, what the month cost, and adds credits.

## On the page

- **Overview:** credits left, recharged and used, the free service messages of the month, and the price per type.
- **Add credits:** pays with Razorpay; the credits are there at once.
- **Automatic recharge:** the hotel approves once in its UPI app, and its credits are recharged before they run
  out. Shown only while it is switched on at the server.
- **Statement:** the month's bill per day and type, with a download.
- **Transactions:** every recharge; automatic ones say so.

## Automatic recharge

- **Set up:** how much each time (₹500 to ₹15,000), at what credits (₹100 to ₹20,000), and the most in a month.
  "Approve in UPI app" opens Razorpay's window: a QR code on a computer, the UPI app on a phone. ₹1 is taken
  and added to the credits.
- **On:** shows the rules, how much of this month's limit is used, and a payment that is on its way. The money
  arrives 1 to 1½ days after it was requested, because the bank has to announce it a day before.
- **Change** needs a new approval; the old one is taken back. **Turn off** stops it at once.
- **Stopped:** when two payments failed or the approval was cancelled in the UPI app, the card says why and offers
  "Set up again". The hotel is also told by bell, app and email.

## Warnings

When credits run low or are used up, the hotel gets a dashboard notification that opens this page, and an app
push, email and WhatsApp. Each person can mute "WhatsApp credits running low" and "WhatsApp credits recharged"
in Notifications → Settings. The levels are described in the backend's page "Low WhatsApp credit warning".

## In the code

| | |
|---|---|
| Page | `src/pages/Channels/Whatsapp/components/WhatsAppCredits/WhatsAppCreditsCard.jsx` |
| Automatic recharge | `AutoRecharge.jsx` next to it |
| API | `src/redux/api/whatsappBusinessApi.js`, `src/redux/api/whatsappAutoRechargeApi.js` → gian `/api/v1/whatsapp/billing` |
| Notification types | `whatsapp.credits.low`, `whatsapp.credits.recharged` in `src/components/Notifications/notificationKinds.js` |

Amounts of automatic recharge are always in rupees, because UPI and the credits are, even when the dashboard
shows prices in another currency.
