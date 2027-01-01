import { useEffect, useState } from "react";
import { trackEvent } from "@/lib/analytics";
import { createFileRoute, Link, useNavigate, useSearch } from "@tanstack/react-router";
import { ArrowRight, ArrowUpRight, BookOpen, Compass, Flame, MessageSquare, ScrollText, type LucideIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { LazyConsultaPatmos, preloadConsulta } from "@/components/reader/consulta-patmos-lazy";
import { useQuery } from "@tanstack/react-query";
import { notesCoverageQuery, type NotesCoverage } from "@/lib/bible-notes";
import metaEs from "@/data/meta_es.json";
import metaEn from "@/data/meta_en.json";
import { isDemoUser, useAuth } from "@/components/auth/auth-provider";
import { AuthModal } from "@/components/auth/auth-modal";
import { EBOOK_COVER, EBOOK_TITLE } from "@/lib/ebook";
import { getDailyVerse } from "@/data/daily-verses";

import { BOOKS, CHAPTER_COUNTS, bookFromSlug, bookName, slugifyBook, type BookInfo } from "@/lib/bible";
import { SiteHeader } from "@/components/reader/site-header";
import { PUBLIC_PAGE_HEADERS, seoHead } from "@/lib/seo";
import { useI18n } from "@/i18n";
import { readerLinkProps } from "@/lib/reader-links";
import { useTranslationLang } from "@/hooks/use-translation";

export const Route = createFileRoute('/dashboard')({
  staticData: { sitemap: false },
  validateSearch: ({ consulta }: { consulta?: unknown }): { consulta?: "chat" | "history" | undefined } => ({
    consulta: consulta === "chat" || consulta === "history" ? consulta : undefined,
  }),
  headers: () => PUBLIC_PAGE_HEADERS,
  head: () =>
    seoHead({
      title: "Biblia de Estudio Patmos — Reina Valera 1865 con Comentario Bíblico",
      description:
        "Lee la Reina Valera 1865 y la KJV con comentario bíblico versículo a versículo, notas de estudio, tipología, referencias cruzadas y enfoque dispensacional.",
      canonical: "/dashboard",
      noindex: "nofollow",
    }),
  component: Home,
});

/** Free e-book banner on the home page; temporarily hidden. */
const SHOW_EBOOK_BANNER = false;

/**
 * Bundled snapshot of which chapters have notes (scripts/build-notes-meta.mjs). It renders the grid
 * in the server HTML and on first paint, before the live coverage arrives from Supabase.
 */
const NOTES_META: Record<"es" | "en", NotesCoverage> = {
  es: metaEs.chapters,
  en: metaEn.chapters,
};

/** Whether every chapter of a book has at least one study note (global editorial coverage). */
function hasCompleteNotes(coverage: NotesCoverage, book: BookInfo) {
  const total = CHAPTER_COUNTS[book.bookid] ?? 0;
  return total > 0 && (coverage[book.bookid]?.length ?? 0) >= total;
}

/** First NT book id: Mateo. Everything before it is the Old Testament. */
const FIRST_NT_BOOKID = 40;
const OT_BOOKS = BOOKS.filter((b) => b.bookid < FIRST_NT_BOOKID);
const NT_BOOKS = BOOKS.filter((b) => b.bookid >= FIRST_NT_BOOKID);

const FEATURED = [
  { key: "newTestament", Icon: BookOpen, slug: "mateo", count: NT_BOOKS.length },
  { key: "genesis", Icon: Compass, slug: "genesis", count: CHAPTER_COUNTS[1] ?? 0 },
  { key: "isaiah", Icon: ScrollText, slug: "isaias", count: CHAPTER_COUNTS[23] ?? 0 },
  { key: "daniel", Icon: Flame, slug: "daniel", count: CHAPTER_COUNTS[27] ?? 0 },
] as const satisfies readonly { key: "newTestament" | "genesis" | "isaiah" | "daniel"; Icon: LucideIcon; slug: string; count: number }[];

function Home() {
  const { user, loading: authLoading } = useAuth();
  const { t, lang } = useI18n();
  const translation = useTranslationLang();
  const dailyVerse = getDailyVerse(new Date(), lang);
  const navigate = useNavigate({ from: "/dashboard" });
  const search = useSearch({ from: "/dashboard" });
  const [signupOpen, setSignupOpen] = useState(false);
  const [testament, setTestament] = useState<"ot" | "nt">("ot");
  const [consultaOpen, setConsultaOpen] = useState(false);
  const [consultaView, setConsultaView] = useState<"chat" | "history">("chat");
  const [consultaKey, setConsultaKey] = useState(0);
  
  // Live coverage (book/chapter pairs from bible_notes) loads in the background after mount and
  // replaces the snapshot, so notes imported since the snapshot still show up. It waits until the
  // browser is idle so it doesn't compete with hydration.
  const [idle, setIdle] = useState(false);
  
  useEffect(() => {
    if ("requestIdleCallback" in window) {
      const id = window.requestIdleCallback(() => setIdle(true), { timeout: 3000 });
      return () => window.cancelIdleCallback(id);
    }
    const id = setTimeout(() => setIdle(true), 1500);
    return () => clearTimeout(id);
  }, []);
  
  const { data: liveCoverage } = useQuery({ ...notesCoverageQuery(lang), enabled: idle });
  const coverage = liveCoverage ?? NOTES_META[lang];

  const [last, setLast] = useState<{ libro: string; cap: string }>({
    libro: "genesis",
    cap: "1",
  });

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem("rv1865:last");
      if (!raw) return;
      const parsed = JSON.parse(raw) as { libro?: string; cap?: string | number };
      // Older entries stored the display name ("Éxodo"); bookFromSlug accepts names and slugs.
      const book = parsed?.libro ? bookFromSlug(parsed.libro) : undefined;
      const cap = Math.floor(Number(parsed?.cap));
      if (book && cap >= 1) setLast({ libro: slugifyBook(book.name), cap: String(cap) });
    } catch {
      /* ignore */
    }
  }, []);

  useEffect(() => {
    // "/dashboard?consulta=history" (account menu) or "/dashboard?consulta=chat" (links from other pages) opens the panel.
    if (search.consulta === "history" || search.consulta === "chat") {
      setConsultaView(search.consulta);
      setConsultaKey((k) => k + 1);
      setConsultaOpen(true);
    }
  }, [search.consulta]);

  // Once per opening of the chat, after the session is known so `signed_in` is right.
  useEffect(() => {
    if (!consultaOpen || consultaView !== "chat" || authLoading) return;
    trackEvent("ask_patmos_open", { source: "other", ui_lang: lang, signed_in: Boolean(user) });
  }, [consultaOpen, consultaKey, authLoading]);

  const lastBook = bookName(bookFromSlug(last.libro) ?? BOOKS[0]!, lang);

  return (
    <div className="min-h-screen bg-background">
      <SiteHeader />
  
      <main className="mx-auto max-w-6xl px-6">
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-4 pt-8 mb-8 md:pt-10 items-stretch">
          <div className="lg:col-span-8 flex flex-col">
            <div className="rounded-xl border-0 dark:border-transparent bg-muted/70 dark:bg-card text-card-foreground p-5 flex flex-col justify-between shadow-none transition-colors h-full">
              <div className="flex flex-wrap items-center justify-between gap-2.5">
                <span className="text-[11px] font-semibold tracking-wider uppercase text-muted-foreground">{t.dashboard.verseOfDayLabel}</span>
                <a href={dailyVerse.readerUrl} className="text-xs font-medium text-muted-foreground hover:text-foreground transition-colors inline-flex items-center gap-1">
                  <span>{dailyVerse.reference} · {dailyVerse.version}</span><ArrowUpRight aria-hidden="true" className="h-3 w-3 shrink-0 opacity-70" />
                </a>
              </div>
              <p className="mt-3 font-literata text-base sm:text-lg md:max-w-prose md:text-base italic text-foreground/90 leading-relaxed md:leading-snug font-bold">
                “{dailyVerse.text}”
              </p>
            </div>
          </div>
          <div className="lg:col-span-4 flex flex-col">
            <div className="rounded-xl border-0 dark:border-transparent bg-muted/70 dark:bg-card text-card-foreground p-5 flex flex-col justify-between shadow-none transition-colors h-full">
              <div>
                <p className="text-[11px] font-semibold tracking-wider uppercase text-muted-foreground">{t.dashboard.activeSessionLabel}</p>
                <p className="text-sm sm:text-base font-medium text-foreground mt-1">
                  {lastBook} {last.cap}
                </p>
              </div>
              <div className="mt-4 flex flex-col gap-2 w-full">
                <Link
                  {...readerLinkProps(translation, last.libro, Number(last.cap))}
                  className="w-full h-9 rounded-lg font-medium text-xs sm:text-sm bg-neutral-900 text-white hover:bg-neutral-800 dark:bg-white dark:text-neutral-950 dark:hover:bg-neutral-100 flex items-center justify-center gap-2 transition-colors shadow-none border-0"
                >
                  <BookOpen className="size-4" aria-hidden="true" /> {t.home.continueReading}
                </Link>
                <Button variant="outline" className="w-full h-9 rounded-lg font-medium text-xs sm:text-sm border border-border bg-background shadow-none hover:bg-accent hover:text-accent-foreground text-foreground flex items-center justify-center gap-2 transition-colors" onPointerEnter={preloadConsulta} onFocus={preloadConsulta} onClick={() => { setConsultaView("chat"); setConsultaKey((k) => k + 1); setConsultaOpen(true); }}>
              <MessageSquare /> {t.home.askPatmos}
            </Button>
              </div>
            </div>
          </div>
        </section>

  
        {/* Banner del E-book gratuito — oculto temporalmente; poner SHOW_EBOOK_BANNER en true para reactivarlo */}
        {SHOW_EBOOK_BANNER && !isDemoUser(user) && (
          <section className="border-y border-border py-8 sm:py-10" aria-label={t.home.ebookRegion}>
            <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-start gap-4 sm:items-center">
                <img
                  src={EBOOK_COVER}
                  alt={EBOOK_TITLE}
                  className="h-20 w-14 shrink-0 rounded-none object-cover shadow-md"
                  loading="lazy"
                />
                
                <div className="min-w-0 text-left">
                  <span className="text-[11px] font-semibold uppercase text-primary">
                    {t.home.ebookEyebrow}
                  </span>
                  <p className="mt-2 text-sm leading-relaxed text-foreground sm:text-[15px]">
                    {t.home.ebookPitchBefore} <span className="font-semibold">"{EBOOK_TITLE}"</span> {t.home.ebookPitchAfter}
                  </p>
                </div>
              </div>
  
              {lang === "es" && (              <Button
                asChild
                className="h-10 w-full shrink-0 rounded-lg px-5 sm:w-auto dark:border-transparent dark:bg-white dark:text-slate-900 hover:dark:bg-slate-100"
              >
                <Link to="/libros">
                  {t.home.booksCta} <ArrowRight />
                </Link>
              </Button>)}
            </div>
          </section>
        )}

        <section className="pb-10" aria-labelledby="where-to-start">
          <h2 id="where-to-start" className="mb-4 text-xl font-semibold text-foreground">{t.dashboard.whereToStart}</h2>
          <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {FEATURED.map(({ key, Icon, slug, count }) => {
              const copy = t.dashboard.featured[key];
              return (
                <li key={key}>
                  <Link
                    {...readerLinkProps(translation, slug, 1)}
                    className="group flex h-full flex-col gap-4 rounded-xl border-0 bg-muted/70 p-4 transition-all hover:-translate-y-0.5 hover:bg-muted dark:bg-card dark:hover:bg-popover"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <Icon className="h-5 w-5 text-muted-foreground transition-colors group-hover:text-foreground" aria-hidden="true" />
                      <span className="shrink-0 rounded-full border border-emerald-200 bg-emerald-100 px-2 py-0.5 text-xs font-semibold text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300">
                        {copy.badge}
                      </span>
                    </div>
                    <div>
                      <p className="text-[15px] font-semibold leading-tight text-foreground">{copy.title}</p>
                      <p className="mt-1 text-xs text-muted-foreground">{copy.subtitle(count)}</p>
                    </div>
                  </Link>
                </li>
              );
            })}
          </ul>
        </section>

        <section className="pb-24" aria-labelledby="explore-books">
          <Tabs value={testament} onValueChange={(value) => setTestament(value as "ot" | "nt")}>
            <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
              <div>
                <h2 id="explore-books" className="text-xl font-semibold text-foreground">{t.dashboard.exploreTitle}</h2>
                <p className="mt-1 text-sm text-muted-foreground">{t.dashboard.exploreSubtitle}</p>
              </div>
              <TabsList>
                <TabsTrigger value="ot">{t.dashboard.oldTestament}</TabsTrigger>
                <TabsTrigger value="nt">{t.dashboard.newTestament}</TabsTrigger>
              </TabsList>
            </div>
            {([["ot", OT_BOOKS], ["nt", NT_BOOKS]] as const).map(([id, books]) => (
              <TabsContent key={id} value={id} className="mt-0">
                <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
                  {books.map((book) => (
                    <li key={book.bookid}>
                      <BookCard book={book} complete={hasCompleteNotes(coverage, book)} />
                    </li>
                  ))}
                </ul>
              </TabsContent>
            ))}
          </Tabs>
        </section>
      </main>
      
      <AuthModal open={signupOpen} onOpenChange={setSignupOpen} defaultTab="signup" />
      <LazyConsultaPatmos key={consultaKey} open={consultaOpen} onOpenChange={(open) => {
        setConsultaOpen(open);
        if (!open && search.consulta) void navigate({ to: "/dashboard", search: (prev: any) => ({ ...prev, consulta: undefined }), replace: true });
      }} userId={user?.id ?? null} book="" chapter={0} verses={[]} initialScope="bible" initialView={consultaView} onRequireAuth={() => { setConsultaOpen(false); setSignupOpen(true); }} />

      <footer className="border-border py-8 text-center text-xs leading-relaxed text-muted-foreground sm:text-sm">
        <div className="mx-auto max-w-6xl px-6">
          © Patmos 2026 ·{" "}{t.footer.rights}
        </div>
      </footer>
    </div>
  );
}

function BookCard({ book, complete }: { book: BookInfo; complete: boolean }) {
  const { t, lang } = useI18n();
  const translation = useTranslationLang();

  return (
    <Link
      {...readerLinkProps(translation, slugifyBook(book.name), 1)}
      className="group flex h-full flex-col gap-1 rounded-lg border border-border bg-transparent px-3 py-2.5 transition-all hover:-translate-y-0.5 hover:border-foreground/25"
    >
      <span className="truncate text-sm font-semibold leading-tight text-foreground">{bookName(book, lang)}</span>
      <span className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
        {t.dashboard.chaptersShort(CHAPTER_COUNTS[book.bookid] ?? 0)}
        {complete ? (
          <span
            role="img"
            aria-label={t.dashboard.completeNotesTitle}
            title={t.dashboard.completeNotesTitle}
            className="h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-500"
          />
        ) : null}
      </span>
    </Link>
  );
}
