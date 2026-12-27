import { createServerFn } from "@tanstack/react-start";

import type { Lang } from "@/i18n";
import type { Verse } from "@/lib/bible";
import type { BibleNote } from "@/lib/bible-notes";
import { readOfflineChapter } from "@/lib/offline-books";

/** A study note's body as plain data: built on the server, rendered by React on both sides. */
export type NoteNode =
  | { kind: "text"; text: string }
  | { kind: "br" }
  | { kind: "el"; tag: string; children: NoteNode[] }
  | { kind: "ref"; id: string; label: string; book: string; chapter: number; verse: number; verseEnd?: number };

export interface StudyNote extends BibleNote {
  nodes: NoteNode[];
}

export interface ReaderChapter {
  verses: Verse[];
  /** null when the notes could not be loaded; the page still shows the text. */
  notes: StudyNote[] | null;
  /** Set on the client when this chapter came from the saved offline copy. */
  offline?: boolean;
}

/**
 * One chapter's text and processed notes. Runs on the server (SSR and client navigations alike);
 * the server-only module is imported inside the handler, so the Bible data never reaches the browser.
 */
export const getReaderChapter = createServerFn({ method: "GET" })
  // notesLang follows the interface language, lang the translation; they default to the same.
  .inputValidator((input: { bookid: number; chapter: number; lang: Lang; notesLang?: Lang }) => input)
  .handler(async ({ data }): Promise<ReaderChapter> => {
    const { loadReaderChapter } = await import("./reader-chapter.server");
    return loadReaderChapter(data.bookid, data.chapter, data.lang, data.notesLang ?? data.lang);
  });

/** Content hash of a whole book (text and notes), to tell whether a saved copy is current. */
export const getBookVersion = createServerFn({ method: "GET" })
  .inputValidator((input: { bookid: number; lang: Lang; notesLang?: Lang }) => input)
  .handler(async ({ data }): Promise<string> => {
    const { loadBookVersion } = await import("./reader-chapter.server");
    return loadBookVersion(data.bookid, data.lang, data.notesLang ?? data.lang);
  });

const SLOW_REQUEST_MS = 4000;

/** Resolves with the saved copy once a request has taken too long; never settles without one. */
const whenSlow = (saved: () => Promise<ReaderChapter | null>) =>
  new Promise<ReaderChapter>((resolve) => {
    setTimeout(() => void saved().then((copy) => copy && resolve(copy)), SLOW_REQUEST_MS);
  });

/**
 * The server's chapter, falling back to the saved copy when offline, when the request fails, or
 * when it arrives without notes. Without a saved copy it behaves like the server call alone.
 */
async function fetchReaderChapter(bookid: number, chapter: number, lang: Lang, notesLang: Lang): Promise<ReaderChapter> {
  const saved = async () => {
    const copy = await readOfflineChapter(lang, bookid, chapter, notesLang);
    return copy ? { ...copy, offline: true } : null;
  };
  if (typeof window !== "undefined" && !navigator.onLine) {
    const copy = await saved();
    if (copy) return copy;
  }
  try {
    const request = getReaderChapter({ data: { bookid, chapter, lang, notesLang } });
    const fresh = typeof window === "undefined" ? await request : await Promise.race([request, whenSlow(saved)]);
    return fresh.notes === null ? ((await saved()) ?? fresh) : fresh;
  } catch (error) {
    const copy = await saved();
    if (copy) return copy;
    throw error;
  }
}

export const readerChapterQuery = (bookid: number, chapter: number, lang: Lang, notesLang: Lang = lang) => ({
  queryKey: ["reader-chapter", lang, bookid, chapter, notesLang] as const,
  queryFn: () => fetchReaderChapter(bookid, chapter, lang, notesLang),
  // Run even when the browser reports offline, so the saved copy can answer.
  networkMode: "always" as const,
  // Same session-long caching as the notes query it replaces; a saved copy is refetched next time.
  staleTime: (query: { state: { data: ReaderChapter | undefined } }) => (query.state.data?.offline ? 0 : Infinity),
  gcTime: Infinity,
});
