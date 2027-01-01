import { useEffect, useRef, useState } from "react";
import { Link, useNavigate, useRouterState } from "@tanstack/react-router";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Check, ChevronLeft, ChevronRight, MessageSquare, StickyNote } from "lucide-react";

import { useAuth } from "@/components/auth/auth-provider";
import { AuthModal } from "@/components/auth/auth-modal";
import { VerseActionBar, formatVerseList } from "@/components/reader/verse-tools";
import { HIGHLIGHT_CLASS, chapterMarksQuery } from "@/lib/user-marks";

import { BOOKS, CHAPTER_COUNTS, TRANSLATIONS, bookName, slugifyBook, type Verse } from "@/lib/bible";
import { Selector } from "@/components/reader/selector";
import { SiteHeader } from "@/components/reader/site-header";
import { StudyNoteCard } from "@/components/reader/study-note-card";
import { EtsyArtCarousel } from "@/components/EtsyArtCarousel";
import { AskPatmosCard } from "@/components/reader/ask-patmos-card";
import { LazyConsultaPatmos, preloadConsulta } from "@/components/reader/consulta-patmos-lazy";
import { adjacentChapters, notesToHtml } from "@/lib/bible-notes";
import { bookIdOf, readerPath, type SlugLang } from "@/lib/bible-slugs";
import { readerChapterQuery, type ReaderChapter } from "@/lib/reader-chapter";
import { useI18n } from "@/i18n";
import { useReadEngagement } from "@/hooks/use-read-engagement";
import { trackEvent, type AskOrigin } from "@/lib/analytics";
import { ReaderOptions } from "@/components/reader/reader-options";
import { saveTranslation } from "@/hooks/use-translation";
import { useOnline } from "@/hooks/use-online";
import { useReaderScale } from "@/hooks/use-reader-scale";
import { toast } from "sonner";
import { plainText } from "@/lib/seo";
import { recordReadChapter } from "@/lib/reading-progress";

/** The card's suggested questions, in the order of `t.funnel.chips`. */
const CHIP_KEYS = ["doctrinal", "typology", "context"] as const;

function truncateWords(text: string, maxWords: number) {
 const clean = text.replace(/\s+/g, " ").trim();
 const words = clean.split(" ");
 return words.length > maxWords
  ? `${words.slice(0, maxWords).join(" ")}...`
  : clean;
}

function VerseText({
 verse,
 flashing,
 highlightClass,
 selected,
 hasNote,
 notePreview,
 onSelect,
 onOpenNote,
}: {
 verse: Verse;
 flashing?: boolean;
 highlightClass?: string;
 selected?: boolean;
 hasNote?: boolean;
 notePreview?: string;
 onSelect?: () => void;
 onOpenNote?: () => void;
}) {
 const { t } = useI18n();
 return (
   <span
    id={`verse-${verse.verse}`}
    onClick={onSelect}
    className={`-mx-3 block scroll-mt-44 cursor-pointer select-text rounded-lg px-3 py-1.5 reader-scaled [--reader-base:18px] sm:[--reader-base:19px] text-foreground transition-colors duration-150 ${
     highlightClass || selected
      ? ""
      : "hover:bg-foreground/[0.04]"
    } ${highlightClass ?? ""} ${selected ? "ring-1 ring-inset ring-foreground/25" : ""} ${
     flashing ? "flash-target" : ""
    }`}
   >

   <sup className="inline-block select-none text-[length:calc(0.75rem*var(--patmos-reader-scale,1))] leading-[1.333333] font-medium text-verse-number">
    {verse.verse}
   </sup>
   {" "}
   {hasNote ? (
    <button
     type="button"
     aria-label={t.reader.viewMyNote(verse.verse)}
     onClick={(e) => {
      e.stopPropagation();
      onOpenNote?.();
     }}
     className="group/note relative mr-1 inline-flex translate-y-[1px] items-center align-baseline text-primary transition-opacity hover:opacity-80"
    >
     {notePreview ? (
      <span className="pointer-events-none absolute bottom-full left-0 z-50 mb-2 max-w-[260px] truncate rounded-lg bg-foreground px-3 py-1.5 text-xs font-normal leading-snug text-background opacity-0 shadow-md shadow-black/10 transition-opacity duration-150 group-hover/note:opacity-100 dark:shadow-black/40 sm:max-w-[320px]">
       {notePreview}
      </span>
     ) : null}
     <StickyNote className="h-[13px] w-[13px]" fill="currentColor" />
    </button>
   ) : null}
   {verse.segments.map((s, i) =>
    s.italic ? (
     <em key={i} className="italic text-muted-foreground">
      {s.text}
     </em>
    ) : (
     <span key={i}>{s.text}</span>
    ),
   )}
  </span>
 );
}

