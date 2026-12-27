/**
 * A saved variant is one book in one translation with study notes in one language, so switching the
 * interface language or translation never overwrites another copy.
 *
 * Per-book offline copies in IndexedDB: chapter text plus study notes (with their cross-references),
 * exactly as the reader's loader returns them. Nothing else is stored: no HTML, no app shell.
 *
 * A book is written in one transaction after every chapter has arrived, so an interrupted or failed
 * download leaves nothing behind (and keeps the previous copy when updating).
 */
import { BOOKS, CHAPTER_COUNTS, TRANSLATIONS } from "@/lib/bible";
import { bookSlug } from "@/lib/bible-slugs";
import type { Lang } from "@/i18n";
import type { ReaderChapter, StudyNote } from "@/lib/reader-chapter";
import type { Verse } from "@/lib/bible";

const DB_NAME = "patmos-offline";
const DB_VERSION = 2;
const BOOK_STORE = "books";
const CHAPTER_STORE = "chapters";
/** Bump when the stored chapter shape changes; older copies are then ignored and re-downloadable. */
const SCHEMA = 1;
const CONCURRENCY = 4;
const ATTEMPTS = 3;

export interface SavedBook {
  /** `${translation}/${bookSlug}/${notesLang}`, e.g. "RV1865/exodo/es" or "KJV/exodus/es". */
  key: string;
  bookSlug: string;
  translation: string;
  bookid: number;
  /** Language of the translation. */
  lang: Lang;
  /** Language of the study notes. */
  notesLang: Lang;
  /** Content hash reported by the server when the download started. */
  version: string;
  savedAt: number;
  chapterCount: number;
  /** Approximate size of the stored content. */
  bytes: number;
  schema: number;
}

interface SavedChapter {
  key: string;
  chapter: number;
  verses: Verse[];
  notes: StudyNote[];
}

/** Where a download gets its content; injected so this module stays free of server code. */
export interface BookSource {
  version: () => Promise<string>;
  chapter: (chapter: number) => Promise<ReaderChapter>;
}

export type DownloadError = "quota" | "network" | "storage";

export type DownloadState =
  | { status: "downloading"; done: number; total: number }
  | { status: "error"; reason: DownloadError };

export const offlineSupported = () => typeof indexedDB !== "undefined";

const translationSlug = (lang: Lang, bookid: number) => ({
  translation: TRANSLATIONS[lang],
  bookSlug: bookSlug(bookid, lang),
});

const bookKey = (lang: Lang, bookid: number, notesLang: Lang) => {
  const { translation, bookSlug: slug } = translationSlug(lang, bookid);
  return `${translation}/${slug}/${notesLang}`;
};

const chapterRange = (key: string) => IDBKeyRange.bound([key, 0], [key, Number.MAX_SAFE_INTEGER]);

/** Version 1 keys had no notes language; their notes were in the translation's language. */
function addNotesLangToKeys(tx: IDBTransaction) {
  const books = tx.objectStore(BOOK_STORE);
  books.openCursor().onsuccess = (event) => {
    const cursor = (event.target as IDBRequest<IDBCursorWithValue | null>).result;
    if (!cursor) return;
    const old = cursor.value as SavedBook;
    // A record without `lang` is corrupt: re-keyed, it would still match here and loop forever.
    if (!old.notesLang && old.lang) {
      const key = `${old.key}/${old.lang}`;
      books.put({ ...old, key, notesLang: old.lang });
      cursor.delete();
      const chapters = tx.objectStore(CHAPTER_STORE);
      chapters.openCursor(chapterRange(old.key)).onsuccess = (e) => {
        const chapter = (e.target as IDBRequest<IDBCursorWithValue | null>).result;
        if (!chapter) return;
        chapters.put({ ...(chapter.value as SavedChapter), key });
        chapter.delete();
        chapter.continue();
      };
    }
    cursor.continue();
  };
}

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = (event) => {
      const db = request.result;
      if (event.oldVersion < 1) {
        db.createObjectStore(BOOK_STORE, { keyPath: "key" });
        db.createObjectStore(CHAPTER_STORE, { keyPath: ["key", "chapter"] });
      } else if (request.transaction) {
        addNotesLangToKeys(request.transaction);
      }
    };
    request.onsuccess = () => {
      // Let a future schema upgrade in another tab proceed.
      request.result.onversionchange = () => request.result.close();
      resolve(request.result);
    };
    request.onerror = () => reject(request.error);
  });
}

