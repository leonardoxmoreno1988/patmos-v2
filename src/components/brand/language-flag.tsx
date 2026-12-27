import type { Lang } from "@/i18n";

/** Spain for Spanish, the United Kingdom for English. Drawn on a square so the circle crops nothing important. */
const FLAGS: Record<Lang, React.ReactNode> = {
  es: (
    <>
      <path fill="#AA151B" d="M0 0h24v24H0z" />
      <path fill="#F1BF00" d="M0 6h24v12H0z" />
    </>
  ),
  en: (
    <>
      <path fill="#012169" d="M0 0h24v24H0z" />
      <path stroke="#fff" strokeWidth="5" d="m0 0 24 24M24 0 0 24" />
      <path stroke="#C8102E" strokeWidth="2" d="m0 0 24 24M24 0 0 24" />
      <path stroke="#fff" strokeWidth="8" d="M12 0v24M0 12h24" />
      <path stroke="#C8102E" strokeWidth="4.8" d="M12 0v24M0 12h24" />
    </>
  ),
};

/** Decorative: the language code beside it carries the meaning. */
export function LanguageFlag({ lang }: { lang: Lang }) {
  return (
    <span aria-hidden="true" className="relative block h-4 w-4 shrink-0 overflow-hidden rounded-full">
      <svg viewBox="0 0 24 24" className="h-full w-full">
        {FLAGS[lang]}
      </svg>
      {/* Above the artwork, so the rim stays visible on both light and dark backgrounds. */}
      <span className="absolute inset-0 rounded-full ring-1 ring-inset ring-foreground/20" />
    </span>
  );
}
