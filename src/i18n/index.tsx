import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { useMatch } from "@tanstack/react-router";
import { es, type Dictionary } from "./es";
import { en } from "./en";

export type Lang = "es" | "en";

export const LANGS: readonly Lang[] = ["es", "en"];
export const DEFAULT_LANG: Lang = "es";
const KEY = "patmos:lang";
const DICTIONARIES: Record<Lang, Dictionary> = { es, en };

interface I18nValue {
  lang: Lang;
  setLang: (lang: Lang) => void;
  t: Dictionary;
}

// Default value lets components rendered outside the provider (root error/404 boundaries) fall back to Spanish.
const I18nContext = createContext<I18nValue>({ lang: DEFAULT_LANG, setLang: () => {}, t: es });

function isLang(value: unknown): value is Lang {
  return typeof value === "string" && (LANGS as readonly string[]).includes(value);
}

/** The language the user picked in a switcher, if they ever did. */
function getSavedLang(): Lang | null {
  try {
    const saved = window.localStorage.getItem(KEY);
    return isLang(saved) ? saved : null;
  } catch {
    return null;
  }
}

/** English when the browser/OS's preferred language is English (en-US, en-GB...), else Spanish. */
function getBrowserLang(): Lang {
  const preferred = navigator.languages?.[0] ?? navigator.language ?? "";
  return preferred.toLowerCase().startsWith("en") ? "en" : DEFAULT_LANG;
}

/** The reader routes: the language is part of the path (/leer/... Spanish, /en/read/... English). */
export const READER_ROUTES = { es: "/leer/$libro/$cap", en: "/en/read/$libro/$cap" } as const;

/** The reader page the URL is on (its language, book slug, and chapter), or null on other pages. */
export function useReaderMatch(): { lang: Lang; libro: string; cap: string } | null {
  const es = useMatch({ from: READER_ROUTES.es, shouldThrow: false });
  const en = useMatch({ from: READER_ROUTES.en, shouldThrow: false });
  const lang: Lang | null = en ? "en" : es ? "es" : null;
  const params = en?.params ?? es?.params;
  const libro = params?.libro;
  const cap = params?.cap;
  return useMemo(
    () => (lang && libro !== undefined && cap !== undefined ? { lang, libro, cap } : null),
    [lang, libro, cap],
  );
}

/** Language fixed by the current URL (the reader routes), or null on pages without one. */
export function useUrlLang(): Lang | null {
  return useReaderMatch()?.lang ?? null;
}

/**
 * Interface language (also the language of the study notes). It is independent of the Bible
 * translation, which the reader URL fixes (/leer/... is RV1865, /en/read/... is KJV), and switching
 * it never navigates. Highest priority first:
 * 1. The choice saved by a language switcher.
 * 2. The language of the reader URL (or of the last one this tab showed).
 * 3. Elsewhere, the browser/OS language. Reader pages deliberately skip this, so a crawler or a
 *    first-time visitor keeps the page in the language it was served in.
 * The server and the hydration render use the URL (or DEFAULT_LANG), keeping hydration identical to
 * the cached HTML; the saved choice applies after mount.
 */
export function LanguageProvider({ children }: { children: ReactNode }) {
  const urlLang = useReaderMatch()?.lang ?? null;
  // null until mounted, or while nothing was chosen.
  const [chosen, setChosen] = useState<Lang | null>(null);
  const [fallback, setFallback] = useState<Lang | null>(null);
  const lang = chosen ?? urlLang ?? fallback ?? DEFAULT_LANG;

  useEffect(() => {
    setChosen((current) => current ?? getSavedLang());
    setFallback((current) => urlLang ?? current ?? getBrowserLang());
  }, [urlLang]);

  // On reader pages <html lang> describes the text being read; elsewhere, the interface.
  useEffect(() => {
    document.documentElement.lang = urlLang ?? lang;
  }, [urlLang, lang]);

  const setLang = useCallback((next: Lang) => {
    setChosen(next);
    try {
      window.localStorage.setItem(KEY, next);
    } catch {
      /* choice still applies for this session */
    }
  }, []);

  const value = useMemo(() => ({ lang, setLang, t: DICTIONARIES[lang] }), [lang, setLang]);

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n() {
  return useContext(I18nContext);
}
