import { DEFAULT_SCALE, READER_SCALES, setReaderScale, useReaderScale } from "@/hooks/use-reader-scale";
import { useI18n } from "@/i18n";

const BUTTON =
  "h-9 flex-1 cursor-pointer rounded-full text-muted-foreground transition-colors hover:bg-background hover:text-foreground disabled:cursor-default disabled:hover:bg-transparent";

/** A- / 100% / A+ for the verse text and study notes; the percentage resets to the default. */
export function FontSizeControl() {
  const { t } = useI18n();
  const scale = useReaderScale();
  const index = (READER_SCALES as readonly number[]).indexOf(scale);
  const smaller = READER_SCALES[index - 1];
  const larger = READER_SCALES[index + 1];

  return (
    <div>
      <p className="mb-1.5 text-xs text-muted-foreground">{t.reader.textSize}</p>
      <div role="group" aria-label={t.reader.textSize} className="flex items-center rounded-full bg-foreground/[0.05] p-0.5">
        <button
          type="button"
          onClick={() => smaller !== undefined && setReaderScale(smaller)}
          disabled={smaller === undefined}
          aria-label={t.reader.textSmaller}
          className={`${BUTTON} text-xs font-medium disabled:opacity-30`}
        >
          A−
        </button>
        <button
          type="button"
          onClick={() => setReaderScale(DEFAULT_SCALE)}
          disabled={scale === DEFAULT_SCALE}
          aria-label={t.reader.textReset}
          title={t.reader.textReset}
          className={`${BUTTON} text-xs tabular-nums`}
        >
          {Math.round(scale * 100)}%
        </button>
        <button
          type="button"
          onClick={() => larger !== undefined && setReaderScale(larger)}
          disabled={larger === undefined}
          aria-label={t.reader.textLarger}
          className={`${BUTTON} text-base font-medium disabled:opacity-30`}
        >
          A+
        </button>
      </div>
    </div>
  );
}
