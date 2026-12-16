const RELOAD_KEY = "eazotel_chunk_reload";

// After a deploy the old page chunks are gone; an open tab then fails to load them.
export const isStaleChunk = (error) =>
  /Failed to fetch dynamically imported module|Importing a module script failed|error loading dynamically imported module|Unable to preload CSS|Failed to load module script|is not a valid JavaScript MIME type|Loading (CSS )?chunk \S+ failed/i.test(
    error?.message ?? "",
  );

// reload to pick up the new build, but not again if that reload just failed too
// (then the "dashboard updated" notice with its Reload button stays on screen)
export const reloadForNewVersion = () => {
  try {
    const last = Number(sessionStorage.getItem(RELOAD_KEY));
    if (Date.now() - last < 10_000) {
      window.__ezShowUpdate?.();
      return;
    }
    sessionStorage.setItem(RELOAD_KEY, String(Date.now()));
  } catch {
    return;
  }
  window.location.reload();
};
