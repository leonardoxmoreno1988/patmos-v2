import { useEffect, useRef, useState } from "react";
import { X } from "lucide-react";

import { useI18n, type Lang } from "@/i18n";
import { useVerseText, VerseExcerpt, type PreviewTarget } from "./verse-preview";

/**
 * The referenced verses in a small bar at the bottom, below the tabs breakpoint. It isn't modal:
 * no backdrop or scroll lock, the commentary stays readable and another reference replaces it.
 */
export function CompactVersePreview({
  target,
  lang,
  onClose,
  onGoToChapter,
}: {
  target: PreviewTarget;
  lang: Lang;
  onClose: () => void;
  onGoToChapter: () => void;
}) {
  const { t } = useI18n();
  const { verses, message, label } = useVerseText(target, lang, Number.POSITIVE_INFINITY);
  const panelRef = useRef<HTMLDivElement>(null);
  const [height, setHeight] = useState(0);

  useEffect(() => {
    const panel = panelRef.current;
    if (!panel) return;
    const observer = new ResizeObserver(() => setHeight(panel.offsetHeight));
    observer.observe(panel);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose]);

  // Keep the tapped reference, and so the reader's place, above the panel.
  useEffect(() => {
    const origin = target.originId ? document.getElementById(target.originId) : null;
    if (!height || !origin) return;
    const covered = origin.getBoundingClientRect().bottom - (window.innerHeight - height) + 16;
    if (covered > 0) window.scrollBy({ top: covered, behavior: "smooth" });
  }, [height, target.originId]);

  return (
    <>
      {/* Room to scroll the last lines of the notes clear of the panel. */}
      <div aria-hidden="true" style={{ height }} />
      <div
        ref={panelRef}
        data-verse-preview=""
        role="dialog"
        aria-label={label}
        className="fixed inset-x-0 bottom-0 z-40 flex max-h-[34dvh] flex-col rounded-t-2xl border-t border-border bg-popover text-popover-foreground shadow-[0_-6px_24px_rgba(0,0,0,0.18)] lg:hidden"
      >
        <div className="flex shrink-0 items-center gap-3 pl-4 pr-1">
          <p className="min-w-0 flex-1 truncate text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
            {label}
          </p>
          <button
            type="button"
            onClick={onGoToChapter}
            className="h-11 shrink-0 cursor-pointer text-xs font-medium text-foreground underline underline-offset-4"
          >
            {t.verse.goToChapter}
          </button>
          <button
            type="button"
            onClick={onClose}
            aria-label={t.verse.close}
            className="grid h-11 w-11 shrink-0 cursor-pointer place-items-center rounded-full text-muted-foreground hover:text-foreground"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
        <div className="min-h-0 overflow-y-auto overscroll-contain px-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
          <VerseExcerpt verses={verses} message={message} />
        </div>
      </div>
    </>
  );
}
