# Meta Pixel and CRM events (screen)

Meta insights › **Pixel and CRM**. A hotel attaches its Meta Pixel, puts it on its website, and chooses whether Eazotel tells Meta which ad leads were qualified and booked. What is sent and when is described in the backend's page of the same name (`gian/docs/features/meta-pixel-and-crm.md`).

| Question | Answer |
| --- | --- |
| **What** | One tab with the Pixel ID, its access token, a test button, two switches and the last 30 days' counts. |
| **Why** | The Pixel ID could only be saved inside the website editor, and nothing told Meta which leads booked. |
| **Who** | Owners and admins of accounts named in gian's `META_SIGNALS_NDIDS`. Nobody else sees the tab. |
| **When** | The hotel sets it up once. Changes work from the moment they are saved. |
| **Where** | `src/pages/Meta/components/pixel`, `src/redux/api/metaSignalsApi.js`. |
| **How** | Settings are saved in gian. "Add to my Eazotel website" saves the same Pixel ID in the website's profile (`tracking.pixel`), the field the website editor already had. |

## Good to know

- The access token is never shown again after saving, only its last four characters.
- Changing the Pixel removes the old token and switches form leads off. The screen asks first.
- A website made elsewhere gets the code to copy. For visitors from Europe it must load only after they accept cookies.
- The tab also works before a Facebook page is connected.

## Checks

- `npm run test:meta-pixel`
- `npm run dev`, then `/dev/pixel-preview.html` (`?new=1`, `?problem=1`, `?theme=dark`): the real screen with made-up answers.
