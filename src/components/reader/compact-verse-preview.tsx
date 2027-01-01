import { useRef, useState } from "react";
import { X } from "lucide-react";

import { Drawer, DrawerClose, DrawerContent, DrawerDescription, DrawerTitle } from "@/components/ui/drawer";
import { useI18n, type Lang } from "@/i18n";
import { useVerseText, VerseExcerpt, type PreviewTarget } from "./verse-preview";

/** The referenced verses in a bottom sheet with a backdrop, below the tabs breakpoint. */
export function CompactVersePreview({
  target,
  lang,
  onClose,
  onGoToChapter,
}: {
  target: PreviewTarget;
  lang: Lang;
  onClose: () => void;
  onGoToChapter: () => void;
}) {
  const { t } = useI18n();
  const { verses, message, label } = useVerseText(target, lang, Number.POSITIVE_INFINITY);
  const [open, setOpen] = useState(true);
  const goToChapter = useRef(false);

  return (
    <Drawer
      open={open}
      onOpenChange={setOpen}
      // The parent unmounts the sheet, so wait for it to slide out and unlock scrolling first.
      onAnimationEnd={(isOpen) => {
        if (isOpen) return;
        if (goToChapter.current) onGoToChapter();
        else onClose();
      }}
      shouldScaleBackground={false}
      autoFocus
    >
      <DrawerContent
        data-verse-preview=""
        className="max-h-[85dvh] border-0 border-t border-border bg-popover text-popover-foreground outline-none"
        // Back to the tapped reference, without moving the reader's place.
        onCloseAutoFocus={(event) => {
          event.preventDefault();
          if (target.originId) document.getElementById(target.originId)?.focus({ preventScroll: true });
        }}
      >
        <div className="mt-2 flex shrink-0 items-center gap-3 pl-4 pr-1">
          <DrawerTitle className="min-w-0 flex-1 truncate text-[11px] font-semibold uppercase leading-normal tracking-wide text-muted-foreground">
            {label}
          </DrawerTitle>
          <DrawerDescription className="sr-only">{label}</DrawerDescription>
          <DrawerClose
            aria-label={t.verse.close}
            className="grid h-11 w-11 shrink-0 cursor-pointer place-items-center rounded-full text-muted-foreground hover:text-foreground"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </DrawerClose>
        </div>
        <div className="min-h-0 overflow-y-auto overscroll-contain px-4 py-1">
          <VerseExcerpt verses={verses} message={message} />
        </div>
        <div className="shrink-0 px-4 pb-[max(1.5rem,env(safe-area-inset-bottom))] pt-4">
          <DrawerClose
            onClick={() => {
              goToChapter.current = true;
            }}
            className="flex h-12 w-full cursor-pointer items-center justify-center rounded-lg bg-foreground text-sm font-medium text-background"
          >
            {t.verse.goToChapter}
          </DrawerClose>
        </div>
      </DrawerContent>
    </Drawer>
  );
}