/** One chapter as the loader returns it, plus the language and position the URL fixes. */
export interface ReaderPageData extends ReaderChapter {
 lang: SlugLang;
 bookId: number;
 chapter: number;
}

/** Lowercase, accent-free, single-spaced text, for matching. */
const normalizeForMatch = (text: string) =>
 text.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/\s+/g, " ").trim();

/** The URL asks for the notes outright: #notes, a note anchor, or ?tab=notes. */
function urlAsksForNotes(): boolean {
 const hash = window.location.hash.toLowerCase();
 const tab = new URLSearchParams(window.location.search).get("tab");
 return hash === "#notes" || hash === "#study-notes" || hash.startsWith("#nota") || tab === "notes";
}

/** The visitor came from a search engine results page. */
function cameFromSearchEngine(): boolean {
 try {
  const host = new URL(document.referrer).hostname;
  return /(google|bing|duckduckgo|search\.yahoo|ecosia)\./.test(host);
 } catch {
  return false;
 }
}

/** A Google-style text fragment (#:~:text=…) quotes something from the notes, not from the verses. */
function textFragmentIsInNotes(notesText: string, versesText: string): boolean {
 try {
  const entry = performance.getEntriesByType("navigation")[0] as PerformanceNavigationTiming | undefined;
  const url = entry?.name ?? "";
  const at = url.indexOf("#:~:text=");
  if (at < 0) return false;
  const raw = url.slice(at + "#:~:text=".length).split("&")[0] ?? "";
  const snippets = raw
   .split(",")
   .map((part) => normalizeForMatch(decodeURIComponent(part)).replace(/^-+|-+$/g, "").trim())
   .filter((snippet) => snippet.length > 3);
  const notes = normalizeForMatch(notesText);
  const verses = normalizeForMatch(versesText);
  return snippets.some((snippet) => notes.includes(snippet) && !verses.includes(snippet));
 } catch {
  return false;
 }
}

