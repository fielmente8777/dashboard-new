// One browser holds one open client account: the sign-in lives in localStorage, which every tab shares.
// These two rules keep what a tab shows, and what is typed into it, with the client it belongs to.

// A `storage` event only reaches the other tabs. True when one of them opened a different client.
export const openedElsewhere = (event, ndid) => event.key === "ndid" && Boolean(event.newValue && ndid) && event.newValue !== ndid;

// The page is drawn again (a new `key`) when the client or property changes, so an unsaved form never
// carries over. The first account that loads doesn't count: the page is only just being drawn.
export const nextPageView = (view, { ndid, hid }) => {
  const account = ndid && hid ? `${ndid}:${hid}` : null;
  if (!account || account === view.account) return view;
  return { account, key: view.account ? view.key + 1 : view.key };
};
