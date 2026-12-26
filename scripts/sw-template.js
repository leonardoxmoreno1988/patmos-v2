// Offline shell for the reader. Built into dist/client/sw.js by src/lib/offline-shell-build.ts.
// It stores the app's code, styles, fonts and one empty page. Verse text and study notes live only
// in IndexedDB (src/lib/offline-books.ts); no chapter page or API response is ever cached here.
const VERSION = "__VERSION__";
const PRECACHE = __PRECACHE__;

const SHELL_PREFIX = "patmos-shell-";
const SHELL_CACHE = SHELL_PREFIX + VERSION;
const FONT_CACHE = "patmos-fonts-v1";
const SHELL_URL = "/offline-shell";
/** The header wordmark: unhashed, so it is served network-first. */
const LOGO_URL = "/logo-patmos.svg";
const READER_PATH = /^\/(?:leer|en\/read)\/[^/]+\/\d+\/?$/;
const NAVIGATION_TIMEOUT_MS = 3500;

/** Best effort: the fonts loaded before this worker existed, so store the Latin files now. */
async function precacheFonts(html) {
  const href = html.match(/href="(https:\/\/fonts\.googleapis\.com\/css2[^"]+)"/)?.[1]?.replaceAll("&amp;", "&");
  if (!href) return;
  const cache = await caches.open(FONT_CACHE);
  const response = await fetch(href);
  if (!response.ok) return;
  const css = await response.clone().text();
  await cache.put(href, response);
  const files = [...css.matchAll(/\/\* latin \*\/[^}]*?url\((https:[^)]+)\)/g)].map((m) => m[1]);
  await cache.addAll([...new Set(files)]);
}

async function precache() {
  const cache = await caches.open(SHELL_CACHE);
  const shell = await fetch(SHELL_URL, { cache: "reload" });
  if (!shell.ok || shell.redirected) throw new Error("Offline shell unavailable");
  // Mid-deploy, the page could come from a different build than this worker: then don't install.
  const html = await shell.clone().text();
  const referenced = html.match(/\/assets\/[^"'\\\s)?]+\.(?:js|css)/g) ?? [];
  if (referenced.some((url) => !PRECACHE.includes(url))) throw new Error("Offline shell is from another build");
  await cache.addAll([...PRECACHE, LOGO_URL]);
  await cache.put(SHELL_URL, shell);
  await precacheFonts(html).catch(() => {});
}

self.addEventListener("install", (event) => {
  event.waitUntil(precache().then(() => self.skipWaiting()));
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(keys.filter((k) => k.startsWith(SHELL_PREFIX) && k !== SHELL_CACHE).map((k) => caches.delete(k))),
      )
      .then(() => self.clients.claim()),
  );
});

/** The live page; the stored shell if the network fails or is too slow. */
async function readerNavigation(request) {
  const shell = await caches.match(SHELL_URL, { cacheName: SHELL_CACHE });
  const network = fetch(request);
  if (!shell) return network;
  let timer;
  const timeout = new Promise((resolve) => {
    timer = setTimeout(() => resolve(shell), NAVIGATION_TIMEOUT_MS);
  });
  try {
    return await Promise.race([network, timeout]);
  } catch {
    return shell;
  } finally {
    clearTimeout(timer);
  }
}

async function cacheFirst(request, cacheName) {
  const cache = await caches.open(cacheName);
  const cached = await cache.match(request, { ignoreVary: true });
  if (cached) return cached;
  const response = await fetch(request);
  // Never store an HTML error page under an asset's address.
  if (response.ok && !response.headers.get("content-type")?.includes("text/html")) {
    void cache.put(request, response.clone()).catch(() => {});
  }
  return response;
}

async function networkFirst(request, cacheName) {
  const cache = await caches.open(cacheName);
  try {
    const response = await fetch(request);
    if (response.ok || response.type === "opaque") void cache.put(request, response.clone()).catch(() => {});
    return response;
  } catch (error) {
    const cached = await cache.match(request, { ignoreVary: true });
    if (cached) return cached;
    throw error;
  }
}

// Anything not matched below (other pages, server functions, /api, Supabase, auth, every non-GET)
// goes to the network as if there were no worker.
self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  const sameOrigin = url.origin === self.location.origin;

  if (request.mode === "navigate") {
    if (sameOrigin && READER_PATH.test(url.pathname)) event.respondWith(readerNavigation(request));
    return;
  }
  if (sameOrigin && url.pathname === LOGO_URL) {
    event.respondWith(networkFirst(request, SHELL_CACHE));
  } else if (sameOrigin && url.pathname.startsWith("/assets/")) {
    event.respondWith(cacheFirst(request, SHELL_CACHE));
  } else if (url.origin === "https://fonts.gstatic.com") {
    event.respondWith(cacheFirst(request, FONT_CACHE));
  } else if (url.origin === "https://fonts.googleapis.com") {
    event.respondWith(networkFirst(request, FONT_CACHE));
  }
});
