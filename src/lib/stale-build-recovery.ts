const RELOAD_KEY = "stl-error-reload-at";
const RELOAD_WINDOW_MS = 30_000;

/**
 * After a deploy, tabs opened on the previous build request chunks that no
 * longer exist. A single hard reload picks up the new build; the timestamp
 * guard stops a genuine render bug from looping forever.
 */
export function reloadOnceForStaleBuild(): boolean {
  if (typeof window === "undefined") return false;
  try {
    const last = Number(window.sessionStorage.getItem(RELOAD_KEY) ?? 0);
    if (Date.now() - last < RELOAD_WINDOW_MS) return false;
    window.sessionStorage.setItem(RELOAD_KEY, String(Date.now()));
  } catch {
    return false;
  }
  window.location.reload();
  return true;
}
