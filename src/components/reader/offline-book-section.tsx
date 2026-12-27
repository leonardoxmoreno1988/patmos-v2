import { Check, Download } from "lucide-react";

import type { OfflineBook } from "@/hooks/use-offline-book";
import { useI18n, type Lang } from "@/i18n";
import { TRANSLATIONS } from "@/lib/bible";
import type { SavedBook } from "@/lib/offline-books";

const ACTION = "cursor-pointer py-1 underline-offset-4 transition-colors hover:text-foreground hover:underline";

const formatBytes = (bytes: number) =>
  bytes < 1_000_000 ? `${Math.max(1, Math.round(bytes / 1000))} KB` : `${(bytes / 1_000_000).toFixed(1)} MB`;

/** Whole-book offline controls, naming the translation and notes language they apply to. */
export function OfflineBookSection({
  offline,
  bookLabel,
  lang,
  notesLang,
}: {
  offline: OfflineBook;
  bookLabel: string;
  lang: Lang;
  notesLang: Lang;
}) {
  const { t } = useI18n();
  const { online, ready, download, saved, others, outdated, save, remove, cancel } = offline;
  if (!ready) return null;

  const variant = (translation: string, notes: Lang) => `${translation} · ${t.offline.notesIn(notes)}`;

  const removeButton = (book: SavedBook) => (
    <button
      type="button"
      onClick={() => void remove(book)}
      aria-label={`${t.offline.removeLabel} (${variant(book.translation, book.notesLang)})`}
      className={ACTION}
    >
      {t.offline.remove}
    </button>
  );

  return (
    <section aria-label={t.offline.heading} aria-live="polite" className="text-xs text-muted-foreground">
      <p className="text-sm font-medium text-foreground">{t.offline.heading}</p>
      <p className="mt-0.5">
        {bookLabel} · {variant(TRANSLATIONS[lang], notesLang)}
      </p>

      <div className="mt-1 flex flex-wrap items-center gap-x-4">
        {download?.status === "downloading" ? (
          <>
            <span role="status" className="tabular-nums">
              {t.offline.progress(download.done, download.total)}
            </span>
            <button type="button" onClick={cancel} className={ACTION}>
              {t.offline.cancel}
            </button>
          </>
        ) : saved ? (
          <>
            <span className="inline-flex items-center gap-1.5">
              <Check className="h-3.5 w-3.5" aria-hidden="true" />
              {t.offline.saved} · {formatBytes(saved.bytes)}
            </span>
            {outdated && online ? (
              <button type="button" onClick={() => void save()} className={`${ACTION} font-medium text-foreground`}>
                {t.offline.update}
              </button>
            ) : null}
            {removeButton(saved)}
          </>
        ) : online ? (
          <button
            type="button"
            onClick={() => void save()}
            className={`${ACTION} inline-flex items-center gap-1.5 text-left font-medium text-foreground`}
          >
            <Download className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            {download?.status === "error" ? t.offline.retry : t.offline.save(bookLabel)}
          </button>
        ) : (
          <span>{t.offline.notSaved}</span>
        )}
      </div>

      {download?.status === "error" ? (
        <p role="alert" className="mt-1 text-destructive">
          {t.offline[download.reason]}
        </p>
      ) : null}

      {others.length > 0 ? (
        <div className="mt-3">
          <p>{t.offline.others}</p>
          {others.map((book) => (
            <div key={book.key} className="flex items-center justify-between gap-3">
              <span>
                {variant(book.translation, book.notesLang)} · {formatBytes(book.bytes)}
              </span>
              {removeButton(book)}
            </div>
          ))}
        </div>
      ) : null}
    </section>
  );
}
