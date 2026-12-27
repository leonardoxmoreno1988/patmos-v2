import type { ReactNode } from "react";

import { Drawer, DrawerContent, DrawerDescription, DrawerTitle, DrawerTrigger } from "@/components/ui/drawer";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { useIsMobile } from "@/hooks/use-mobile";
import { cn } from "@/lib/utils";

/**
 * A popover on desktop and a bottom sheet with a backdrop on phones. Both are limited to the
 * viewport and scroll inside, so they never push or clip the page behind.
 */
export function ResponsivePanel({
  open,
  onOpenChange,
  trigger,
  title,
  className,
  children,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  trigger: ReactNode;
  /** Accessible name of the panel. */
  title: string;
  /** Desktop width. */
  className?: string;
  children: ReactNode;
}) {
  const isMobile = useIsMobile();

  if (isMobile) {
    return (
      <Drawer open={open} onOpenChange={onOpenChange} shouldScaleBackground={false}>
        <DrawerTrigger asChild>{trigger}</DrawerTrigger>
        <DrawerContent className="max-h-[85dvh] border-0 outline-none">
          <DrawerTitle className="sr-only">{title}</DrawerTitle>
          <DrawerDescription className="sr-only">{title}</DrawerDescription>
          <div data-panel className="min-h-0 overflow-y-auto overscroll-contain px-4 pb-8 pt-4">
            {children}
          </div>
        </DrawerContent>
      </Drawer>
    );
  }

  return (
    <Popover open={open} onOpenChange={onOpenChange}>
      <PopoverTrigger asChild>{trigger}</PopoverTrigger>
      <PopoverContent
        data-panel
        align="end"
        sideOffset={8}
        collisionPadding={12}
        aria-label={title}
        className={cn(
          "max-h-[min(36rem,var(--radix-popover-content-available-height))] w-72 overflow-y-auto overscroll-contain rounded-2xl border-border/60 p-3 shadow-[var(--shadow-float)]",
          className,
        )}
      >
        {children}
      </PopoverContent>
    </Popover>
  );
}
