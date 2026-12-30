# Guest messages on WhatsApp

Messages a hotel's guests get by themselves around their stay, from the hotel's own WhatsApp number.

| Message | When | Who |
| --- | --- | --- |
| Booking confirmation | Within 10 minutes of a new booking; at night it waits until 9 am | New bookings made after it was switched on |
| Before arrival | The day before check-in, from 10 am | Guests not checked in yet. Not when they booked less than 6 hours ago: the confirmation says it all |
| Thank you and review | The day after check-out, from 11 am | Only guests marked as checked in or checked out |

Never for a cancelled booking or one whose payment was not finished, and each message once per booking.
Nothing goes out between 9 pm and 9 am. Bookings are the ones in Eazotel: the booking engine, the
reservation desk and leads turned into bookings.

## Where

Settings → WhatsApp → **Guest messages** (in the menu only while the server has it switched on).

## Settings

- A switch for each message. All are off at first.
- **Check-in time:** part of the message before arrival, so that one can't be switched on without it. It
  starts from the booking engine's check-in time.
- **Time zone of the property:** all times are in it. The first time the page proposes the time zone of
  the computer; check it when you set up a hotel in another country.
- **Review link:** the hotel's Google or Tripadvisor review page, the button under the thank you. Without
  it the guest is asked to reply.

## Good to know

- Meta approves each message once per hotel. This happens by itself; the page shows where it stands.
- Every message is paid from the hotel's WhatsApp credits. Without credits nothing is sent; it goes after
  a recharge if it is still the right time.
- The hotel's WhatsApp number needs a payment method at Meta.
- Meta asks hotels to write only to guests who agreed to it. The page says so.
- "Last messages" shows the last ten with the reason when one was not sent.
- The texts are in English.

## For developers

- Backend: gian, `src/services/guestMessages/`. `GET` and `PUT /api/v1/whatsapp/guest-messages?hid=`.
- Switches in Render: `GUEST_MESSAGES=true` turns it on, `GUEST_MESSAGES_ONLY_NDID=ndid1,ndid2` limits it
  to those accounts for a trial. Without the first one there is no page and nothing is sent.
- Collections: `guest_messages` (settings per property) and `guest_message_sends` (one row per message,
  kept 400 days; booking number only, no guest data).
- Dashboard: `src/pages/Channels/Whatsapp/components/GuestMessages.jsx`.
