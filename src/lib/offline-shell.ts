const WORKER_URL = "/sw.js";

/**
 * Installs the offline shell, which readers only need once they have a saved book. In development
 * it instead removes any worker left by a production build on the same origin, so HMR is untouched.
 */
export async function syncOfflineShell(hasSavedBook: boolean): Promise<void> {
  if (!("serviceWorker" in navigator)) return;
  try {
    if (!import.meta.env.PROD) {
      const registrations = await navigator.serviceWorker.getRegistrations();
      await Promise.all(
        registrations.filter((r) => r.active?.scriptURL.endsWith(WORKER_URL)).map((r) => r.unregister()),
      );
    } else if (hasSavedBook) {
      await navigator.serviceWorker.register(WORKER_URL);
    }
  } catch {
    /* Saved books still open in this tab without the shell. */
  }
}
