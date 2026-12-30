# Weekly lead summary: settings page

**Reports → Weekly lead summary** (`/dashboard/client/:hid/reports?tab=weekly`). Every Monday morning a
hotel gets last week's leads, and the ones still waiting for a call, a note or a follow-up, by email,
WhatsApp, the bell and the mobile app. This page decides if and to whom. What the summary holds and how
it is sent is described in the backend's page "Weekly lead summary".

## On the page

- **The main switch** turns the whole summary on or off for this location.
- **Email, WhatsApp, Dashboard bell and mobile app** each have their own switch.
- **Email to / WhatsApp to**: up to 10 addresses and 5 numbers. An empty list means the people who get
  the lead alerts (shown under the box).
- **Preview** shows last week's email as it would go out now.
- **Email me this** sends that preview to the signed-in person only, once in two minutes.

Each person can mute "Weekly lead summary" for the bell and for push in Notifications → Settings.

## In the code

| | |
|---|---|
| Page | `src/pages/Reports/components/WeeklySummarySettings.jsx` |
| API | `src/redux/api/weeklySummaryApi.js` → gian `/api/v1/weekly-summary` |
| Notification type | `lead.weekly_summary` in `src/components/Notifications/notificationKinds.js` |

The preview is shown in a sandboxed frame without scripts, because it holds names that guests typed.
