# ChatGPT Ads

Each hotel connects its own ChatGPT Ads account and sees its spend, clicks and conversions in the
dashboard, next to Google Ads and Meta. The dashboard only reads: ads and budgets are changed in
ChatGPT Ads Manager.

## Connecting a hotel

Only the owner or an admin of the account can connect or disconnect.

1. The hotel needs its own ad account at [ads.openai.com](https://ads.openai.com), in its registered
   business name. Country, currency and time zone can't be changed later.
2. In ChatGPT Ads Manager: **Settings → General → API Keys → Create New Key**. Read-only access is enough.
3. In the dashboard: **Integrations → ChatGPT Ads → Connect**, paste the key.
4. The last 90 days arrive in a few minutes. See them under **Insights → ChatGPT Ads**.

There is no "Sign in with OpenAI" because OpenAI's public documentation only offers a key per ad account.

Never ask a hotel to send its key by WhatsApp or email. The hotel pastes it in the dashboard itself; it is
stored encrypted and only its last 4 characters are ever shown.

## What the page shows

- Spend, clicks, conversions and cost per conversion, compared with the period before.
- Impressions, CTR, average CPC and CPM, conversion rate and ROAS.
- A daily chart, and a table of campaigns. Click a campaign for its ad groups, an ad group for its ads.

Days are in the ad account's own time zone. Conversions can take a day or two to arrive, so compare
finished weeks, not today. An ad that has never been shown is not in the table.

## When the numbers update

- Every day from 05:00 India time.
- When the page is opened and the numbers are more than 6 hours old.
- With **Sync now**, at most 12 times a day per ad account.

## When something is wrong

| What the hotel sees | What to do |
| --- | --- |
| "OpenAI did not accept this key" | Create a new key in ChatGPT Ads Manager. A key from platform.openai.com does not work. |
| "This account needs a new key" | The key was deleted or lost its access. Paste a new one; the saved numbers stay. |
| "Already connected to another business" | One ad account belongs to one property. Disconnect it in the other hotel first. |
| "Conversions are not available for this ad account" | Conversion tracking is not set up in ChatGPT Ads. Spend and clicks still work. |

Disconnecting deletes the key and the saved numbers. The hotel's ads keep running.

## Who can see it

It comes with the **Google Ads Insights** app and the Google Ads area of team members and view-only logins.

## For developers

- Page: `src/pages/ChatGptAds`. Card, key form and panel: `src/pages/AppIntegration/ChatGptAdsIntegration.jsx`.
- Backend: gian-new, `src/modules/chatgpt-ads` (its README has the rules, collections and error codes).
- Tests: `npm run test:chatgpt-ads`.

To go live: set `CHATGPT_ADS_KEY_SECRET` on the gian-new server (32 or more random characters), deploy
gian-new, then the dashboard. Then connect one real account and compare a finished week with ChatGPT Ads
Manager before offering it to hotels.
