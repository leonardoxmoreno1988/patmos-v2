import { useEffect, useRef } from "react";
import { useRouter, type ErrorComponentProps } from "@tanstack/react-router";

import { useOnline } from "@/hooks/use-online";
import { useI18n } from "@/i18n";

/** A chapter that couldn't load: says so plainly when offline, and retries once back online. */
export function ReaderError({ reset }: ErrorComponentProps) {
  const { t } = useI18n();
  const online = useOnline();
  const router = useRouter();
  const retry = () => {
    reset();
    void router.invalidate();
  };
  const wasOffline = useRef(false);
  useEffect(() => {
    if (online && wasOffline.current) retry();
    wasOffline.current = !online;
  }, [online]);

  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-background px-6 text-center">
      <p className="max-w-sm text-sm text-muted-foreground">{online ? t.reader.loadError : t.offline.missing}</p>
      <div className="flex gap-5 text-sm font-medium text-foreground">
        <button type="button" onClick={() => router.history.back()} className="underline underline-offset-4">
          {t.reader.back}
        </button>
        <button type="button" onClick={retry} className="underline underline-offset-4">
          {t.offline.retry}
        </button>
      </div>
    </div>
  );
}
