import { useState, type FormEvent } from "react";
import { Link } from "@tanstack/react-router";
import { Loader2 } from "lucide-react";

import { isValidEmail, subscribeToNewsletter } from "@/lib/newsletter";

type Status = "idle" | "loading" | "success" | "error";

export function NewsletterForm({ className = "mt-3" }: { className?: string }) {
  const [email, setEmail] = useState("");
  const [status, setStatus] = useState<Status>("idle");
  const [message, setMessage] = useState("");

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (status === "loading") return;
    if (!isValidEmail(email)) {
      setStatus("error");
      setMessage("Ingresa un correo válido.");
      return;
    }
    setStatus("loading");
    try {
      const result = await subscribeToNewsletter({ data: { email } });
      setStatus(result.ok ? "success" : "error");
      setMessage(result.message);
      if (result.ok) setEmail("");
    } catch {
      setStatus("error");
      setMessage("No pudimos suscribirte. Inténtalo de nuevo.");
    }
  }

  return (
    <form onSubmit={onSubmit} noValidate className={`w-full max-w-md ${className}`}>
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
          placeholder="tu@email.com"
          className="min-w-0 flex-1 rounded-lg border border-zinc-300 bg-white px-3.5 py-2.5 text-sm text-zinc-950 outline-none transition-colors placeholder:text-zinc-500 focus:border-zinc-900 dark:border-white/15 dark:bg-white/[0.04] dark:text-white dark:placeholder:text-zinc-400 dark:focus:border-white/40"
        />
        <button
          type="submit"
          disabled={status === "loading"}
          className="inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-lg bg-primary px-4 py-2.5 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90 disabled:opacity-70 dark:bg-white dark:text-zinc-950 dark:hover:bg-zinc-200"
        >
          {status === "loading" ? (
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
          ) : null}
          Suscribirme
        </button>
      </div>
      <p
        role="status"
        aria-live="polite"
        className={`mt-2 min-h-5 text-xs ${status === "error" ? "text-red-600 dark:text-red-400" : "text-zinc-700 dark:text-zinc-300"}`}
      >
        {status === "success" || status === "error" ? message : ""}
      </p>
    </form>
  );
}

/** Author bio paragraph, shared by the study footer card and /newsletter. */
export function AuthorBio() {
  return (
    <p className="text-[15px] leading-relaxed text-zinc-700 dark:text-zinc-300">
      <strong className="font-semibold text-zinc-950 dark:text-white">Leonardo Moreno</strong> es
      teólogo graduado con un Bachelor of Divinity (BDiv) por The Bible Doctrine Institute (TBDI),
      con una especialización en escatología por el Instituto Teológico Internacional (ITI). A
      través de su{" "}
      <a
        href="https://www.patmosresearch.com/estudios"
        className="text-foreground underline decoration-foreground/30 underline-offset-4 transition-colors hover:decoration-foreground"
        target="_blank"
        rel="noopener noreferrer"
      >
        sitio web
      </a>{" "}
      y su{" "}
      <a
        href="https://t.me/rvnotas"
        className="text-foreground underline decoration-foreground/30 underline-offset-4 transition-colors hover:decoration-foreground"
        target="_blank"
        rel="noopener noreferrer"
      >
        canal de Telegram
      </a>
      , comparte análisis bíblicos, exégesis y estudio profético orientados al entendimiento de las
      Escrituras.
    </p>
  );
}

/** Author bio shown at the end of house-authored studies. Guest posts do not render it. */
export function AuthorBox() {
  return (
    <aside className="mt-8 rounded-xl border border-border bg-muted/40 px-5 py-6 sm:px-7 md:p-8">
      <div className="flex flex-col items-start gap-5 sm:flex-row sm:gap-6">
        <img
          src="https://blogger.googleusercontent.com/img/b/R29vZ2xl/AVvXsEgqEX3Ykv5bd2B31M5dsKH5XWIUaYIPcsbeeKKcsx-RgA1R4aSjK6y5SOxXeWW_XVmh0EmvyfSdNPW2I0eNf_C6s3vzVwMoFD2wV_M9EMtHPzM0MRRByfkblJaV_jCyRp2E9HFRwGBwEJZhUSpTdvsHbgeQkN7KOKexKuoUz_KKD678KOH5ZavnrWvSGUk/s1600/me-rp.png"
          alt="Leonardo Moreno"
          width={80}
          height={80}
          className="h-20 w-20 shrink-0 rounded-full object-cover ring-1 ring-border"
          loading="lazy"
        />

        <div className="min-w-0 flex-1">
          <AuthorBio />
          <p className="mt-4 text-[15px] leading-relaxed text-zinc-700 dark:text-zinc-300">
            Recibe mis estudios semanales directamente en tu correo.{" "}
            <Link
              to="/newsletter"
              className="whitespace-nowrap text-foreground underline decoration-foreground/30 underline-offset-4 transition-colors hover:decoration-foreground"
            >
              Ver reseñas →
            </Link>
          </p>
          <NewsletterForm />
        </div>
      </div>
    </aside>
  );
}
