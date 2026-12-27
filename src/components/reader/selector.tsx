import { useEffect, useRef, useState } from "react";
import { Check, ChevronDown, X } from "lucide-react";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";

interface Option {
  value: number;
  label: string;
  /** Extra names the search also matches, e.g. "Apocalipsis" for Revelación. */
  aliases?: string[] | undefined;
}

/** Lowercase and without accents, so "Génesis" matches "genesis". */
const normalize = (text: string) =>
  text.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

export function Selector({
  label,
  value,
  options,
  onSelect,
  columns = 1,
  itemClassName = "text-sm sm:text-base",
  searchable = false,
  searchPlaceholder = "",
  emptyMessage = "",
  clearLabel = "",
  className = "",
}: {
  label: string;
  value: number;
  options: Option[];
  onSelect: (value: number) => void;
  columns?: number;
  groupByTestament?: boolean;
  itemClassName?: string;
  /** Adds a search field above the list, and centres the active item when opened. */
  searchable?: boolean;
  searchPlaceholder?: string;
  emptyMessage?: string;
  clearLabel?: string;
  /** Extra classes for the trigger. */
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const listRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const current = options.find((o) => o.value === value);

  const needle = normalize(query.trim());
  const visible =
    searchable && needle
      ? options.filter((o) =>
          [o.label, ...(o.aliases ?? [])].some((name) => normalize(name).includes(needle)),
        )
      : options;

  // Closing always clears the search, so the next open starts from the full list.
  const close = () => {
    setOpen(false);
    setQuery("");
  };

  // Centre the active item in the list on open. Setting scrollTop (rather than scrollIntoView)
  // keeps the page itself from jumping.
  useEffect(() => {
    if (!open || !searchable) return;
    const frame = requestAnimationFrame(() => {
      const list = listRef.current;
      const active = list?.querySelector<HTMLElement>('[data-active="true"]');
      if (list && active) {
        list.scrollTop = active.offsetTop - list.clientHeight / 2 + active.clientHeight / 2;
      }
    });
    return () => cancelAnimationFrame(frame);
  }, [open, searchable]);

  // Focus the search field only where a physical keyboard is likely, so touch devices don't
  // raise the on-screen keyboard over the list.
  const focusSearchOnOpen = (event: Event) => {
    event.preventDefault();
    if (window.matchMedia("(pointer: fine)").matches) inputRef.current?.focus();
  };

  // Enter opens the first match, the same as clicking it.
  const onSearchKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "Enter" && visible[0]) {
      event.preventDefault();
      onSelect(visible[0].value);
      close();
    }
  };

  const renderGrid = (items: Option[]) => (
    <div
      className="gap-1"
      style={{
        display: "grid",
        gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))`,
      }}
    >
      {items.map((o) => {
        const active = o.value === value;
        return (
          <button
            key={o.value}
            type="button"
            data-active={active ? "true" : undefined}
            onClick={() => {
              onSelect(o.value);
              close();
            }}
            className={`flex min-h-11 items-center justify-between gap-2 rounded-xl text-left text-[16px] sm:text-[17px] font-medium py-2.5 px-3 transition-colors ${searchable ? "hover:bg-black/[0.04] dark:hover:bg-white/[0.06] text-foreground" : "hover:bg-accent"} ${itemClassName} ${
              active ? (searchable ? "bg-black/[0.06] text-foreground font-medium dark:bg-white/10 dark:text-white" : "bg-accent font-semibold") : ""
            }`}
          >
            <span className="truncate">{o.label}</span>
            {searchable && active ? <Check className="h-4 w-4 shrink-0" aria-hidden="true" /> : null}
          </button>
        );
      })}
    </div>
  );

  return (
    <Popover open={open} onOpenChange={(next) => (next ? setOpen(true) : close())}>
      <PopoverTrigger asChild>
        <button
          type="button"
          className={`-mt-2 -mb-1 flex h-14 shrink-0 max-w-[170px] cursor-pointer items-center gap-1.5 rounded-none bg-transparent px-2 text-sm font-medium text-[#000f37] outline-none transition-colors hover:bg-[#000f37]/[0.045] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring data-[state=open]:bg-[#000f37]/[0.045] sm:max-w-none sm:gap-2 sm:px-3 lg:-mb-2 lg:h-[60px] lg:px-4 dark:text-white dark:hover:bg-white/[0.06] dark:data-[state=open]:bg-white/[0.06] max-md:my-0 max-md:h-12 max-md:max-w-none max-md:border-r max-md:border-(--patmos-hairline) max-md:px-2.5 max-md:active:bg-[#000f37]/[0.08] dark:max-md:active:bg-white/[0.1] ${className}`}
        >
          <span className="hidden text-xs font-normal uppercase tracking-wide text-muted-foreground md:inline">
            {label}
          </span>
          {" "}
          <span className="truncate">{current?.label ?? "—"}</span>
          <ChevronDown className="h-4 w-4 shrink-0 text-muted-foreground" />
        </button>
      </PopoverTrigger>
      <PopoverContent
        align="start"
        onOpenAutoFocus={searchable ? focusSearchOnOpen : undefined}
        className="w-[min(22rem,calc(100vw-2rem))] rounded-2xl border-border/60 p-2 shadow-[var(--shadow-float)]"
      >
        {searchable ? (
          <div className="border-b border-border/50 pb-2">
            <div className="flex items-center justify-between gap-2 rounded-lg border border-black/15 px-3 py-2 focus-within:border-black/50 dark:border-white/20 dark:focus-within:border-white/75">
              <input
                ref={inputRef}
                type="text"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                onKeyDown={onSearchKeyDown}
                placeholder={searchPlaceholder}
                aria-label={searchPlaceholder}
                autoComplete="off"
                spellCheck={false}
                className="w-full min-w-0 bg-transparent text-sm text-foreground outline-none placeholder:text-muted-foreground focus:outline-none focus:ring-0"
              />
              {query ? (
                <button
                  type="button"
                  aria-label={clearLabel}
                  onClick={() => {
                    setQuery("");
                    inputRef.current?.focus();
                  }}
                  className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded text-black/50 transition-colors hover:text-black dark:text-white/70 dark:hover:text-white"
                >
                  <X className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              ) : null}
            </div>
          </div>
        ) : null}
        <div
          ref={listRef}
          className={`relative max-h-[23.5rem] space-y-2 overflow-y-auto ${searchable ? "pt-2" : ""}`}
        >
          {visible.length > 0 ? (
            renderGrid(visible)
          ) : (
            <p className="px-3 py-6 text-center text-sm text-muted-foreground">{emptyMessage}</p>
          )}
        </div>
      </PopoverContent>
    </Popover>
  );
}