/** Runs `work` in one transaction and resolves with its result only after the transaction commits. */
async function transact<T>(mode: IDBTransactionMode, work: (tx: IDBTransaction) => () => T): Promise<T> {
  const db = await openDb();
  try {
    return await new Promise<T>((resolve, reject) => {
      const tx = db.transaction([BOOK_STORE, CHAPTER_STORE], mode);
      let result: () => T;
      tx.oncomplete = () => resolve(result());
      tx.onabort = () => reject(tx.error ?? new DOMException("Transaction aborted", "AbortError"));
      try {
        result = work(tx);
      } catch (error) {
        tx.abort();
        reject(error);
      }
    });
  } finally {
    db.close();
  }
}

export async function getSavedBook(lang: Lang, bookid: number, notesLang: Lang): Promise<SavedBook | null> {
  if (!offlineSupported()) return null;
  const found = await transact("readonly", (tx) => {
    const request = tx.objectStore(BOOK_STORE).get(bookKey(lang, bookid, notesLang));
    return () => request.result as SavedBook | undefined;
  });
  return found && found.schema === SCHEMA ? found : null;
}

export async function listSavedBooks(): Promise<SavedBook[]> {
  if (!offlineSupported()) return [];
  const all = await transact("readonly", (tx) => {
    const request = tx.objectStore(BOOK_STORE).getAll();
    return () => request.result as SavedBook[];
  });
  return all.filter((b) => b.schema === SCHEMA).sort((a, b) => b.savedAt - a.savedAt);
}

/** Approximate bytes used by all saved books. */
export const savedBytes = async () => (await listSavedBooks()).reduce((sum, b) => sum + b.bytes, 0);

export const isBookUpToDate = (saved: SavedBook, currentVersion: string) => saved.version === currentVersion;

/** Every saved variant of one book, across translations and notes languages. */
export const listBookVariants = async (bookid: number) => (await listSavedBooks()).filter((b) => b.bookid === bookid);

export async function deleteSavedBook({ key }: Pick<SavedBook, "key">): Promise<void> {
  await transact("readwrite", (tx) => {
    tx.objectStore(BOOK_STORE).delete(key);
    tx.objectStore(CHAPTER_STORE).delete(chapterRange(key));
    return () => undefined;
  });
}

async function readChapterAt(key: string, chapter: number) {
  const [book, saved] = await transact("readonly", (tx) => {
    const meta = tx.objectStore(BOOK_STORE).get(key);
    const content = tx.objectStore(CHAPTER_STORE).get([key, chapter]);
    return () => [meta.result as SavedBook | undefined, content.result as SavedChapter | undefined] as const;
  });
  return book?.schema === SCHEMA && saved ? saved : null;
}

/**
 * A saved chapter, or null when there is none (or storage can't be read). Never throws. When only a
 * copy with notes in the other language exists, its text is returned with `notes: null`.
 */
export async function readOfflineChapter(
  lang: Lang,
  bookid: number,
  chapter: number,
  notesLang: Lang,
): Promise<ReaderChapter | null> {
  if (!offlineSupported()) return null;
  try {
    const exact = await readChapterAt(bookKey(lang, bookid, notesLang), chapter);
    if (exact) return { verses: exact.verses, notes: exact.notes };
    const other = await readChapterAt(bookKey(lang, bookid, notesLang === "es" ? "en" : "es"), chapter);
    return other ? { verses: other.verses, notes: null } : null;
  } catch {
    return null;
  }
}

/** Every chapter's verses of a saved translation, for verse previews; null when it isn't saved. */
export async function readOfflineBook(lang: Lang, bookid: number): Promise<{ chapter: number; verses: Verse[] }[] | null> {
  if (!offlineSupported()) return null;
  try {
    const variant = (await listBookVariants(bookid)).find((b) => b.lang === lang);
    if (!variant) return null;
    const rows = await transact("readonly", (tx) => {
      const request = tx.objectStore(CHAPTER_STORE).getAll(chapterRange(variant.key));
      return () => request.result as SavedChapter[];
    });
    return rows.map(({ chapter, verses }) => ({ chapter, verses }));
  } catch {
    return null;
  }
}

