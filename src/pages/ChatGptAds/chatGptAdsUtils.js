// Pure helpers of the ChatGPT Ads page and its Integrations card (tested in chatGptAdsUtils.test.js).

// a sync takes a minute or two; after this long the server's worker isn't running, so stop waiting
const GIVE_UP_MS = 15 * 60_000;

// a sync of this account is waiting or working
export const isSyncing = (account, now = Date.now()) =>
  ["queued", "running"].includes(account?.lastSync?.status) &&
  now - new Date(account.lastSync.at).getTime() < GIVE_UP_MS;

export const isAnySyncing = (status, now) => Boolean(status?.accounts?.some((a) => isSyncing(a, now)));

// what the numbers are for: the ad group, else the campaign, else the whole account
export const reportTarget = ({ campaign, adGroup }) => {
  if (adGroup) return { level: "adgroup", entityId: adGroup.id };
  if (campaign) return { level: "campaign", entityId: campaign.id };
  return { level: "account" };
};

// A property may have more than one ad account, so a check's id holds the account's.
// The checks on the app's own page and the worst one on its card, like the other integrations.
export const chatGptAdsChecks = (status, now = Date.now()) =>
  (status?.accounts || []).flatMap((account) => {
    const name = account.name || account.accountId;
    const checks = [
      account.status === "broken"
        ? { id: `key ${account.accountId}`, label: `${name}: key`, status: "error", detail: account.problem || "OpenAI no longer accepts this key. Paste a new one." }
        : { id: `key ${account.accountId}`, label: `${name}: key`, status: "ok", detail: `OpenAI accepts the key ending in ${account.keyHint}.` },
    ];
    const sync = { id: `sync ${account.accountId}`, label: `${name}: last sync` };
    if (isSyncing(account, now)) checks.push({ ...sync, status: "info", detail: "Getting the numbers from ChatGPT Ads now." });
    // a refused key already says why nothing syncs
    else if (account.status !== "broken" && account.lastSync?.status === "failed")
      checks.push({ ...sync, status: "warn", detail: account.lastSync.error || "The last sync failed. It is tried again every day." });
    else if (!account.lastSyncedAt) checks.push({ ...sync, status: "warn", detail: "Not synced yet." });
    else if (account.status !== "broken") {
      const old = now - new Date(account.lastSyncedAt).getTime() > 3 * 86_400_000;
      checks.push({
        ...sync,
        status: old ? "warn" : "ok",
        detail: old ? "The numbers are more than 3 days old. Sync again." : "Updated every day, and when you open the page.",
      });
    }
    return checks;
  });
