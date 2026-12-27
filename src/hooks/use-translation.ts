import { useSyncExternalStore } from "react";

import { useI18n, useUrlLang, type Lang } from "@/i18n";

const KEY = "patmos:translation";
let current: Lang | null | undefined;
const listeners = new Set<() => void>();

function read(): Lang | null {
  if (current === undefined) {
    let saved: string | null = null;
    try {
      saved = window.localStorage.getItem(KEY);
    } catch {
      /* storage blocked */
    }
    current = saved === "es" || saved === "en" ? saved : null;
  }
  return current;
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}

/** Remembers the translation picked in the reader ("es" is RV1865, "en" is KJV). */
export function saveTranslation(lang: Lang) {
  current = lang;
  try {
    window.localStorage.setItem(KEY, lang);
  } catch {
    /* applies until the tab closes */
  }
  for (const listener of listeners) listener();
}

/**
 * The Bible translation to read and link to: the open reader page's, else the one last picked,
 * else the interface language's.
 */
export function useTranslationLang(): Lang {
  const urlLang = useUrlLang();
  const saved = useSyncExternalStore(subscribe, read, () => null);
  const { lang } = useI18n();
  return urlLang ?? saved ?? lang;
}
