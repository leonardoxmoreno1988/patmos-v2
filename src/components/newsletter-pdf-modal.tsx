import { useEffect, useRef, useState, type FormEvent } from "react";
import { useRouterState } from "@tanstack/react-router";
import { Download, Loader2 } from "lucide-react";

import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { EBOOK_COVER, EBOOK_TITLE, EBOOK_URL } from "@/lib/ebook";
import { isValidEmail, subscribeToNewsletter } from "@/lib/newsletter";

const SUBSCRIBED_KEY = "patmos_newsletter_subscribed";
const DISMISSED_KEY = "patmos_pdf_modal_dismissed_at";
const SUPPRESS_MS = 30 * 24 * 60 * 60 * 1000;

const EXIT_INTENT_MIN_MS = 15_000;
const SCROLL_READ_MIN_MS = 45_000;
const SCROLL_READ_MIN_RATIO = 0.5;

/** Routes where the modal never shows: English, the newsletter page itself, and auth/checkout/account/admin. */
const EXCLUDED = /^\/(en|newsletter|login|registro|checkout|cuenta|account|dashboard|admin)(\/|$)/;

function isSuppressed(): boolean {
  try {
    if (window.localStorage.getItem(SUBSCRIBED_KEY) === "true") return true;
    const dismissedAt = Number(window.localStorage.getItem(DISMISSED_KEY));
    return Number.isFinite(dismissedAt) && dismissedAt > 0 && Date.now() - dismissedAt < SUPPRESS_MS;
  } catch {
    // Storage blocked: we can't honour frequency rules, so stay silent.
    return true;
  }
}

function store(key: string, value: string) {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    /* ignore */
  }
}

/** Free-PDF newsletter offer on Spanish pages. Opens only after real engagement, never on load. */
export function NewsletterPdfModal() {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const eligible = !EXCLUDED.test(pathname);
  const [open, setOpen] = useState(false);
  const shown = useRef(false);

  useEffect(() => {
    if (!eligible || shown.current || isSuppressed()) return;

    const startedAt = Date.now();
    const elapsed = () => Date.now() - startedAt;
    let done = false;

    const show = () => {
      if (done || shown.current || isSuppressed()) return;
      done = true;
      shown.current = true;
      setOpen(true);
    };

    const scrolledEnough = () => {
      const doc = document.documentElement;
      const scrollable = doc.scrollHeight - window.innerHeight;
      if (scrollable <= 0) return false;
      return window.scrollY / scrollable >= SCROLL_READ_MIN_RATIO;
    };

    const onMouseOut = (e: MouseEvent) => {
      if (e.relatedTarget !== null || e.clientY > 10) return;
      if (elapsed() >= EXIT_INTENT_MIN_MS) show();
    };

    // Re-checked on a timer so "scrolled, then kept reading" triggers once 45s have passed.
    const tick = window.setInterval(() => {
      if (elapsed() >= SCROLL_READ_MIN_MS && scrolledEnough()) show();
    }, 1000);

    const finePointer = window.matchMedia("(hover: hover) and (pointer: fine)").matches;
    if (finePointer) document.documentElement.addEventListener("mouseleave", onMouseOut);

    return () => {
      window.clearInterval(tick);
      document.documentElement.removeEventListener("mouseleave", onMouseOut);
    };
  }, [eligible, pathname]);

  if (!eligible) return null;

  function onOpenChange(next: boolean) {
    setOpen(next);
    // Closing without subscribing (X, outside click, Esc) snoozes the offer for 30 days.
    if (!next && !isSubscribed()) store(DISMISSED_KEY, String(Date.now()));
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl gap-0 rounded-none border-0 bg-white p-0 shadow-2xl ring-0 dark:border-0 dark:bg-card dark:ring-0 sm:rounded-none [&>button]:z-10 [&>button]:rounded-full [&>button]:bg-white/90 [&>button]:p-1.5 [&>button]:text-zinc-950 [&>button]:opacity-100 [&>button]:shadow-sm [&>button]:hover:bg-white dark:[&>button]:bg-card/90 dark:[&>button]:text-white dark:[&>button]:hover:bg-card">
        <PdfOffer />
      </DialogContent>
    </Dialog>
  );
}

