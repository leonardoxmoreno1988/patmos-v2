import { SITE_URL } from "@/lib/seo";

const UMAMI_SRC = "https://cloud.umami.is/script.js";
const UMAMI_WEBSITE_ID = "bdfd0465-45a8-47d8-8cc0-076ed1c98361";
// Umami reads this same key, so setting it also stops its built-in click tracking.
const DISABLED_KEY = "umami.disabled";
const PRODUCTION_HOST = new URL(SITE_URL).hostname;

type UmamiTracker = { track: (event: string, data?: Record<string, unknown>) => void };

const readDisabled = (): boolean => {
  try {
    return localStorage.getItem(DISABLED_KEY) === "1";
  } catch {
    return false;
  }
};

const writeDisabled = (disabled: boolean) => {
  try {
    if (disabled) localStorage.setItem(DISABLED_KEY, "1");
    else localStorage.removeItem(DISABLED_KEY);
  } catch {
    // Storage can be blocked (private mode, strict settings); tracking then stays on for this visit.
  }
};

/**
 * `?umami=off` opts this browser out of analytics, `?umami=on` opts back in. Runs on any page;
 * the flag is stored in localStorage so it persists across visits.
 */
export function applyUmamiQueryOverride(): void {
  const value = new URLSearchParams(window.location.search).get("umami");
  if (value === "off") {
    writeDisabled(true);
    console.info("[analytics] Umami desactivado en este navegador (?umami=on para reactivar).");
  } else if (value === "on") {
    writeDisabled(false);
    console.info("[analytics] Umami reactivado en este navegador.");
  }
}

/** True only on the production build served from the production host, and when not opted out. */
export function umamiAllowed(): boolean {
  return import.meta.env.PROD && window.location.hostname === PRODUCTION_HOST && !readDisabled();
}

export const umamiScriptAttributes = {
  src: UMAMI_SRC,
  "data-website-id": UMAMI_WEBSITE_ID,
  "data-domains": PRODUCTION_HOST,
  "data-do-not-track": "true",
} as const;

/** Sends a custom event if Umami is loaded and this browser hasn't opted out. */
export function trackUmamiEvent(event: string, data?: Record<string, unknown>): void {
  if (!umamiAllowed()) return;
  const umami = (window as typeof window & { umami?: UmamiTracker }).umami;
  umami?.track(event, data);
}

export type AnalyticsEvent =
  | "engaged_read"
  | "scroll_50"
  | "study_to_reader_click"
  | "reader_tab_switch"
  | "citation_tooltip_open"
  | "ask_patmos_open"
  | "ask_patmos_submit";

/** Where a question sent to Ask Patmos came from. Never carries the question itself. */
export type AskOrigin =
  | { source: "card_input" | "drawer_input" | "verse_toolbar_prefill" }
  | { source: "card_chip"; chip: "doctrinal" | "typology" | "context" };

/**
 * Sends one of the events above. No host check is needed: the script (and so `window.umami`) is
 * only injected where umamiAllowed(), which also lets tests supply their own `window.umami`.
 * Payloads are flat primitives; never pass personal data or anything the visitor typed.
 */
export function trackEvent(
  name: AnalyticsEvent,
  data: Record<string, string | number | boolean | undefined> = {},
): void {
  if (typeof window === "undefined") return;
  try {
    const umami = (window as typeof window & { umami?: UmamiTracker }).umami;
    if (typeof umami?.track !== "function") return;
    umami.track(name, Object.fromEntries(Object.entries(data).filter(([, value]) => value !== undefined)));
  } catch {
    // An ad blocker's stub must never break the page.
  }
}

// Citations already counted in the current page view (cleared by useReadEngagement).
const openedCitations = new Set<string>();

export const resetCitationViews = () => openedCitations.clear();

export function trackCitationOpen(reference: string, trigger: "click" | "hover", uiLang: string): void {
  if (openedCitations.has(reference)) return;
  openedCitations.add(reference);
  trackEvent("citation_tooltip_open", { trigger, ui_lang: uiLang });
}

/** study_to_reader_click, if `href` is a reader page on this site. */
export function trackStudyToReader(href: string): void {
  try {
    const url = new URL(href, window.location.origin);
    if (url.origin !== window.location.origin && url.hostname !== PRODUCTION_HOST) return;
    const match = /^\/(leer|en\/read)\/[^/]+\/[^/]+\/?$/.exec(url.pathname);
    if (!match) return;
    trackEvent("study_to_reader_click", {
      target_lang: match[1] === "leer" ? "es" : "en",
      target_path: url.pathname.replace(/\/$/, ""),
    });
  } catch {
    // Malformed href: nothing to count.
  }
}
