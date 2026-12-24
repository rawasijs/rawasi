/** A page whose file did not arrive: the connection dropped, or a release replaced the file. */
export class PageLoadError extends Error {
  constructor(cause: unknown) {
    super('The page did not load', { cause });
    this.name = 'PageLoadError';
  }
}

/** Fetches a page's chunk; every browser says it did not arrive in words of its own. */
export async function loadPage<T>(load: () => Promise<T>): Promise<T> {
  try {
    return await load();
  } catch (cause) {
    throw new PageLoadError(cause);
  }
}

const KEY = 'app.reloadedAt';
/** A page that still fails after being loaded again is not loaded again by itself for this long. */
const AGAIN_AFTER = 5 * 60_000;

/**
 * Loads the app again, once: a tab left open across a release then gets the new files. False when
 * it was just tried, or when the app cannot be reached: the browser would leave the person on its
 * own «no connection» page instead of ours.
 */
export async function reloadOnce(now = Date.now()): Promise<boolean> {
  try {
    if (now - Number(sessionStorage.getItem(KEY)) < AGAIN_AFTER) return false;
    const app = await fetch(import.meta.env.BASE_URL, {
      cache: 'no-store',
      signal: AbortSignal.timeout(5000),
    });
    if (!app.ok) return false;
    sessionStorage.setItem(KEY, String(now));
    location.reload();
    return true;
  } catch {
    // Not reached, or nowhere to remember that it was tried.
    return false;
  }
}
