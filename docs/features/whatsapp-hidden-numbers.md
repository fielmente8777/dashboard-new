# WhatsApp guests who hide their phone number

WhatsApp guests can use a username instead of showing their phone number. Meta then doesn't give
the hotel the number, only an id for that guest.

## What the hotel sees

- **Chat (Conversations → WhatsApp):** the guest's name or @username, and "Number hidden on
  WhatsApp" in place of the number. The team, automatic replies and the AI agent answer as usual.
  The search finds the @username.
- **Lead:** made as for every new WhatsApp guest, with "Number hidden on WhatsApp" as its phone.
  The WhatsApp button opens the chat. There is no Call button.
- **When WhatsApp shares the number later**, the chat and the lead show it by themselves.

## What isn't possible

- Calling the guest, or sending them a campaign: both need a number.
- Starting a new chat with them from another WhatsApp number of the hotel's group: the id works only
  for the business it was given to.

There are no settings.

## For developers

- Backend: gian. The rules are in `src/utils/whatsappGuest.ts`; the chat keeps Meta's id in
  `waUserId` and the username in `waUsername`. Its `phone` then holds a placeholder without digits,
  which the dashboard sends back as it is.
- Dashboard: `src/utils/hiddenNumber.js`. Show a chat's number with `chatNumber()` and its name with
  `chatName()`; never print or dial `conversation.phone` directly.
- Meta's documentation: https://developers.facebook.com/documentation/business-messaging/whatsapp/business-scoped-user-ids