async function writeBook(meta: SavedBook, chapters: SavedChapter[]): Promise<void> {
  await transact("readwrite", (tx) => {
    const store = tx.objectStore(CHAPTER_STORE);
    store.delete(chapterRange(meta.key));
    for (const chapter of chapters) store.put(chapter);
    tx.objectStore(BOOK_STORE).put(meta);
    return () => undefined;
  });
}

/* Downloads live at module level so they survive chapter navigation within the tab. */

const states = new Map<string, DownloadState>();
const controllers = new Map<string, AbortController>();
const listeners = new Set<() => void>();

function setState(key: string, state: DownloadState | null) {
  if (state) states.set(key, state);
  else states.delete(key);
  for (const listener of listeners) listener();
}

export function subscribeDownloads(listener: () => void) {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}

/** Stable reference between changes, as useSyncExternalStore requires. */
export const downloadState = (lang: Lang, bookid: number, notesLang: Lang) =>
  states.get(bookKey(lang, bookid, notesLang)) ?? null;

export const cancelDownload = (lang: Lang, bookid: number, notesLang: Lang) =>
  controllers.get(bookKey(lang, bookid, notesLang))?.abort();

async function fetchWithRetry(source: BookSource, chapter: number, signal: AbortSignal) {
  for (let attempt = 1; ; attempt++) {
    signal.throwIfAborted();
    try {
      const data = await source.chapter(chapter);
      // notes === null means they failed to load; a copy without them would be incomplete.
      if (data.notes === null || data.verses.length === 0) throw new Error(`Incomplete chapter ${chapter}`);
      return { verses: data.verses, notes: data.notes };
    } catch (error) {
      if (attempt >= ATTEMPTS) throw error;
      await new Promise((resolve) => setTimeout(resolve, attempt * 800));
    }
  }
}

/** Downloads (or refreshes) one book. Resolves true once it is committed to storage. */
export async function downloadBook(lang: Lang, bookid: number, notesLang: Lang, source: BookSource): Promise<boolean> {
  const key = bookKey(lang, bookid, notesLang);
  if (controllers.has(key) || !BOOKS[bookid - 1]) return false;
  const controller = new AbortController();
  controllers.set(key, controller);
  const { signal } = controller;
  const total = CHAPTER_COUNTS[bookid] ?? 0;
  let done = 0;
  setState(key, { status: "downloading", done, total });
  try {
    const version = await source.version();
    const chapters: SavedChapter[] = [];
    let next = 1;
    const worker = async () => {
      while (next <= total) {
        const chapter = next++;
        const data = await fetchWithRetry(source, chapter, signal);
        signal.throwIfAborted();
        chapters.push({ key, chapter, ...data });
        setState(key, { status: "downloading", done: ++done, total });
      }
    };
    await Promise.all(Array.from({ length: Math.min(CONCURRENCY, total) }, worker));
    signal.throwIfAborted();
    const meta: SavedBook = {
      key,
      ...translationSlug(lang, bookid),
      bookid,
      lang,
      notesLang,
      version,
      savedAt: Date.now(),
      chapterCount: total,
      bytes: new TextEncoder().encode(JSON.stringify(chapters)).length,
      schema: SCHEMA,
    };
    try {
      await writeBook(meta, chapters);
    } catch (error) {
      const full = error instanceof DOMException && error.name === "QuotaExceededError";
      setState(key, { status: "error", reason: full ? "quota" : "storage" });
      return false;
    }
    setState(key, null);
    // Best effort: ask the browser not to evict saved books under storage pressure.
    void navigator.storage?.persist?.().catch(() => false);
    return true;
  } catch {
    const cancelled = signal.aborted;
    controller.abort(); // stops the other workers
    setState(key, cancelled ? null : { status: "error", reason: "network" });
    return false;
  } finally {
    controllers.delete(key);
  }
}
