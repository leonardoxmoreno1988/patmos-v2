import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  Outlet,
  Link,
  createRootRouteWithContext,
  useRouter,
  HeadContent,
  Scripts,
  ScriptOnce,
  type ErrorComponentProps,
} from "@tanstack/react-router";
import { useEffect, type ReactNode } from "react";
import { preconnect } from "react-dom";

import appCss from "../styles.css?url";
import { AuthProvider } from "@/components/auth/auth-provider";
import { applyUmamiQueryOverride, umamiAllowed, umamiScriptAttributes } from "@/lib/analytics";
import { THEME_INIT_SCRIPT } from "@/hooks/use-theme";
import { READER_SCALE_INIT_SCRIPT } from "@/hooks/use-reader-scale";
import { DEFAULT_LANG, LanguageProvider, useUrlLang } from "@/i18n";
import { NewsletterPdfModal } from "@/components/newsletter-pdf-modal";
import { Toaster } from "@/components/ui/sonner";
import { reportLovableError } from "../lib/lovable-error-reporting";

function NotFoundComponent() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-7xl font-bold text-foreground">404</h1>
        <h2 className="mt-4 text-xl font-semibold text-foreground">Page not found</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          The page you're looking for doesn't exist or has been moved.
        </p>
        <div className="mt-6">
          <Link
            to="/"
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Go home
          </Link>
        </div>
      </div>
    </div>
  );
}

function ErrorComponent({ error, reset }: ErrorComponentProps) {
  console.error(error);
  const router = useRouter();
  useEffect(() => {
    reportLovableError(error, { boundary: "tanstack_root_error_component" });
  }, [error]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-xl font-semibold tracking-tight text-foreground">
          This page didn't load
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Something went wrong on our end. You can try refreshing or head back home.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <button
            onClick={() => {
              router.invalidate();
              reset();
            }}
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Try again
          </button>
          <a
            href="/"
            className="inline-flex items-center justify-center rounded-md border border-input bg-background px-4 py-2 text-sm font-medium text-foreground transition-colors hover:bg-accent"
          >
            Go home
          </a>
        </div>
      </div>
    </div>
  );
}

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  staticData: { sitemap: false },
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1" },
      // Fallbacks for pages without their own head() (404/error); routes override via seoHead().
      { title: "Biblia de Estudio Patmos — Reina Valera 1865 con Comentario Bíblico" },
      {
        name: "description",
        content:
          "Lee la Reina Valera 1865 y la KJV con comentario bíblico versículo a versículo, notas de estudio, tipología, referencias cruzadas y enfoque dispensacional.",
      },
    ],
    links: [
      {
        rel: "stylesheet",
        href: appCss,
      },
      // Only the weights the UI uses (Inter: normal/medium/semibold/bold; Literata 400/700 + italics: Verse of the Day and scripture quotes in estudios).
      {
        rel: "stylesheet",
        href: "https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=Literata:ital,wght@0,400;0,700;1,400;1,700&display=swap",
      },
      { rel: "icon", href: "/favicon.png", type: "image/png" },
    ],
  }),
  shellComponent: RootShell,
  component: RootComponent,
  notFoundComponent: NotFoundComponent,
  errorComponent: ErrorComponent,
});

function RootShell({ children }: { children: ReactNode }) {
  // React hoists stylesheets above plain <link rel="preconnect"> tags; preconnect() is emitted
  // first in <head>, so the font handshakes start before the render-blocking CSS is requested.
  preconnect("https://fonts.googleapis.com");
  preconnect("https://fonts.gstatic.com", { crossOrigin: "anonymous" });
  // Pages whose URL fixes the language (/en/read/...) declare it in the server HTML.
  const lang = useUrlLang() ?? DEFAULT_LANG;
  return (
    // The theme script adds class="dark" before hydration; suppressHydrationWarning covers that one
    // attribute on <html> only, not its children.
    <html lang={lang} suppressHydrationWarning>
      <head>
        <ScriptOnce>{THEME_INIT_SCRIPT}</ScriptOnce>
        <ScriptOnce>{READER_SCALE_INIT_SCRIPT}</ScriptOnce>
        <HeadContent />
      </head>
      <body>
        {children}
        <Scripts />
      </body>
    </html>
  );
}

function useUmamiOnInteraction() {
  useEffect(() => {
    applyUmamiQueryOverride();
    if (!umamiAllowed()) return;
    const inject = () => {
      const s = document.createElement("script");
      s.defer = true;
      for (const [name, value] of Object.entries(umamiScriptAttributes)) {
        s.setAttribute(name, value);
      }
      document.head.appendChild(s);
    };
    const events = ["mousemove", "scroll", "keydown", "touchstart", "click"] as const;
    const onFirst = () => {
      inject();
      events.forEach((e) => window.removeEventListener(e, onFirst));
    };
    events.forEach((e) => window.addEventListener(e, onFirst, { passive: true }));
    return () => events.forEach((e) => window.removeEventListener(e, onFirst));
  }, []);
}

function RootComponent() {
  const { queryClient } = Route.useRouteContext();
  useUmamiOnInteraction();

  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <LanguageProvider>
          {/* Required: nested routes render here. Removing <Outlet /> breaks all child routes. */}
          <Outlet />
          <Toaster />
          <NewsletterPdfModal />
        </LanguageProvider>
      </AuthProvider>
    </QueryClientProvider>
  );
}