export function ReaderPage({ page }: { page: ReaderPageData }) {
 const { bookId, lang } = page;
 const cap = page.chapter;
 const libro = BOOKS[bookId - 1]!.name;
 const navigate = useNavigate();
 const [history, setHistory] = useState<
  { book: string; chapter: number; verse: number; originId?: string }[]
 >([]);
 const [flashVerse, setFlashVerse] = useState<number | null>(null);
 const [flashNotes, setFlashNotes] = useState(false);
 const [flashNoteId, setFlashNoteId] = useState<string | null>(null);
 const pendingVerse = useRef<number | null>(null);
 const pendingElId = useRef<string | null>(null);
 const hash = useRouterState({ select: (s) => s.location.hash });


 const book = BOOKS[bookId - 1]!;
 const chapter = cap;
    // Text and notes come from the loader (server-rendered); the router keeps the previous page on
  // screen until the next chapter's loader resolves. `lang` is the translation the URL fixes, while
  // notes follow the interface language: when they differ, the notes are fetched separately.
  const { t, lang: notesLang } = useI18n();
  const readerScale = useReaderScale();
  useReadEngagement({
    viewKey: `${lang}:${bookId}:${cap}`,
    section: "reader",
    uiLang: notesLang,
    containers: () => ({
      content: document.getElementById("reader-content"),
      pane: document.getElementById("study-notes"),
    }),
  });
  const verses = page.verses;
  const sameLang = notesLang === lang;
  const parallel = useQuery({ ...readerChapterQuery(bookId, cap, lang, notesLang), enabled: !sameLang });
  const shown = sameLang ? page : parallel.data;
  const notesPending = !sameLang && parallel.isPending;
  const noteSections = shown?.notes ?? [];
  const hasNotes = noteSections.length > 0;
  // The loader's notes (the translation's language) exist, to say so when the others don't.
  const otherNotesExist = !sameLang && Boolean(page.notes?.length);
  const queryClient = useQueryClient();
  // Prefetch the neighbouring chapters so the prev/next arrows don't wait on the server.
  useEffect(() => {
    for (const n of adjacentChapters(bookId, chapter)) {
      const neighbour = BOOKS.find((b) => b.code === n.bookUsfm);
      if (neighbour) {
        void queryClient.prefetchQuery(readerChapterQuery(neighbour.bookid, n.chapter, lang));
        if (notesLang !== lang) void queryClient.prefetchQuery(readerChapterQuery(neighbour.bookid, n.chapter, lang, notesLang));
      }
    }
  }, [queryClient, bookId, chapter, lang, notesLang]);
 const chapterCount = CHAPTER_COUNTS[bookId] ?? 1;
 const loading = useRouterState({ select: (s) => s.isLoading });

 const { user } = useAuth();
 const userId = user?.id ?? null;
 const marksQuery = useQuery(chapterMarksQuery(userId, book.name, chapter));
 const marks = marksQuery.data ?? { highlights: {}, notes: {}, bookmarks: {} };
 const [selectedVerses, setSelectedVerses] = useState<number[]>([]);
 const [authOpen, setAuthOpen] = useState(false);
 const [openNoteVerse, setOpenNoteVerse] = useState<number | null>(null);
 const [consultaOpen, setConsultaOpen] = useState(false);
  // Sign-in / sign-up modal: the tab and an optional line explaining why it opened.
  const [authTab, setAuthTab] = useState<"signin" | "signup">("signin");
  const [authContext, setAuthContext] = useState<string | undefined>(undefined);
  // Ask Patmos: a question to pre-fill, and a key that remounts the panel to apply it.
  const [consultaQuestion, setConsultaQuestion] = useState("");
  const [consultaKey, setConsultaKey] = useState(0);
  const [consultaAutoSend, setConsultaAutoSend] = useState(false);
  const [consultaOrigin, setConsultaOrigin] = useState<AskOrigin | null>(null);
  // Mobile only: which column is showing. Desktop shows both regardless.
  const [mobileTab, setMobileTab] = useState<"text" | "notes">("text");
  const toolbarRef = useRef<HTMLDivElement>(null);
  // The tab a visitor should see. Search-engine landings and note links open on the notes, but
  // only when the chapter has notes; moving between chapters inside the app opens the text.
  const landedOn = useRef<string | null>(null);
  useEffect(() => {
    if (notesPending) return;
    const key = `${bookId}:${chapter}`;
    if (landedOn.current === key) return;
    const firstVisit = landedOn.current === null;
    landedOn.current = key;
    if (!hasNotes) {
     setMobileTab("text");
     return;
    }
    if (urlAsksForNotes()) {
     setMobileTab("notes");
     return;
    }
    const notesText = plainText(notesToHtml(noteSections));
    const versesText = verses.map((v) => v.text).join(" ");
    const landedFromSearch =
     firstVisit && (cameFromSearchEngine() || textFragmentIsInNotes(notesText, versesText));
    setMobileTab(landedFromSearch ? "notes" : "text");
  }, [bookId, chapter, hasNotes, notesPending]);
  const selectMobileTab = (tab: "text" | "notes") => {
    if (tab !== mobileTab) {
      trackEvent("reader_tab_switch", { tab: tab === "text" ? "bible" : "notes", ui_lang: notesLang });
    }
    if (tab === "notes") setSelectedVerses([]);
    setMobileTab(tab);
    // Scrolled into the other tab's text: return to the start of the content, below the toolbar.
    const content = document.getElementById("reader-content");
    const top = content?.getBoundingClientRect().top;
    const bar = toolbarRef.current?.getBoundingClientRect().bottom;
    if (top !== undefined && bar !== undefined && top < bar) {
      window.scrollTo({ top: window.scrollY + top - bar, behavior: "smooth" });
    }
  };
  // Edge fades on the notes column: each shows only while there is more text in that direction.
  const notesScrollRef = useRef<HTMLElement>(null);
  const [canScrollUp, setCanScrollUp] = useState(false);
  const [canScrollDown, setCanScrollDown] = useState(false);
  const updateScrollFades = () => {
    const el = notesScrollRef.current;
    if (!el) return;
    setCanScrollUp(el.scrollTop > 1);
    setCanScrollDown(el.scrollTop + el.clientHeight < el.scrollHeight - 1);
  };
  useEffect(() => {
    const frame = requestAnimationFrame(updateScrollFades);
    const el = notesScrollRef.current;
    const observer = el && typeof ResizeObserver !== "undefined" ? new ResizeObserver(updateScrollFades) : null;
    if (el && observer) observer.observe(el);
    window.addEventListener("resize", updateScrollFades);
    return () => {
      cancelAnimationFrame(frame);
      observer?.disconnect();
      window.removeEventListener("resize", updateScrollFades);
    };
  }, [bookId, chapter, shown?.notes, userId, readerScale]);
  const openAuth = (tab: "signin" | "signup", context?: string) => {
    setAuthTab(tab);
    setAuthContext(context);
    setAuthOpen(true);
  };
  const online = useOnline();
  // The panel's code and answers both need the network, so don't open it without one.
  const blockedOffline = () => {
    if (navigator.onLine) return false;
    toast(t.offline.ai);
    return true;
  };
  const preloadConsultaOnline = () => {
    if (online) preloadConsulta();
  };
  const trackAskOpen = (source: "card_empty" | "verse_toolbar" | "mobile_tab" | "signed_out_gate") =>
    trackEvent("ask_patmos_open", { source, ui_lang: notesLang, signed_in: Boolean(userId) });
  // Signed-out readers are asked to create an account first; signed-in readers get the panel.
  const openConsultaPanel = () => {
    if (!consultaOpen) {
      if (blockedOffline()) return;
      trackEvent("reader_tab_switch", { tab: "ask", ui_lang: notesLang });
      trackAskOpen("mobile_tab");
    }
    setConsultaQuestion("");
    setConsultaOrigin(null);
    setConsultaOpen((o) => !o);
  };
  // A prefilled question waits in the box (verse toolbar); the card's questions are sent at once.
  const askPatmos = (question: string, origin: AskOrigin): boolean => {
    if (blockedOffline()) return false;
    if (!userId) {
      trackAskOpen("signed_out_gate");
      openAuth("signup", t.funnel.askContext);
      return false;
    }
    const prefill = origin.source === "verse_toolbar_prefill";
    if (prefill) trackAskOpen("verse_toolbar");
    setConsultaQuestion(question);
    setConsultaAutoSend(!prefill);
    setConsultaOrigin(origin);
    setConsultaKey((k) => k + 1);
    setConsultaOpen(true);
    return true;
  };
  const openConsultaForQuestion = () => {
    if (blockedOffline()) return;
    trackAskOpen("card_empty");
    setConsultaQuestion("");
    setConsultaAutoSend(false);
    setConsultaOrigin(null);
    setConsultaOpen(true);
  };

 useEffect(() => {
  setSelectedVerses([]);
  setOpenNoteVerse(null);
 }, [libro, cap]);

 const scrollToVerse = (verse: number) => {
  if (typeof window === "undefined") return;
  const el = document.getElementById(`verse-${verse}`);
  if (!el) return;
  el.scrollIntoView({ behavior: "smooth", block: "center" });
  setFlashVerse(verse);
  window.setTimeout(() => setFlashVerse(null), 2000);
 };

 const scrollToId = (id: string) => {
  if (typeof window === "undefined") return;
  document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" });
 };

 useEffect(() => {
  try {
   window.localStorage.setItem("rv1865:last", JSON.stringify({ libro: slugifyBook(libro), cap: String(cap) }));
    recordReadChapter(slugifyBook(libro), cap);
  } catch {
   /* ignore */
  }
 }, [libro, cap]);

 useEffect(() => {

  const target = pendingVerse.current;
  if (target === null || verses.length === 0) return;
  pendingVerse.current = null;
  const t = window.setTimeout(() => scrollToVerse(target), 60);
  return () => window.clearTimeout(t);
 }, [verses, libro, cap]);

 useEffect(() => {
  const id = pendingElId.current;
  if (!id || typeof window === "undefined") return;
  const t = window.setTimeout(() => {
   const el = document.getElementById(id);
   if (!el) return;
   pendingElId.current = null;
   el.scrollIntoView({ behavior: "smooth", block: "center" });
  }, 80);
  return () => window.clearTimeout(t);
 }, [libro, cap, shown?.notes, verses]);

 /** Deep linking: scrolls to and flashes the element referenced by the URL hash. */
 useEffect(() => {
  if (typeof window === "undefined") return;
  const raw = (hash || window.location.hash).replace(/^#/, "");
  if (!raw) return;
  const t = window.setTimeout(() => {
   // "#notas" and the older notes anchors all point at the single notes section.
   const isNotes = raw === "notas" || raw.startsWith("note") || raw.startsWith("study-notes");
   const el = document.getElementById(isNotes ? "study-notes" : raw);
   if (!el) return;
   // Sections and the notes block are taller than the screen, so they align to the top instead.
   const isNoteSection = raw.startsWith("nota-");
   el.scrollIntoView({ behavior: "smooth", block: isNotes || isNoteSection ? "start" : "center" });
   const verseMatch = /^verse-(\d+)$/.exec(raw);
   if (verseMatch) {
    const n = Number(verseMatch[1]);
    setFlashVerse(n);
    window.setTimeout(() => setFlashVerse((c) => (c === n ? null : c)), 2400);
   } else if (isNoteSection) {
    setFlashNoteId(raw);
    window.setTimeout(() => setFlashNoteId((c) => (c === raw ? null : c)), 2400);
   } else {
    setFlashNotes(true);
    window.setTimeout(() => setFlashNotes(false), 2400);
   }
  }, 120);
  return () => window.clearTimeout(t);
 }, [hash, libro, cap, verses, shown?.notes]);

 // Notes render only when the chapter has some; otherwise say why the pane is empty.
 const renderNotes = () => {
  if (hasNotes)
   return (
    <StudyNoteCard
     notes={noteSections}
     translation={lang}
     flashedId={flashNoteId}
     onRefClick={goToReference}
     onVerseClick={scrollToVerse}
    />
   );
  const message = notesPending
   ? t.verse.loading
   : !shown || shown.notes === null
     ? shown?.offline
       ? t.reader.notesNotSaved
       : t.reader.loadError
     : otherNotesExist
       ? t.reader.notesOnlyOther
       : t.reader.noNotes;
  return (
   <p data-nosnippet className="text-sm text-muted-foreground">
    {message}
   </p>
  );
 };
 const changeTranslation = (next: typeof lang) => {
  saveTranslation(next);
  void navigate({ href: readerPath(next, bookId, chapter) + window.location.hash });
 };

 const goTo = (nextBook: number, nextChapter: number) => {
  const target = BOOKS.find((b) => b.bookid === nextBook);
  if (!target) return;
  void navigate({ href: readerPath(lang, target.bookid, nextChapter) });
  if (typeof window !== "undefined") window.scrollTo({ top: 0, behavior: "smooth" });
 };

 const goToVerse = (bookName: string, nextChapter: number, verse: number) => {
  if (bookName === book.name && nextChapter === chapter) {
   window.setTimeout(() => scrollToVerse(verse), 0);
   return;
  }
  const targetId = bookIdOf(bookName);
  if (targetId === null) return;
  pendingVerse.current = verse;
  void navigate({ href: readerPath(lang, targetId, nextChapter) });
 };

 const goToReference = (ref: {
  book: string;
  chapter: number;
  verse: number;
  originId?: string;
 }) => {
  if (!BOOKS.some((b) => b.name === ref.book)) return;
  setMobileTab("text");
  setHistory((h) => [
   ...h,
   {
    book: book.name,
    chapter,
    verse: 1,
    ...(ref.originId ? { originId: ref.originId } : {}),
   },
  ]);
  goToVerse(ref.book, ref.chapter, ref.verse);
 };

 const goBack = () => {
  const last = history[history.length - 1];
  if (!last) return;
  setHistory((h) => h.slice(0, -1));
  if (last.originId) {
   if (last.book === book.name && last.chapter === chapter) {
    const el = document.getElementById(last.originId);
    if (el) {
     el.scrollIntoView({ behavior: "smooth", block: "center" });
     return;
    }
   }
   pendingElId.current = last.originId;
   const lastId = bookIdOf(last.book);
   if (lastId !== null) void navigate({ href: readerPath(lang, lastId, last.chapter) });
   return;
  }
  goToVerse(last.book, last.chapter, last.verse);
 };

 const lastOrigin = history[history.length - 1];
 const prev = () => {
  if (chapter > 1) return goTo(bookId, chapter - 1);
  const prevBook = BOOKS[bookId - 2];
  if (prevBook) goTo(prevBook.bookid, 1);
 };

 const next = () => {
  if (chapter < chapterCount) return goTo(bookId, chapter + 1);
  const nextBook = BOOKS[bookId];
  if (nextBook) goTo(nextBook.bookid, 1);
 };

 return (
  <div className="patmos-reader min-h-screen bg-background">
   <div
    aria-hidden
    className={`fixed inset-x-0 top-0 z-50 h-[2px] origin-left bg-[#000f37] transition-opacity duration-200 dark:bg-white ${
     loading ? "opacity-100" : "opacity-0"
    }`}
   />
   <SiteHeader />


   <div
    ref={toolbarRef}
    data-nosnippet
    data-reader-toolbar
    className="sticky top-0 z-30 bg-background/95 py-2 backdrop-blur-md max-md:pt-0 sm:top-[64px] sm:bg-background/70 lg:top-[68px]"
   >
    <nav className="mx-auto flex max-w-7xl items-center px-4 max-md:h-12 max-md:items-stretch sm:px-6 md:gap-4 lg:gap-0 relative max-md:before:top-0 max-md:after:pointer-events-none max-md:after:absolute max-md:after:inset-x-4 max-md:after:bottom-0 max-md:after:h-px max-md:after:bg-(--patmos-hairline) sm:max-md:after:inset-x-6 before:pointer-events-none before:absolute before:inset-x-4 before:-top-2 before:h-px before:bg-(--patmos-hairline) sm:before:inset-x-6 lg:after:absolute lg:after:inset-x-6 lg:after:-bottom-2 lg:after:h-px lg:after:bg-(--patmos-hairline)">
     <div className="flex min-w-0 items-center max-md:flex-1 max-md:items-stretch md:gap-2 lg:gap-0">
      <Selector
       label={t.reader.book}
       value={bookId}
       options={BOOKS.map((b) => ({
        value: b.bookid,
        label: bookName(b, lang),
        aliases: b.name === "Revelación" ? ["Apocalipsis", "Apocalypse"] : undefined,
       }))}
       onSelect={(v) => goTo(v, 1)}
       searchable
       searchPlaceholder={t.reader.searchBook}
       emptyMessage={t.reader.noBooksFound}
       clearLabel={t.reader.clearSearch}
       className="min-w-0 !shrink max-md:flex-1"
      />
      <span aria-hidden="true" className="-my-2 hidden h-[60px] w-px shrink-0 bg-(--patmos-hairline) lg:block" />
      <Selector
       label={t.reader.chapter}
       value={chapter}
       options={Array.from({ length: chapterCount }, (_, i) => ({
        value: i + 1,
        label: String(i + 1),
       }))}
       onSelect={(v) => goTo(bookId, v)}
       className="max-md:min-w-[4.5rem] max-md:justify-center"
       columns={5}
       groupByTestament={false}
       itemClassName="text-base font-medium"
      />
      {lastOrigin ? (
       <button
        type="button"
        onClick={goBack}
        className="ml-2 hidden cursor-pointer lg:mx-4 whitespace-nowrap text-sm font-medium text-[#000f37] underline underline-offset-4 decoration-[#000f37] dark:text-[#ffffff] dark:decoration-[#ffffff] sm:inline sm:max-md:ml-0 sm:max-md:flex sm:max-md:items-center sm:max-md:border-r sm:max-md:border-(--patmos-hairline) sm:max-md:px-3"
       >
        {t.reader.back}
       </button>
      ) : null}
     </div>

     <div className="flex shrink-0 items-center max-md:items-stretch md:gap-1">
      <span aria-hidden="true" className="-my-2 mr-2 hidden h-[60px] w-px shrink-0 bg-(--patmos-hairline) lg:block" />
      <button
       type="button"
       onClick={prev}
       aria-label={t.reader.prevChapter}
       className="grid h-11 w-9 cursor-pointer place-items-center rounded-md text-muted-foreground outline-none transition-colors hover:bg-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring sm:w-10 max-md:h-12 max-md:w-10 max-md:rounded-none max-md:border-r max-md:border-(--patmos-hairline) max-md:hover:bg-[#000f37]/[0.045] max-md:active:bg-[#000f37]/[0.08] dark:max-md:hover:bg-white/[0.06] dark:max-md:active:bg-white/[0.1]"
      >
       <ChevronLeft className="h-[18px] w-[18px]" />
      </button>
      <button
       type="button"
       onClick={next}
       aria-label={t.reader.nextChapter}
       className="grid h-11 w-9 cursor-pointer place-items-center rounded-md text-muted-foreground outline-none transition-colors hover:bg-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring sm:w-10 max-md:h-12 max-md:w-10 max-md:rounded-none max-md:border-r max-md:border-(--patmos-hairline) max-md:hover:bg-[#000f37]/[0.045] max-md:active:bg-[#000f37]/[0.08] dark:max-md:hover:bg-white/[0.06] dark:max-md:active:bg-white/[0.1]"
      >
       <ChevronRight className="h-[18px] w-[18px]" />
      </button>
     </div>

     <ReaderOptions
      bookid={bookId}
      bookLabel={bookName(book, lang)}
      lang={lang}
      notesLang={notesLang}
      servedOffline={page.offline === true}
      onTranslationChange={changeTranslation}
     />
    </nav>

    {/* Below lg: text, notes and Ask Patmos as tabs, so nothing floats over the reading text. */}
    <div className="relative mx-auto mt-1 flex max-w-7xl gap-4 px-4 max-[359px]:gap-3 after:pointer-events-none after:absolute after:inset-x-4 after:bottom-0 after:h-px after:bg-(--patmos-hairline) sm:px-6 sm:after:inset-x-6 lg:hidden">
     {(["text", "notes"] as const).map((tab) => (
      <button
       key={tab}
       type="button"
       onClick={() => selectMobileTab(tab)}
       className={`whitespace-nowrap border-b-2 py-2.5 text-[13px] transition-colors sm:text-sm ${
        mobileTab === tab ? "border-foreground font-medium text-foreground" : "border-transparent text-muted-foreground hover:text-foreground"
       }`}
      >
       {tab === "text" ? t.reader.tabText : t.reader.tabNotes}
      </button>
     ))}
     <button
      type="button"
      data-consulta-tab=""
      onPointerEnter={preloadConsultaOnline}
      onFocus={preloadConsultaOnline}
      onClick={openConsultaPanel}
      className="ml-auto flex items-center gap-1.5 whitespace-nowrap py-2.5 text-[13px] sm:text-sm text-muted-foreground transition-colors hover:text-foreground"
     >
      <MessageSquare className="h-3.5 w-3.5 shrink-0 max-[359px]:hidden" aria-hidden="true" />
      {t.reader.consulta}
     </button>
     {lastOrigin ? (
      <button type="button" onClick={goBack} className="whitespace-nowrap text-sm font-medium text-foreground underline underline-offset-4 sm:hidden">
       {t.reader.back}
      </button>
     ) : null}
    </div>
   </div>

   <main id="reader-content" className="mx-auto grid max-w-7xl grid-cols-1 gap-0 px-6 pb-6 pt-4 sm:pt-6 lg:pb-0 lg:pt-0 lg:grid-cols-[minmax(0,38fr)_minmax(0,62fr)] lg:items-start lg:gap-12">
     <article id="bible-text-section" className="min-w-0 scroll-mt-[8rem] lg:-mr-12 lg:self-stretch lg:border-r lg:border-(--patmos-hairline) lg:pr-12 lg:pt-6 lg:pb-6">
      <div className="mb-6 flex flex-wrap items-baseline justify-between gap-2 pb-3 lg:h-[4.5rem] lg:content-end">
       <div className="flex min-w-0 flex-1 items-baseline justify-between gap-4">
        <h1 className="text-3xl font-bold tracking-tight text-foreground dark:text-white sm:text-4xl">
         {bookName(book, lang)} {chapter}
        </h1>
        <span
         className="text-xs uppercase tracking-widest text-muted-foreground/80 select-none sm:text-sm"
         style={{ fontFamily: "Georgia, Charter, 'Times New Roman', serif" }}
        >
         {TRANSLATIONS[lang]}
        </span>
       </div>
      </div>

      <div
       className={`mt-8 transition-opacity duration-200 lg:mt-6 ${
        loading ? "pointer-events-none opacity-40" : "opacity-100"
       } ${mobileTab === "notes" ? "hidden lg:block" : ""}`}
      >
       <div className="space-y-1.5 tracking-[-0.01em] text-foreground">
         {verses.map((v) => {
          const noteContent = marks.notes[v.verse]?.content;
          return (
          <VerseText
           key={v.verse}
           verse={v}
           flashing={flashVerse === v.verse}
           {...(marks.highlights[v.verse]
            ? { highlightClass: HIGHLIGHT_CLASS[marks.highlights[v.verse]!.color] }
            : {})}
           selected={selectedVerses.includes(v.verse)}
           hasNote={!!marks.notes[v.verse]}
           {...(noteContent
            ? { notePreview: truncateWords(noteContent, 12) }
            : {})}
           onSelect={() => {
            setOpenNoteVerse(null);
            setSelectedVerses((cur) =>
             cur.includes(v.verse)
              ? cur.filter((n) => n !== v.verse)
              : [...cur, v.verse].sort((a, b) => a - b),
            );
           }}
           onOpenNote={() => {
            const note = marks.notes[v.verse];
            setSelectedVerses(note?.verses?.length ? [...note.verses] : [v.verse]);
            setOpenNoteVerse(v.verse);
           }}
           />
          );
         })}
       </div>
      </div>

     </article>

    {/* One notes section for every breakpoint: stacked under the text on mobile, a sticky column beside it on lg+. */}
     {/* Notes are the main column on lg+: the text scrolls in its own box, with Ask Patmos at their end. */}
     <div className={`min-w-0 lg:sticky lg:top-[8rem] lg:flex lg:h-[calc(100vh-8rem)] lg:flex-col ${mobileTab === "notes" ? "block" : "hidden"}`}>
     <div className="relative min-h-0 lg:flex-1">
     <section
      id="study-notes"
      ref={notesScrollRef}
      onScroll={updateScrollFades}
      data-fade-top={canScrollUp || undefined}
      data-fade-bottom={canScrollDown || undefined}
      aria-labelledby="study-notes-heading"
      className="notes-fade scroll-mt-[8rem] pt-0 lg:h-full lg:overflow-y-auto lg:pb-8 lg:pl-8 lg:pt-6 scrollbar-none"
     >
       <div className="mb-6 lg:flex lg:h-[4.5rem] lg:flex-col lg:justify-end lg:pb-3">
        <h2 id="study-notes-heading" className="hidden text-lg font-bold text-foreground lg:block lg:text-[20px]">
         {t.reader.tabNotes}
        </h2>
        {hasNotes ? <p className="mt-1 text-xs tracking-wide text-muted-foreground">{t.funnel.notesSubtitle}</p> : null}
       </div>
       <div
        className={`space-y-6 transition-opacity duration-200 ${
         loading ? "pointer-events-none opacity-40" : "opacity-100"
        } ${flashNotes ? "flash-target" : ""}`}
       >
        {renderNotes()}
       </div>
       {/* Cards match the notes text width. Ask Patmos also shows on chapters without notes: it is the way in on desktop. */}
       <div className="reader-scaled mt-10 [--reader-base:1rem] lg:pr-[max(0px,calc(100%-64ch))]">
        <AskPatmosCard
         key={`${bookId}-${chapter}`}
         title={t.funnel.explore(`${bookName(book, notesLang)} ${chapter}`)}
         placeholder={t.funnel.askPlaceholder}
         shortPlaceholder={t.funnel.askPlaceholderShort}
         submitLabel={t.funnel.askSubmit}
         chips={t.funnel.pills(bookName(book, notesLang), chapter).map((prompt, i) => ({
          label: t.funnel.chips[i] ?? prompt,
          prompt,
         }))}
         onAsk={(question, chipIndex) => {
          const chip = chipIndex === undefined ? undefined : CHIP_KEYS[chipIndex];
          return askPatmos(question, chip ? { source: "card_chip", chip } : { source: "card_input" });
         }}
         onOpen={openConsultaForQuestion}
         onPreload={preloadConsultaOnline}
        />
        {hasNotes && !userId ? (
         <div className="mt-8 rounded-xl bg-muted/70 p-5 sm:p-6 dark:bg-card">
          <h3 className="text-lg font-semibold text-foreground" style={{ fontFamily: "Georgia, Charter, 'Times New Roman', serif" }}>
           {t.funnel.conversionTitle}
          </h3>
          <ul className="mt-4 space-y-2 text-sm text-foreground/85">
           {t.funnel.conversionPoints.map((point) => (
            <li key={point} className="flex items-start gap-2">
             <Check className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
             <span>{point}</span>
            </li>
           ))}
          </ul>
          <button
           type="button"
           onClick={() => openAuth("signup")}
           className="mt-5 w-full rounded-lg bg-foreground px-4 py-2.5 text-xs font-medium text-background transition-opacity hover:opacity-90 sm:w-auto"
          >
           {t.funnel.conversionCta}
          </button>
         </div>
        ) : null}
       </div>
     </section>
     </div>
     </div>
   </main>

   <div data-nosnippet className="relative w-full max-w-7xl mx-auto px-4 sm:px-6 pt-3 before:absolute before:inset-x-4 before:top-0 before:h-px before:bg-(--patmos-hairline) sm:before:inset-x-6">
    <EtsyArtCarousel />
   </div>

   <footer className="mt-20 border-t-0 border-border py-8 text-center text-xs leading-relaxed text-muted-foreground sm:text-sm sm:leading-normal">
    <div className="mx-auto max-w-7xl px-4 sm:px-6">
     © Patmos 2026 ·{" "}{t.footer.rights}
    </div>
   </footer>

   {selectedVerses.length > 0 ? (
    <VerseActionBar
     userId={userId}
     book={book.name}
     chapter={chapter}
     translation={lang}
    selection={selectedVerses.map((n) => ({
      verse: n,
      text: verses.find((v) => v.verse === n)?.text ?? "",
     }))}
     marks={marks}
     initialNoteOpen={openNoteVerse !== null}
     key={`note-${openNoteVerse ?? "none"}`}
     onClose={() => {
      setSelectedVerses([]);
      setOpenNoteVerse(null);
     }}
     onRequireAuth={() => openAuth("signin")}
     onAsk={() =>
      askPatmos(t.funnel.verseQuestion(bookName(book, notesLang), chapter + ":" + formatVerseList(selectedVerses)), {
        source: "verse_toolbar_prefill",
      })
     }
    />
   ) : null}


   <LazyConsultaPatmos
    key={consultaKey}
    initialQuestion={consultaQuestion}
    autoSend={consultaAutoSend}
    origin={consultaOrigin}
    onAutoSent={() => {
     setConsultaAutoSend(false);
     setConsultaQuestion("");
    }}
    open={consultaOpen}
    onOpenChange={setConsultaOpen}
    userId={userId}
    book={book.name}
    translation={lang}
    chapter={chapter}
    verses={selectedVerses}
    chapterText={verses.map((v) => `${v.verse} ${v.text}`).join("\n")}
    chapterNotes={plainText(notesToHtml(noteSections))}
    onRequireAuth={() => {
     setConsultaOpen(false);
     openAuth("signin");
    }}
   />

   <AuthModal open={authOpen} onOpenChange={setAuthOpen} defaultTab={authTab} subtitle={authContext} />
  </div>
 );
}
