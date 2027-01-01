import { useState, useSyncExternalStore, type FormEvent } from "react";
import { ArrowUpRight, MessageSquare } from "lucide-react";

export interface AskPatmosChip {
  /** Short text on the chip. */
  label: string;
  /** Full question sent to Ask Patmos, naming the book and chapter. */
  prompt: string;
}

/** Below Tailwind's `sm`, where the full placeholder would be cut off. */
const NARROW = "(max-width: 639px)";

function subscribeNarrow(onChange: () => void) {
  const query = window.matchMedia(NARROW);
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
}

/** False on the server and during hydration, so the markup matches; then follows the viewport. */
const useNarrow = () =>
  useSyncExternalStore(subscribeNarrow, () => window.matchMedia(NARROW).matches, () => false);

/** End of the study notes: one question box and a row of suggested questions for the chapter. */
export function AskPatmosCard({
  title,
  placeholder,
  shortPlaceholder,
  submitLabel,
  chips,
  onAsk,
  onOpen,
  onPreload,
}: {
  title: string;
  placeholder: string;
  shortPlaceholder: string;
  submitLabel: string;
  chips: AskPatmosChip[];
  /** Sends a question; returns false when it couldn't be sent, so the typed text is kept. */
  onAsk: (question: string, chipIndex?: number) => boolean;
  /** Opens the panel without a question. */
  onOpen: () => void;
  onPreload: () => void;
}) {
  const [question, setQuestion] = useState("");
  const hint = useNarrow() ? shortPlaceholder : placeholder;

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const query = question.trim();
    if (!query) onOpen();
    else if (onAsk(query)) setQuestion("");
  };

  return (
    <div
      data-nosnippet
      onPointerEnter={onPreload}
      onFocus={onPreload}
      className="rounded-xl bg-muted/70 p-4 sm:p-5 dark:bg-card"
    >
      <p className="text-[11px] font-semibold uppercase tracking-wider text-foreground/70">{title}</p>
      <form
        onSubmit={submit}
        className="mt-3 flex items-center gap-1 rounded-lg border border-foreground/20 bg-card p-1 transition-colors focus-within:border-ring focus-within:ring-2 focus-within:ring-ring/20 dark:bg-accent"
      >
        {/* 16px below sm, so iOS doesn't zoom the page on focus. */}
        <input
          type="text"
          value={question}
          onChange={(event) => setQuestion(event.target.value)}
          placeholder={hint}
          aria-label={hint}
          maxLength={2000}
          enterKeyHint="send"
          autoComplete="off"
          className="h-9 w-full min-w-0 flex-1 text-ellipsis bg-transparent px-2.5 text-base text-foreground outline-none placeholder:text-foreground/60 sm:text-sm"
        />
        <button
          type="submit"
          className="inline-flex h-9 shrink-0 cursor-pointer items-center gap-2 rounded-md bg-fab px-3.5 text-sm font-medium text-fab-foreground outline-none transition-colors hover:bg-fab/90 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1"
        >
          <MessageSquare className="hidden h-4 w-4 shrink-0 sm:block" aria-hidden="true" />
          {submitLabel}
        </button>
      </form>
      <div className="mt-3 flex flex-wrap gap-2">
        {chips.map((chip, index) => (
          <button
            key={chip.prompt}
            type="button"
            onClick={() => onAsk(chip.prompt, index)}
            className="group inline-flex min-h-10 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-full bg-card px-3.5 text-xs text-foreground/90 outline-none transition-colors hover:bg-foreground/10 hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring lg:min-h-8 dark:bg-accent dark:ring-1 dark:ring-white/10 dark:hover:bg-foreground/20 dark:focus-visible:ring-2 dark:focus-visible:ring-ring"
          >
            {chip.label}
            <ArrowUpRight className="h-3 w-3 shrink-0 text-foreground/60 transition-colors group-hover:text-foreground" aria-hidden="true" />
          </button>
        ))}
      </div>
    </div>
  );
}
