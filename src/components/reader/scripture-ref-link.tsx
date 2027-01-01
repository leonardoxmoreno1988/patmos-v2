import { useEffect, useRef, useState } from "react";
import { Link } from "@tanstack/react-router";

import { HoverCard, HoverCardContent, HoverCardPortal, HoverCardTrigger } from "@/components/ui/hover-card";
import { trackCitationOpen } from "@/lib/analytics";
import { slugifyBook } from "@/lib/bible";
import type { ScriptureRef } from "@/lib/scripture-refs";
import { useI18n, type Lang } from "@/i18n";
import { readerLinkProps } from "@/lib/reader-links";
import { useVerseText, VerseExcerpt, type PreviewTarget } from "./verse-preview";

export type ScriptureRefToken = ScriptureRef & { id: string; label: string };

export const SCRIPTURE_REF_LINK_CLASS =
  "font-medium underline underline-offset-2 text-[#000f37] decoration-[#000f37] hover:text-[#000f37] hover:decoration-[#000f37] dark:text-[#ffffff] dark:decoration-[#ffffff] dark:hover:text-[#ffffff] dark:hover:decoration-[#ffffff] cursor-pointer";

/** Range-aware preview: up to three verses, then a link to the full passage when there are more. */
function RefPreview({ target, lang }: { target: ScriptureRef; lang: Lang }) {
  const { t } = useI18n();
  const { verses, remaining, message, label } = useVerseText(target, lang);
  return (
    <>
      <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-wide text-slate-600 dark:text-[#85878c]">
        {label}
      </p>
      <VerseExcerpt verses={verses} message={message}>
        {remaining > 0 ? (
          <Link
            {...readerLinkProps(lang, slugifyBook(target.book), target.chapter, `verse-${target.verse}`)}
            className="mt-2.5 block cursor-pointer border-t border-white/10 pt-2 text-xs text-muted-foreground transition-colors hover:text-foreground hover:underline underline-offset-2"
          >
            {t.verse.viewRemainingVerses(remaining)}
          </Link>
        ) : null}
      </VerseExcerpt>
    </>
  );
}

/** Gap kept between a preview and the viewport edges or the sticky toolbar. */
const VIEWPORT_GAP = 12;
const TOOLBAR_GAP = 8;

/** Bottom edge of the sticky reader toolbar, or 0 on pages without one. */
const toolbarBottom = () =>
  document.querySelector("[data-reader-toolbar]")?.getBoundingClientRect().bottom ?? 0;

const citationKey = ({ book, chapter, verse, verseEnd }: ScriptureRef) =>
  `${book} ${chapter}:${verse}-${verseEnd ?? verse}`;

/** A hover preview must stay open this long to count, so sweeping the cursor over text doesn't. */
const HOVER_INTENT_MS = 500;

/** Desktop: HoverCard preview over a real reader Link. */
export function DesktopRefLink({
  token,
  onRefClick,
  lang: langOverride,
}: {
  token: ScriptureRefToken;
  onRefClick?: (ref: ScriptureRef & { originId?: string }) => void;
  /** Force reader locale + verse translation (estudios: `"es"`). */
  lang?: Lang;
}) {
  const { lang: i18nLang } = useI18n();
  const lang = langOverride ?? i18nLang;
  const [open, setOpen] = useState(false);
  const [topInset, setTopInset] = useState(0);

  const contentRef = useRef<HTMLDivElement>(null);
  const reference = citationKey(token);

  useEffect(() => {
    if (!open) return;
    const timer = window.setTimeout(() => trackCitationOpen(reference, "hover", i18nLang), HOVER_INTENT_MS);
    return () => window.clearTimeout(timer);
  }, [open, reference, i18nLang]);

  // A fixed preview would drift from its link or linger over the toolbar, so scrolling the page or
  // the notes pane dismisses it. Scrolling inside the preview itself does not.
  useEffect(() => {
    if (!open) return;
    const dismiss = (event: Event) => {
      if (event.target instanceof Node && contentRef.current?.contains(event.target)) return;
      setOpen(false);
    };
    const options = { passive: true, capture: true };
    window.addEventListener("scroll", dismiss, options);
    window.addEventListener("resize", dismiss, options);
    return () => {
      window.removeEventListener("scroll", dismiss, options);
      window.removeEventListener("resize", dismiss, options);
    };
  }, [open]);

  return (
    <HoverCard
      open={open}
      onOpenChange={(next) => {
        if (next) setTopInset(toolbarBottom());
        setOpen(next);
      }}
      openDelay={120}
      closeDelay={150}
    >
      <HoverCardTrigger asChild>
        <Link
          id={token.id}
          {...readerLinkProps(lang, slugifyBook(token.book), token.chapter, `verse-${token.verse}`)}
          className={SCRIPTURE_REF_LINK_CLASS}
          data-ref-book={token.book}
          data-ref-chapter={String(token.chapter)}
          data-ref-verse={String(token.verse)}
          onClick={() => {
            trackCitationOpen(reference, "click", i18nLang);
            onRefClick?.({
              book: token.book,
              chapter: token.chapter,
              verse: token.verse,
              originId: token.id,
            });
          }}
        >
          {token.label}
        </Link>
      </HoverCardTrigger>
      {/* Portalled: the notes pane's overflow and fade mask would otherwise clip the preview. */}
      <HoverCardPortal>
        <HoverCardContent
          ref={contentRef}
          side="top"
          align="center"
          collisionPadding={{
            top: Math.max(topInset + TOOLBAR_GAP, VIEWPORT_GAP),
            right: VIEWPORT_GAP,
            bottom: VIEWPORT_GAP,
            left: VIEWPORT_GAP,
          }}
          className="z-20 data-[state=closed]:pointer-events-none w-[min(340px,calc(100vw-24px))] max-h-[min(18rem,var(--radix-hover-card-content-available-height))] overflow-y-auto rounded-xl border-none bg-white p-4 leading-relaxed shadow-[0_8px_30px_rgba(0,0,0,0.35)] text-slate-900 dark:bg-[#1c1b2d] dark:text-[#bbbece]"
        >
          <RefPreview target={token} lang={lang} />
        </HoverCardContent>
      </HoverCardPortal>
    </HoverCard>
  );
}

/** Mobile: opens the shared VerseSheet via the parent. */
export function MobileRefButton({
  token,
  onOpen,
}: {
  token: ScriptureRefToken;
  onOpen: (t: PreviewTarget) => void;
}) {
  const { lang } = useI18n();
  return (
    <button
      type="button"
      id={token.id}
      className={SCRIPTURE_REF_LINK_CLASS}
      onClick={() => {
        trackCitationOpen(citationKey(token), "click", lang);
        onOpen({
          book: token.book,
          chapter: token.chapter,
          verse: token.verse,
          ...(token.verseEnd !== undefined ? { verseEnd: token.verseEnd } : {}),
          originId: token.id,
        });
      }}
    >
      {token.label}
    </button>
  );
}

/** Picks desktop HoverCard or mobile sheet trigger for a scripture reference. */
export function ScriptureRefLink({
  token,
  isMobile,
  onRefClick,
  onMobileOpen,
  lang,
}: {
  token: ScriptureRefToken;
  isMobile: boolean;
  onRefClick?: (ref: ScriptureRef & { originId?: string }) => void;
  onMobileOpen: (t: PreviewTarget) => void;
  /** Force reader locale + verse translation (estudios: `"es"`). */
  lang?: Lang;
}) {
  if (isMobile) return <MobileRefButton token={token} onOpen={onMobileOpen} />;
  return (
    <DesktopRefLink
      token={token}
      {...(onRefClick ? { onRefClick } : {})}
      {...(lang ? { lang } : {})}
    />
  );
}
