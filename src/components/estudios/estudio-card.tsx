import { Link } from "@tanstack/react-router";

import { HOUSE_AUTHOR, formatEstudioDateShort, type EstudioSummary } from "@/lib/estudios";

/** One article in a grid: the /estudios listing and "Más sobre el autor". */
export function EstudioCard({
  post,
  heading: Heading = "h2",
  excerptClassName = "line-clamp-2",
}: {
  post: EstudioSummary;
  /** "h3" where the cards sit under a section heading. */
  heading?: "h2" | "h3";
  /** How many lines of the description show. */
  excerptClassName?: string;
}) {
  return (
    <Link
      to="/estudios/$slug"
      params={{ slug: post.slug }}
      className="group flex h-full flex-col rounded-lg border border-border p-5 transition-colors hover:border-foreground/25"
    >
      <Heading className="text-base font-semibold leading-snug text-foreground/85 transition-colors duration-150 group-hover:text-foreground">
        {post.title}
      </Heading>
      <p className={`mt-2 text-sm leading-relaxed text-muted-foreground ${excerptClassName}`}>
        {post.description}
      </p>
      <p className="mt-auto pt-4 text-xs text-muted-foreground">
        {post.author !== HOUSE_AUTHOR ? (
          <>
            <span className="font-medium text-foreground/80">{post.author}</span>
            {" · "}
          </>
        ) : null}
        <time dateTime={post.date} className="whitespace-nowrap">
          {formatEstudioDateShort(post.date)}
        </time>
        {" · "}
        <span className="whitespace-nowrap">{post.readingMinutes} min de lectura</span>
      </p>
    </Link>
  );
}
