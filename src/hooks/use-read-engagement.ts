import { useEffect, useRef } from "react";

import { resetCitationViews, trackEvent } from "@/lib/analytics";

/** Visible time needed, on top of an interaction, before a view counts as read. */
const ENGAGED_MS = 30_000;
/** Content that scrolls less than this share of the viewport is too short for scroll_50. */
const MIN_SCROLL_SHARE = 0.25;
/** Scrolls this early with no input are the page's own (hash links, restored position). */
const SETTLE_MS = 2_000;

export interface ReadContainers {
  /** The text being read; measured against the window when `pane` doesn't scroll. */
  content: HTMLElement | null;
  /** A column with its own scrollbar (the desktop reader's notes). */
  pane?: HTMLElement | null;
}

/** 0–1 scroll depth for the scroll event's target, or null if that isn't the reading container. */
function scrollDepth(target: EventTarget | null, { content, pane }: ReadContainers): number | null {
  const viewport = window.innerHeight;
  if (pane && /auto|scroll/.test(getComputedStyle(pane).overflowY)) {
    if (target !== pane) return null;
    const scrollable = pane.scrollHeight - pane.clientHeight;
    return scrollable >= pane.clientHeight * MIN_SCROLL_SHARE ? pane.scrollTop / scrollable : null;
  }
  if (!content || target !== document) return null;
  const { top, height } = content.getBoundingClientRect();
  const scrollable = height - viewport;
  return scrollable >= viewport * MIN_SCROLL_SHARE ? -top / scrollable : null;
}

/** Sends `engaged_read` and `scroll_50`, each at most once per page view (`viewKey`). */
export function useReadEngagement({
  viewKey,
  section,
  uiLang,
  containers,
}: {
  viewKey: string;
  section: "estudios" | "reader";
  uiLang: string;
  containers: () => ReadContainers;
}) {
  // Read when an event fires, so a language switch doesn't restart the view.
  const latest = useRef({ uiLang, containers });
  latest.current = { uiLang, containers };

  useEffect(() => {
    resetCitationViews();
    const startedAt = performance.now();
    let visibleMs = 0;
    let visibleSince: number | null = null;
    let timer: number | undefined;
    let hasInput = false;
    let interacted = false;
    let engaged = false;
    let scrolledHalf = false;

    const properties = () => ({ section, ui_lang: latest.current.uiLang });

    const checkEngaged = () => {
      if (engaged || !interacted) return;
      const total = visibleMs + (visibleSince === null ? 0 : performance.now() - visibleSince);
      if (total < ENGAGED_MS) return;
      engaged = true;
      trackEvent("engaged_read", properties());
    };

    const syncVisibility = () => {
      window.clearTimeout(timer);
      if (visibleSince !== null) visibleMs += performance.now() - visibleSince;
      visibleSince = null;
      if (document.visibilityState !== "visible") return;
      visibleSince = performance.now();
      if (visibleMs < ENGAGED_MS) timer = window.setTimeout(checkEngaged, ENGAGED_MS - visibleMs + 50);
      else checkEngaged();
    };

    const onInput = () => {
      hasInput = true;
      interacted = true;
      checkEngaged();
    };

    const onScroll = (event: Event) => {
      if (!hasInput && performance.now() - startedAt < SETTLE_MS) return;
      interacted = true;
      checkEngaged();
      if (scrolledHalf) return;
      const depth = scrollDepth(event.target, latest.current.containers());
      if (depth === null || depth < 0.5) return;
      scrolledHalf = true;
      trackEvent("scroll_50", properties());
    };

    const inputs = ["wheel", "touchstart", "pointerdown", "keydown"] as const;
    const options = { capture: true, passive: true };
    inputs.forEach((name) => window.addEventListener(name, onInput, options));
    window.addEventListener("scroll", onScroll, options);
    document.addEventListener("visibilitychange", syncVisibility);
    syncVisibility();

    return () => {
      window.clearTimeout(timer);
      inputs.forEach((name) => window.removeEventListener(name, onInput, options));
      window.removeEventListener("scroll", onScroll, options);
      document.removeEventListener("visibilitychange", syncVisibility);
    };
  }, [viewKey, section]);
}
