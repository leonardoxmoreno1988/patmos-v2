import { BOOKS, CHAPTER_COUNTS, bookFromSlug } from "./bible";

export interface ScriptureRef {
  book: string;
  chapter: number;
  /** First verse of the reference ("Mateo 27:50-51" -> 50). */
  verse: number;
  /** Last verse of a range ("Mateo 27:50-51" -> 51); absent for a single verse. */
  verseEnd?: number;
}

/** The last verse of a range label ("Éxodo 30:11-16" -> 16); undefined for a single verse. */
export function rangeEndOf(text: string): number | undefined {
  const m = /[-–]\s*(\d+)\s*$/.exec(text);
  return m ? Number(m[1]) : undefined;
}

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const normBookName = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();

/** Legacy / alternate spellings mapped to the canonical book name (linkify regex keys). */
export const BOOK_ALIASES: Record<string, string> = {
  Salmo: "Salmos",
  Hechos: "Actos",
  "Hechos de los Apóstoles": "Actos",
  "Actos de los Apóstoles": "Actos",
  Apocalipsis: "Revelación",
  "Apocalipsis de Juan": "Revelación",
  "Cantar de los Cantares": "Cantares",
  "Cantares de Salomón": "Cantares",
};

/** Alternate book names (Spanish, English, accent-less) → canonical `BOOKS.name`. */
const BOOK_NAME_ALIASES: Array<[string, string]> = [
  // Spanish variations
  ["Apocalipsis", "Revelación"],
  ["Apocalipsis de Juan", "Revelación"],
  ["Salmo", "Salmos"],
  ["Hechos", "Actos"],
  ["Hechos de los Apóstoles", "Actos"],
  ["Actos de los Apóstoles", "Actos"],
  ["Cantar de los Cantares", "Cantares"],
  ["Cantares de Salomón", "Cantares"],
  ["Cantares de Salomon", "Cantares"],
  // English OT
  ["Genesis", "Génesis"],
  ["Exodus", "Éxodo"],
  ["Leviticus", "Levítico"],
  ["Numbers", "Números"],
  ["Deuteronomy", "Deuteronomio"],
  ["Joshua", "Josué"],
  ["Judges", "Jueces"],
  ["Ruth", "Rut"],
  ["1 Samuel", "1 Samuel"],
  ["2 Samuel", "2 Samuel"],
  ["I Samuel", "1 Samuel"],
  ["II Samuel", "2 Samuel"],
  ["1 Kings", "1 Reyes"],
  ["2 Kings", "2 Reyes"],
  ["I Kings", "1 Reyes"],
  ["II Kings", "2 Reyes"],
  ["1 Chronicles", "1 Crónicas"],
  ["2 Chronicles", "2 Crónicas"],
  ["I Chronicles", "1 Crónicas"],
  ["II Chronicles", "2 Crónicas"],
  ["Ezra", "Esdras"],
  ["Nehemiah", "Nehemías"],
  ["Esther", "Ester"],
  ["Job", "Job"],
  ["Psalms", "Salmos"],
  ["Psalm", "Salmos"],
  ["Proverbs", "Proverbios"],
  ["Ecclesiastes", "Eclesiastés"],
  ["Song of Solomon", "Cantares"],
  ["Song of Songs", "Cantares"],
  ["Canticles", "Cantares"],
  ["Isaiah", "Isaías"],
  ["Jeremiah", "Jeremías"],
  ["Lamentations", "Lamentaciones"],
  ["Ezekiel", "Ezequiel"],
  ["Daniel", "Daniel"],
  ["Hosea", "Oseas"],
  ["Joel", "Joel"],
  ["Amos", "Amós"],
  ["Obadiah", "Abdías"],
  ["Jonah", "Jonás"],
  ["Micah", "Miqueas"],
  ["Nahum", "Nahúm"],
  ["Habakkuk", "Habacuc"],
  ["Zephaniah", "Sofonías"],
  ["Haggai", "Hageo"],
  ["Zechariah", "Zacarías"],
  ["Malachi", "Malaquías"],
  // English NT
  ["Matthew", "Mateo"],
  ["Mark", "Marcos"],
  ["Luke", "Lucas"],
  ["John", "Juan"],
  ["Acts", "Actos"],
  ["Romans", "Romanos"],
  ["1 Corinthians", "1 Corintios"],
  ["2 Corinthians", "2 Corintios"],
  ["I Corinthians", "1 Corintios"],
  ["II Corinthians", "2 Corintios"],
  ["Galatians", "Gálatas"],
  ["Ephesians", "Efesios"],
  ["Philippians", "Filipenses"],
  ["Colossians", "Colosenses"],
  ["1 Thessalonians", "1 Tesalonicenses"],
  ["2 Thessalonians", "2 Tesalonicenses"],
  ["I Thessalonians", "1 Tesalonicenses"],
  ["II Thessalonians", "2 Tesalonicenses"],
  ["1 Timothy", "1 Timoteo"],
  ["2 Timothy", "2 Timoteo"],
  ["I Timothy", "1 Timoteo"],
  ["II Timothy", "2 Timoteo"],
  ["Titus", "Tito"],
  ["Philemon", "Filemón"],
  ["Hebrews", "Hebreos"],
  ["James", "Santiago"],
  ["1 Peter", "1 Pedro"],
  ["2 Peter", "2 Pedro"],
  ["I Peter", "1 Pedro"],
  ["II Peter", "2 Pedro"],
  ["1 John", "1 Juan"],
  ["2 John", "2 Juan"],
  ["3 John", "3 Juan"],
  ["I John", "1 Juan"],
  ["II John", "2 Juan"],
  ["III John", "3 Juan"],
  ["Jude", "Judas"],
  ["Revelation", "Revelación"],
  ["Apocalypse", "Revelación"],
];

