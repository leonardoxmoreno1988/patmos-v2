import { useState } from "react";
import { SlidersHorizontal, WifiOff } from "lucide-react";

import { FontSizeControl } from "@/components/reader/font-size-control";
import { OfflineBookSection } from "@/components/reader/offline-book-section";
import { ResponsivePanel } from "@/components/ui/responsive-panel";
import { Segmented } from "@/components/ui/segmented";
import { useOfflineBook } from "@/hooks/use-offline-book";
import { useI18n, type Lang } from "@/i18n";
import { TRANSLATIONS } from "@/lib/bible";

/** The reader toolbar's one menu: text size, translation and the offline copy of the book. */
export function ReaderOptions({
  bookid,
  bookLabel,
  lang,
  notesLang,
  servedOffline,
  onTranslationChange,
}: {
  bookid: number;
  bookLabel: string;
  /** The translation being read. */
  lang: Lang;
  notesLang: Lang;
  /** The chapter on screen came from the saved copy. */
  servedOffline: boolean;
  onTranslationChange: (lang: Lang) => void;
}) {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  const offline = useOfflineBook(bookid, lang, notesLang);
  const isOffline = servedOffline || !offline.online;
  // A dot on the trigger while downloading, after a failure, or when the saved copy is stale.
  const attention = offline.download !== null || (offline.outdated && offline.online);

  return (
    <div data-reader-options className="ml-auto shrink-0 max-md:flex">
      <ResponsivePanel
        open={open}
        onOpenChange={setOpen}
        title={t.reader.options}
        className="w-80 lg:max-xl:w-64"
        trigger={
          <button
            type="button"
            aria-label={isOffline ? `${t.reader.options} · ${t.offline.offline}` : t.reader.options}
            className="relative isolate flex h-11 min-w-9 cursor-pointer items-center justify-center gap-2 rounded-full text-sm font-medium text-muted-foreground outline-none transition-colors before:absolute before:inset-x-0 before:inset-y-1 before:-z-10 before:rounded-full before:transition-colors hover:text-foreground hover:before:bg-[#000f37]/[0.04] focus-visible:before:ring-2 focus-visible:before:ring-inset focus-visible:before:ring-ring md:px-4 dark:hover:before:bg-white/[0.06] max-md:h-12 max-md:w-11 max-md:rounded-none max-md:before:inset-y-0 max-md:before:rounded-none max-md:active:before:bg-[#000f37]/[0.08] dark:max-md:active:before:bg-white/[0.1]"
          >
            {isOffline ? (
              <WifiOff className="h-[18px] w-[18px]" aria-hidden="true" />
            ) : (
              <SlidersHorizontal className="h-[18px] w-[18px]" aria-hidden="true" />
            )}
            <span className="hidden md:inline">{t.reader.options}</span>
            {attention ? (
              <span aria-hidden="true" className="absolute right-1 top-2 h-1.5 w-1.5 rounded-full bg-foreground" />
            ) : null}
          </button>
        }
      >
        <div className="space-y-4">
          <FontSizeControl />
          <Segmented
            label={t.reader.translation}
            value={lang}
            options={[
              { value: "en", label: TRANSLATIONS.en },
              { value: "es", label: TRANSLATIONS.es },
            ]}
            onChange={(next) => {
              if (next === lang) return;
              setOpen(false);
              onTranslationChange(next);
            }}
          />
          <OfflineBookSection offline={offline} bookLabel={bookLabel} lang={lang} notesLang={notesLang} />
          <p className="flex items-start gap-1.5 text-xs text-muted-foreground">
            <WifiOff className="mt-px h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>
              {isOffline ? <span className="text-foreground">{servedOffline ? t.offline.reading : t.offline.offline}. </span> : null}
              {t.offline.ai}
            </span>
          </p>
        </div>
      </ResponsivePanel>
    </div>
  );
}
