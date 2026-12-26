import { useEffect, useSyncExternalStore } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Check, Download, WifiOff } from "lucide-react";

import { useOnline } from "@/hooks/use-online";
import { useI18n, type Lang } from "@/i18n";
import {
  cancelDownload,
  deleteSavedBook,
  downloadBook,
  downloadState,
  getSavedBook,
  isBookUpToDate,
  offlineSupported,
  subscribeDownloads,
} from "@/lib/offline-books";
import { syncOfflineShell } from "@/lib/offline-shell";
import { getBookVersion, getReaderChapter } from "@/lib/reader-chapter";

const ACTION = "cursor-pointer py-1 underline-offset-4 transition-colors hover:text-foreground hover:underline";

const formatBytes = (bytes: number) =>
  bytes < 1_000_000 ? `${Math.max(1, Math.round(bytes / 1000))} KB` : `${(bytes / 1_000_000).toFixed(1)} MB`;

/** "Save offline" for the current book and translation, plus the offline notice. */
export function OfflineBookControl({
  bookid,
  bookLabel,
  lang,
  servedOffline,
}: {
  bookid: number;
  /** Book name in the UI language, so the action reads as saving the whole book. */
  bookLabel: string;
  lang: Lang;
  /** The chapter on screen came from the saved copy. */
  servedOffline: boolean;
}) {
  const { t } = useI18n();
  const online = useOnline();
  const queryClient = useQueryClient();
  const download = useSyncExternalStore(
    subscribeDownloads,
    () => downloadState(lang, bookid),
    () => null,
  );
  const savedKey = ["offline-book", lang, bookid];
  const saved = useQuery({
    queryKey: savedKey,
    queryFn: () => getSavedBook(lang, bookid),
    networkMode: "always",
    staleTime: 0,
  });
  const book = saved.data ?? null;
  const version = useQuery({
    queryKey: ["offline-version", lang, bookid],
    queryFn: () => getBookVersion({ data: { bookid, lang } }),
    enabled: online && book !== null,
    staleTime: 60 * 60 * 1000,
    retry: false,
  });
  const hasBook = book !== null;
  useEffect(() => {
    void syncOfflineShell(hasBook);
  }, [hasBook]);
  const outdated = book !== null && version.data !== undefined && !isBookUpToDate(book, version.data);

  const refreshSaved = () => queryClient.invalidateQueries({ queryKey: ["offline-book", lang, bookid] });

  const save = async () => {
    let downloaded: string | undefined;
    const ok = await downloadBook(lang, bookid, {
      version: async () => (downloaded = await getBookVersion({ data: { bookid, lang } })),
      chapter: (chapter) => getReaderChapter({ data: { bookid, chapter, lang } }),
    });
    if (!ok) return;
    queryClient.setQueryData(["offline-version", lang, bookid], downloaded);
    await refreshSaved();
  };

  const remove = async () => {
    await deleteSavedBook(lang, bookid).catch(() => undefined);
    await refreshSaved();
  };

  // Nothing to offer before storage has answered, or where the browser has none.
  if (!offlineSupported() || saved.isPending) return null;

  // Takes the free end of the toolbar row, or its own line when the row is full.
  return (
    <div className="ml-auto flex min-w-0 max-sm:flex-1 max-sm:basis-0 flex-col items-end text-right text-xs text-muted-foreground" aria-live="polite">
      {servedOffline || !online ? (
        <p className="text-balance text-foreground">
          <WifiOff className="mr-1.5 inline-block h-3.5 w-3.5 align-[-3px]" aria-hidden="true" />
          {servedOffline ? t.offline.reading : t.offline.offline}
          <span className="text-muted-foreground"> · {t.offline.ai}</span>
        </p>
      ) : null}

      <div className="flex flex-wrap items-center justify-end gap-x-4">
        {download?.status === "downloading" ? (
          <>
            <span role="status" className="tabular-nums">
              {t.offline.progress(download.done, download.total)}
            </span>
            <button type="button" onClick={() => cancelDownload(lang, bookid)} className={ACTION}>
              {t.offline.cancel}
            </button>
          </>
        ) : book ? (
          <>
            <span className="inline-flex items-center gap-1.5">
              <Check className="h-3.5 w-3.5" aria-hidden="true" />
              {t.offline.saved} · {formatBytes(book.bytes)}
            </span>
            {outdated && online ? (
              <button type="button" onClick={() => void save()} className={`${ACTION} font-medium text-foreground`}>
                {t.offline.update}
              </button>
            ) : null}
            <button type="button" onClick={() => void remove()} aria-label={t.offline.removeLabel} className={ACTION}>
              {t.offline.remove}
            </button>
          </>
        ) : online ? (
          <button type="button" onClick={() => void save()} className={`${ACTION} inline-flex items-center gap-1.5`}>
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            {download?.status === "error" ? t.offline.retry : t.offline.save(bookLabel)}
          </button>
        ) : null}
      </div>

      {download?.status === "error" ? (
        <p role="alert" className="max-w-sm text-destructive">
          {t.offline[download.reason]}
        </p>
      ) : null}
    </div>
  );
}
