import { useEffect, useSyncExternalStore } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";

import { useOnline } from "@/hooks/use-online";
import type { Lang } from "@/i18n";
import {
  cancelDownload,
  deleteSavedBook,
  downloadBook,
  downloadState,
  isBookUpToDate,
  listBookVariants,
  offlineSupported,
  subscribeDownloads,
  type SavedBook,
} from "@/lib/offline-books";
import { syncOfflineShell } from "@/lib/offline-shell";
import { getBookVersion, getReaderChapter } from "@/lib/reader-chapter";

/**
 * Offline state of one book: the variant being read (translation + notes language), the other saved
 * variants, and the actions. Mounted with the reader, so update checks and the offline shell don't
 * depend on the options panel being open.
 */
export function useOfflineBook(bookid: number, lang: Lang, notesLang: Lang) {
  const online = useOnline();
  const queryClient = useQueryClient();
  const download = useSyncExternalStore(
    subscribeDownloads,
    () => downloadState(lang, bookid, notesLang),
    () => null,
  );
  const variants = useQuery({
    queryKey: ["offline-variants", bookid],
    queryFn: () => listBookVariants(bookid),
    networkMode: "always",
    staleTime: 0,
  });
  const all = variants.data ?? [];
  const saved = all.find((b) => b.lang === lang && b.notesLang === notesLang) ?? null;
  const others = all.filter((b) => b !== saved);
  const versionKey = ["offline-version", lang, bookid, notesLang];
  const version = useQuery({
    queryKey: versionKey,
    queryFn: () => getBookVersion({ data: { bookid, lang, notesLang } }),
    enabled: online && saved !== null,
    staleTime: 60 * 60 * 1000,
    retry: false,
  });
  const hasSaved = all.length > 0;
  useEffect(() => {
    void syncOfflineShell(hasSaved);
  }, [hasSaved]);

  const refresh = () => queryClient.invalidateQueries({ queryKey: ["offline-variants", bookid] });

  const save = async () => {
    let downloaded: string | undefined;
    const ok = await downloadBook(lang, bookid, notesLang, {
      version: async () => (downloaded = await getBookVersion({ data: { bookid, lang, notesLang } })),
      chapter: (chapter) => getReaderChapter({ data: { bookid, chapter, lang, notesLang } }),
    });
    if (!ok) return;
    queryClient.setQueryData(versionKey, downloaded);
    await refresh();
  };

  const remove = async (book: SavedBook) => {
    await deleteSavedBook(book).catch(() => undefined);
    await refresh();
  };

  return {
    online,
    /** False until storage has answered, and where the browser has none. */
    ready: offlineSupported() && !variants.isPending,
    download,
    saved,
    others,
    outdated: saved !== null && version.data !== undefined && !isBookUpToDate(saved, version.data),
    save,
    remove,
    cancel: () => cancelDownload(lang, bookid, notesLang),
  };
}

export type OfflineBook = ReturnType<typeof useOfflineBook>;