const NORMALIZED_BOOK_LOOKUP = new Map<string, string>(
  [
    ...BOOKS.map((b) => [normBookName(b.name), b.name] as const),
    ...BOOK_NAME_ALIASES.map(([alias, canonical]) => [normBookName(alias), canonical] as const),
    ...Object.entries(BOOK_ALIASES).map(([alias, canonical]) => [normBookName(alias), canonical] as const),
  ],
);

/** Resolves a book name (any alias, English, accent-less) to a canonical `BOOKS.name`. */
export function resolveBookName(input: string): string | null {
  const key = normBookName(input);
  if (!key) return null;
  return NORMALIZED_BOOK_LOOKUP.get(key) ?? null;
}

export const canonicalBook = (name: string) => resolveBookName(name) ?? BOOK_ALIASES[name] ?? name;

// Spanish names, English (KJV) names and their aliases, longest first so "1 John" wins over "John".
const NAMES = [
  ...new Set([
    ...BOOKS.map((b) => b.name),
    ...Object.keys(BOOK_ALIASES),
    ...BOOK_NAME_ALIASES.map(([alias]) => alias),
  ]),
].sort((a, b) => b.length - a.length);

const REF_RE = new RegExp(
  `(^|[^\\p{L}\\p{N}])(${NAMES.map(escape).join("|")})\\s+(\\d+)(\\s*[:.]\\s*(\\d+)(\\s*[-–]\\s*\\d+)?)?`,
  "gu",
);

const SINGLE_CHAPTER_BOOKS = new Set(
  BOOKS.filter((b) => CHAPTER_COUNTS[b.bookid] === 1).map((b) => b.name),
);

/** "Jude 11" / "Judas 11" cites verse 11 of a one-chapter book, not chapter 11. */
function refTarget(book: string, chapter: string, verse: string | undefined) {
  if (!verse && SINGLE_CHAPTER_BOOKS.has(book)) return { chapter: "1", verse: chapter };
  return { chapter, verse };
}

const LINK_CLASS =
  "font-medium underline underline-offset-2 text-[#000f37] decoration-[#000f37] hover:text-[#000f37] hover:decoration-[#000f37] dark:text-[#ffffff] dark:decoration-[#ffffff] dark:hover:text-[#ffffff] dark:hover:decoration-[#ffffff] cursor-pointer";

export type ScriptureRefPart = string | (ScriptureRef & { label: string });

/** Splits plain text into text runs and scripture references (for the reader's study notes). */
export function splitScriptureRefs(text: string): ScriptureRefPart[] {
  const parts: ScriptureRefPart[] = [];
  let last = 0;
  for (const m of text.matchAll(REF_RE)) {
    const [match, pre = "", book = "", chapter = "", , verse, range] = m;
    const start = m.index + pre.length;
    if (start > last) parts.push(text.slice(last, start));
    const target = canonicalBook(book);
    const label = verse
      ? `${book} ${chapter}:${verse}${range ? String(range).replace(/\s/g, "") : ""}`
      : `${book} ${chapter}`;
    const to = refTarget(target, chapter, verse);
    const end = verse ? rangeEndOf(label) : undefined;
    parts.push({
      book: target,
      chapter: Number(to.chapter),
      verse: Number(to.verse ?? 1),
      label,
      ...(end !== undefined && end > Number(verse) ? { verseEnd: end } : {}),
    });
    last = m.index + match.length;
  }
  if (last < text.length) parts.push(text.slice(last));
  return parts;
}

const slug = (name: string) =>
  name
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

/** Turns scripture references in Markdown text into Spanish reader links (skips existing links). */
export function linkifyScriptureMarkdown(md: string): string {
  return md
    .split(/(\[[^\]]*\]\([^)]*\))/g)
    .map((part) => {
      if (part.startsWith("[")) return part;
      return part.replace(REF_RE, (match, pre, book, chapter, _v, verse, range) => {
        const target = canonicalBook(book);
        if (!BOOKS.some((b) => b.name === target)) return match;
        const label = verse
          ? `${book} ${chapter}:${verse}${range ? String(range).replace(/\s/g, "") : ""}`
          : `${book} ${chapter}`;
        const to = refTarget(target, chapter, verse);
        return `${pre}[${label}](/leer/${slug(target)}/${to.chapter}${to.verse ? `#verse-${to.verse}` : ""})`;
      });
    })
    .join("");
}

