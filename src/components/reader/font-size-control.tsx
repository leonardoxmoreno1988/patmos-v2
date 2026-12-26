import { DEFAULT_SCALE, READER_SCALES, setReaderScale, useReaderScale } from "@/hooks/use-reader-scale";
import { useI18n } from "@/i18n";

const BUTTON =
  "grid h-9 min-w-9 cursor-pointer place-items-center rounded-full px-1 text-muted-foreground transition-colors hover:bg-accent hover:text-foreground disabled:cursor-default disabled:opacity-30 disabled:hover:bg-transparent disabled:hover:text-muted-foreground sm:h-11";

/** A- / A+ for the verse text and study notes, with a reset once the size has changed. */
export function FontSizeControl() {
  const { t } = useI18n();
  const scale = useReaderScale();
  const index = (READER_SCALES as readonly number[]).indexOf(scale);
  const smaller = READER_SCALES[index - 1];
  const larger = READER_SCALES[index + 1];

  return (
    <div role="group" aria-label={t.reader.textSize} className="flex shrink-0 items-center">
      <button
        type="button"
        onClick={() => smaller !== undefined && setReaderScale(smaller)}
        disabled={smaller === undefined}
        aria-label={t.reader.textSmaller}
        className={`${BUTTON} text-xs font-medium`}
      >
        A−
      </button>
      <button
        type="button"
        onClick={() => larger !== undefined && setReaderScale(larger)}
        disabled={larger === undefined}
        aria-label={t.reader.textLarger}
        className={`${BUTTON} text-base font-medium`}
      >
        A+
      </button>
      {/* Stays in the layout at the default size, so the toolbar doesn't shift. */}
      <button
        type="button"
        onClick={() => setReaderScale(DEFAULT_SCALE)}
        aria-label={t.reader.textReset}
        title={t.reader.textReset}
        className={`${BUTTON} text-[11px] tabular-nums ${scale === DEFAULT_SCALE ? "invisible" : ""}`}
      >
        {Math.round(scale * 100)}%
      </button>
    </div>
  );
}
