/** Listing data for one post (src/content/estudios/<slug>.md), compiled by src/lib/estudios-plugin.ts. */
export interface EstudioSummary {
  slug: string;
  title: string;
  description: string;
  /** ISO dates, "YYYY-MM-DD" */
  date: string;
  updated?: string;
  author: string;
  readingMinutes: number;
  tags: string[];
  /** First image in the post (featured card, structured data). */
  image?: string;
}

/** A full post: summary plus the rendered article HTML. */
export interface Estudio extends EstudioSummary {
  html: string;
  /** Comic PDF under /resources/, rendered inline by the study page. */
  comicPdf?: string;
  /** <title> for search results when it differs from the H1 (`title`). */
  seoTitle?: string;
  /** Questions and answers of the post's "Preguntas frecuentes" section, for FAQPage structured data. */
  faq?: EstudioFaq[];
}

export interface EstudioFaq {
  question: string;
  answer: string;
}

/** Author of every post without a guest byline; cards only name guest authors. */
export const HOUSE_AUTHOR = "Leonardo Moreno";

const DATE_FORMAT = new Intl.DateTimeFormat("es", {
  day: "numeric",
  month: "long",
  year: "numeric",
  timeZone: "UTC",
});

/** "2026-07-05" -> "5 de julio de 2026" (UTC, so server and client render the same text). */
export const formatEstudioDate = (date: string) =>
  DATE_FORMAT.format(new Date(`${date}T00:00:00Z`));

const SHORT_DATE_FORMAT = new Intl.DateTimeFormat("es", {
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: "UTC",
});

/** "2026-07-05" -> "5 de julio, 2026" (featured card) */
export const formatEstudioDateFeatured = (date: string) => {
  const parts = Object.fromEntries(
    DATE_FORMAT.formatToParts(new Date(`${date}T00:00:00Z`)).map((p) => [p.type, p.value]),
  );
  return `${parts["day"]} de ${parts["month"]}, ${parts["year"]}`;
};

/** "2026-07-05" -> "5 jul 2026" */
export const formatEstudioDateShort = (date: string) =>
  SHORT_DATE_FORMAT.format(new Date(`${date}T00:00:00Z`));

/** Lowercase without accents, for accent-insensitive search ("Revelación" matches "revelacion"). */
export const normalizeSearch = (value: string) =>
  value.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

const VOID_ELEMENTS = new Set(["br", "hr", "img", "input", "source", "col", "wbr"]);

/** Shorter paragraphs are greetings, sign-offs or labels rather than the article's opening. */
const MIN_PARAGRAPH_LENGTH = 60;
/** Subscription pitches, which many posts open with. */
const PROMO = /newsletter|suscr[ií]b[ae](te|se)|suscripci[oó]n|>>/i;

const isSubstantial = (paragraph: string) => {
  const text = paragraph
    .replace(/<[^>]*>/g, "")
    .replace(/&gt;/g, ">")
    .replace(/&nbsp;/g, " ")
    .replace(/&#?\w+;/g, "_")
    .replace(/\s+/g, " ")
    .trim();
  return text.length >= MIN_PARAGRAPH_LENGTH && !PROMO.test(text);
};

/**
 * Splits compiled post HTML after its first substantial top-level paragraph (not one inside a quote
 * or list). Without one, everything is in the first part.
 */
export function splitAfterOpening(html: string): [string, string] {
  let depth = 0;
  let paragraphStart = -1;
  for (const tag of html.matchAll(/<(\/?)([a-z][a-z0-9]*)\b[^>]*?(\/?)>/gi)) {
    const [markup, closing, rawName, selfClosing] = tag;
    const name = rawName!.toLowerCase();
    if (VOID_ELEMENTS.has(name) || selfClosing) continue;
    if (!closing) {
      if (depth === 0 && name === "p") paragraphStart = tag.index;
      depth += 1;
      continue;
    }
    depth -= 1;
    if (depth !== 0 || name !== "p" || paragraphStart < 0) continue;
    const end = tag.index + markup.length;
    if (isSubstantial(html.slice(paragraphStart, end))) {
      return [html.slice(0, end), html.slice(end)];
    }
  }
  return [html, ""];
}

/** Other posts by the same author: most shared tags first, then newest. `all` is newest first. */
export function relatedByAuthor(
  post: Pick<EstudioSummary, "slug" | "author" | "tags">,
  all: EstudioSummary[],
  limit = 3,
): EstudioSummary[] {
  const shared = (other: EstudioSummary) => other.tags.filter((tag) => post.tags.includes(tag)).length;
  return all
    .filter((other) => other.author === post.author && other.slug !== post.slug)
    .sort((a, b) => shared(b) - shared(a))
    .slice(0, limit);
}