const escapeAttr = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");

/**
 * The verse a hand-written chapter link names in its text ("Génesis 6:1-4" -> `/leer/genesis/6`),
 * or undefined when the text names none, or another book or chapter than the link.
 */
function verseFromLabel(book: string, chapter: string, label: string): string | undefined {
  const [match] = label.matchAll(REF_RE);
  if (!match) return undefined;
  const [, , name, labelChapter, , verse] = match;
  const target = refTarget(canonicalBook(name!), labelChapter!, verse);
  return canonicalBook(name!) === book && target.chapter === chapter ? target.verse : undefined;
}

/**
 * Adds `data-ref-*` (and the shared underline class when missing) to static `/leer/...`
 * anchors so client hydration can attach the verse HoverCard / sheet. Spanish RV1865 only.
 */
export function annotateScriptureAnchors(html: string): string {
  return html.replace(/<a(\s+)href="(\/leer\/[^"]+)"([^>]*)>([^<]*)<\/a>/gi, (full, sp, href, rest, label: string) => {
    if (/\bdata-ref-book=/.test(rest)) return full;
    // Only links to a verse get the preview; chapter-level links are plain navigation unless their
    // text names the verse.
    const m = /^\/leer\/([^/#]+)\/(\d+)(?:#verse-(\d+))?$/.exec(href);
    if (!m) return full;
    const book = bookFromSlug(m[1]!);
    if (!book) return full;
    const chapter = m[2]!;
    const verse = m[3] ?? verseFromLabel(book.name, chapter, label);
    if (!verse) return full;
    const end = rangeEndOf(label);
    const endAttr = end !== undefined && end > Number(verse) ? ` data-ref-verse-end="${end}"` : "";
    const attrs = /\bclass=/.test(rest) ? rest : ` class="${LINK_CLASS}"${rest}`;
    return `<a${sp}href="${m[3] ? href : `${href}#verse-${verse}`}" data-ref-book="${escapeAttr(book.name)}" data-ref-chapter="${chapter}" data-ref-verse="${verse}"${endAttr}${attrs}>${label}</a>`;
  });
}

export function readRefFromEvent(
  target: EventTarget | null,
): (ScriptureRef & { originId?: string }) | null {
  const el = (target as HTMLElement | null)?.closest?.("[data-ref-book]") as HTMLElement | null;
  if (!el) return null;
  const book = el.dataset["refBook"];
  const chapter = Number(el.dataset["refChapter"]);
  const verse = Number(el.dataset["refVerse"]);
  if (!book || !Number.isFinite(chapter) || !Number.isFinite(verse)) return null;
  const verseEnd = Number(el.dataset["refVerseEnd"]);
  return {
    book: canonicalBook(book),
    chapter,
    verse,
    ...(Number.isFinite(verseEnd) && verseEnd > verse ? { verseEnd } : {}),
    ...(el.id ? { originId: el.id } : {}),
  };
}
/**
 * Marks the blockquotes that quote Scripture (those containing a linked reference, e.g. the
 * "–1 Tesalonicenses 4:16-17" attribution) with `class="scripture-quote"`, so the article styles
 * can set them apart from other quotations (press, films, authors). Their citation is plain text:
 * the verse is already printed, so a link or hover preview would only duplicate it. Run after
 * annotateScriptureAnchors.
 */
export function markScriptureQuotes(html: string): string {
  const stack: number[] = [];
  const spans: Array<[number, number]> = [];
  for (const m of html.matchAll(/<blockquote>|<\/blockquote>/g)) {
    if (m[0] === "<blockquote>") {
      stack.push(m.index);
    } else {
      const start = stack.pop();
      if (start !== undefined && html.slice(start, m.index).includes("data-ref-book=")) {
        spans.push([start, m.index + m[0].length]);
      }
    }
  }
  // Outermost marked blockquotes only; a nested one is covered by the span around it.
  const outer = spans.filter(([s, e]) => !spans.some(([os, oe]) => (os < s && e <= oe) || (os <= s && e < oe)));
  let out = html;
  for (const [start, end] of outer.sort((a, b) => b[0] - a[0])) {
    const inner = out
      .slice(start + "<blockquote>".length, end)
      .replace(/<a\s[^>]*data-ref-book=[^>]*>([^<]*)<\/a>/gi, "$1");
    out = out.slice(0, start) + '<blockquote class="scripture-quote">' + inner + out.slice(end);
  }
  return out;
}

/**
 * Headings stay plain text: unwraps the reader links inside h1-h4, so they get no underline or
 * verse preview. Run after markScriptureQuotes, which looks for references.
 */
export function unlinkHeadingRefs(html: string): string {
  return html.replace(/<h([1-4])(?=[\s>])[^>]*>[\s\S]*?<\/h\1>/g, (heading) =>
    heading.replace(/<a\s[^>]*href="\/leer\/[^>]*>([\s\S]*?)<\/a>/g, "$1"),
  );
}
