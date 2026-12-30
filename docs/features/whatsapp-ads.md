# WhatsApp ads

**Meta insights → Ads → WhatsApp ads**. A hotel makes a Facebook and Instagram ad that opens a chat with its own WhatsApp number, and switches it on or off.

Only owners and admins see it, and only on accounts that have the feature. Everyone else sees the Ads tab as before.

## New WhatsApp ad

1. **Ad:** picture, text and headline, with a preview.
2. **Chat:** the WhatsApp number, the greeting, and the guest's first message.
3. **People:** cities, states or countries, and ages. With one city, also the distance around it.
4. **Budget:** the ad account that pays, a name, the daily budget and how long it runs.
5. **Review:** everything on one page. **Create ad (paused)** makes it at Meta.

A new ad spends nothing until someone switches it on in the list. The question before that says how much it will spend a day and for how long.

## The list

- **On:** switches the ad on or pauses it.
- **Status:** Meta's own, with the reason when an ad is rejected.
- **Runs:** the end date. It is counted from the moment the ad is switched on.
- The name opens the campaign in Meta Ads Manager.

## When it can't be used yet

- **"No ad account is ready":** the message says why. Usually Facebook has to be connected again with "Manage ads" allowed, or the page has never advertised, so its first ad is run from Ads Manager.
- **"No WhatsApp number is connected":** connect one in Settings → WhatsApp.

## In the code

| | |
|---|---|
| Card and list | `src/pages/Meta/components/ads/WhatsAppAdsCard.jsx` |
| Form | `CreateWhatsAppAdDialog.jsx`, rules in `whatsAppAdForm.js` next to it |
| API | `src/redux/api/metaAdsApi.js` → gian `/api/v1/meta-ads` |
| Tests | `npm run test:meta-ads` |
| Preview without Meta | `npm run dev`, then `/dev/whatsapp-ad-preview.html` |

Budgets are shown in the ad account's currency, never converted, because that is what Meta charges.