function isSubscribed(): boolean {
  try {
    return window.localStorage.getItem(SUBSCRIBED_KEY) === "true";
  } catch {
    return false;
  }
}

type Status = "idle" | "loading" | "success" | "error";

function PdfOffer() {
  const [email, setEmail] = useState("");
  const [status, setStatus] = useState<Status>("idle");
  const [message, setMessage] = useState("");

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (status === "loading") return;
    if (!isValidEmail(email)) {
      setStatus("error");
      setMessage("Ingrese un correo electrónico válido.");
      return;
    }
    setStatus("loading");
    try {
      const result = await subscribeToNewsletter({ data: { email } });
      if (result.ok) {
        store(SUBSCRIBED_KEY, "true");
        setStatus("success");
        setMessage("Gracias por suscribirse.");
      } else {
        setStatus("error");
        setMessage("No pudimos completar la suscripción. Inténtelo de nuevo.");
      }
    } catch {
      setStatus("error");
      setMessage("No pudimos completar la suscripción. Inténtelo de nuevo.");
    }
  }

  return (
    <div className="flex flex-col sm:flex-row">
      <div className="relative h-56 w-full shrink-0 self-stretch sm:h-auto sm:w-[220px]">
        <img
          src={EBOOK_COVER}
          alt={`Portada de ${EBOOK_TITLE}`}
          className="absolute inset-0 h-full w-full object-cover object-center"
        />
      </div>

      <div className="min-w-0 flex-1 space-y-4 p-6 sm:p-8">
        <span className="inline-block rounded-full border border-emerald-200 bg-emerald-100 px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wider text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300">
          Descarga gratis
        </span>
        <DialogTitle className="pr-8 text-xl font-semibold leading-snug text-zinc-950 dark:text-white">
          {EBOOK_TITLE}
        </DialogTitle>
        <DialogDescription className="text-[15px] leading-relaxed text-zinc-700 dark:text-zinc-300">
          {status === "success"
            ? `${message} Su PDF está listo para descargar.`
            : "Un análisis escatológico de la revelación bíblica frente a las profecías del advenimiento en las religiones globales. Ingrese su correo electrónico para descargarlo y recibir nuestros estudios semanales."}
        </DialogDescription>

        {status === "success" ? (
          <a
            href={EBOOK_URL}
            download
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-primary px-4 py-2.5 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90 dark:bg-white dark:text-zinc-950 dark:hover:bg-zinc-200"
          >
            <Download className="h-4 w-4" aria-hidden="true" />
            Descargar PDF
          </a>
        ) : (
          <form onSubmit={onSubmit} noValidate>
            <div className="flex flex-col gap-2.5 sm:flex-row">
              <input
                type="email"
                name="email"
                autoComplete="email"
                aria-label="Correo electrónico"
                aria-invalid={status === "error"}
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  if (status !== "loading") setStatus("idle");
                }}
                placeholder="correo@ejemplo.com"
                className="min-w-0 flex-1 rounded-lg border border-zinc-300 bg-white px-3.5 py-2.5 text-sm text-zinc-950 outline-none transition-colors placeholder:text-zinc-500 focus:border-zinc-900 dark:border-input dark:bg-background dark:text-white dark:placeholder:text-zinc-400 dark:focus:border-white/40"
              />
              <button
                type="submit"
                disabled={status === "loading"}
                className="inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-lg bg-primary px-4 py-2.5 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90 disabled:opacity-70 dark:bg-white dark:text-zinc-950 dark:hover:bg-zinc-200"
              >
                {status === "loading" ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : null}
                Descargar PDF gratis
              </button>
            </div>
            <p
              role="status"
              aria-live="polite"
              className="mt-2 min-h-5 text-xs text-red-600 dark:text-red-400"
            >
              {status === "error" ? message : ""}
            </p>
          </form>
        )}
      </div>
    </div>
  );
}
