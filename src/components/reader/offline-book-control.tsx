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

const ACTION = "cursor-pointer underline-offset-4 transition-colors hover:text-foreground hover:underline";

const formatBytes = (bytes: number) =>
  bytes < 1_000_000 ? `${Math.max(1, Math.round(bytes / 1000))} KB` : `${(bytes / 1_000_000).toFixed(1)} MB`;

/** "Save offline" for the current book and translation, plus the offline notice. */
export function OfflineBookControl({
  bookid,
  lang,
  servedOffline,
}: {
  bookid: number;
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

  return (
    <div data-nosnippet className="mb-4 space-y-1.5 text-xs text-muted-foreground" aria-live="polite">
      {servedOffline || !online ? (
        <p className="flex items-start gap-1.5 text-foreground">
          <WifiOff className="mt-px h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>
            {servedOffline ? t.offline.reading : t.offline.offline}
            <span className="text-muted-foreground"> · {t.offline.ai}</span>
          </span>
        </p>
      ) : null}

      <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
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
            {download?.status === "error" ? t.offline.retry : t.offline.save}
          </button>
        ) : null}
      </div>

      {download?.status === "error" ? (
        <p role="alert" className="text-destructive">
          {t.offline[download.reason]}
        </p>
      ) : null}
    </div>
  );
}
