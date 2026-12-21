import { useState, type ReactNode } from "react";
import { useNavigate } from "@tanstack/react-router";
import {
  BookOpen,
  CreditCard,
  FileText,
  Globe,
  History,
  NotebookPen,
  Library,
  LogIn,
  LogOut,
  Mail,
  Settings,
  UserRound,
} from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/lib/supabase";

import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useAuth } from "./auth-provider";
import { AuthModal } from "./auth-modal";
import { AccountModal } from "./account-modal";
import { LibrarySheet } from "@/components/library/library-sheet";
import { LANGS, useI18n } from "@/i18n";
import { readerPathForSlug } from "@/lib/bible-slugs";
import { useTheme } from "@/hooks/use-theme";
import { cn } from "@/lib/utils";

/** One pill of a segmented control inside the menu; selecting it keeps the menu open. */
function MenuChoice({
  active,
  onSelect,
  children,
  lang,
}: {
  active: boolean;
  onSelect: () => void;
  children: ReactNode;
  lang?: string;
}) {
  return (
    <DropdownMenuItem
      role="menuitemradio"
      aria-checked={active}
      lang={lang}
      onSelect={(e) => {
        e.preventDefault();
        onSelect();
      }}
      className={cn(
        "flex-1 justify-center rounded-full px-3 py-1 text-xs font-medium",
        active ? "bg-background text-foreground shadow-sm" : "text-muted-foreground",
      )}
    >
      {children}
    </DropdownMenuItem>
  );
}

export function AuthNav() {
  const { user, displayName, loading, signOut, isPremium } = useAuth();
  const navigate = useNavigate();
  const { t, lang, setLang } = useI18n();
  // Called here (always rendered in the header) so the saved theme is applied on every page load.
  const { theme, setTheme } = useTheme();
  const [authOpen, setAuthOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const [libraryOpen, setLibraryOpen] = useState(false);

  const openBilling = async () => {
    const portal = window.open("", "_blank");
    try {
      const { data } = await supabase.auth.getSession();
      const token = data.session?.access_token;
      if (!token || !user) throw new Error();
      const res = await fetch("/api/billing", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        // Se usa user?.id para evitar el error de TS
        body: JSON.stringify({ userId: user?.id }),
      });
      const result = await res.json();
      if (!res.ok || !result.url) throw new Error();
      if (portal) portal.location.href = result.url;
      else window.open(result.url, "_blank", "noopener,noreferrer");
    } catch {
      portal?.close();
      toast.error(t.auth.billingError);
    }
  };

  if (loading) {
    return <div className="h-9 w-9 animate-pulse rounded-full bg-foreground/5" />;
  }

  const preferences = (
    <div className="space-y-2 px-2.5 py-2">
      <div>
        <p className="mb-1.5 text-xs text-muted-foreground">{t.menu.language}</p>
        <div role="group" aria-label={t.menu.language} className="flex gap-0.5 rounded-full bg-foreground/[0.05] p-0.5">
          {LANGS.map((code) => (
            <MenuChoice key={code} lang={code} active={lang === code} onSelect={() => setLang(code)}>
              {code.toUpperCase()}
            </MenuChoice>
          ))}
        </div>
      </div>
      <div>
        <p className="mb-1.5 text-xs text-muted-foreground">{t.menu.theme}</p>
        <div role="group" aria-label={t.menu.theme} className="flex gap-0.5 rounded-full bg-foreground/[0.05] p-0.5">
          <MenuChoice active={theme === "light"} onSelect={() => setTheme("light")}>
            {t.menu.light}
          </MenuChoice>
          <MenuChoice active={theme === "dark"} onSelect={() => setTheme("dark")}>
            {t.menu.dark}
          </MenuChoice>
        </div>
      </div>
    </div>
  );

  if (!user) {
    return (
      <>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              type="button"
              variant="ghost"
              aria-label={t.menu.open}
              className="h-9 w-9 rounded-full border border-foreground/15 p-0 text-foreground hover:bg-foreground/5"
            >
              <UserRound className="h-[18px] w-[18px]" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-64 p-1.5">
            {preferences}
            <DropdownMenuSeparator />
            
            {/* Spanish-only pages: hidden for English users, divider included. */}
            {lang === "es" && (
              <>
              <DropdownMenuItem onSelect={() => { window.location.href = "/estudios"; }}>
                <FileText /> {t.menu.bibleStudies}
              </DropdownMenuItem>
              <DropdownMenuItem onSelect={() => { window.location.href = "/libros"; }}>
                <Library /> {t.menu.publications}
              </DropdownMenuItem>
              <DropdownMenuItem onSelect={() => { window.location.href = "/newsletter"; }}>
                <Mail /> {t.menu.newsletter}
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              </>
            )}
            <DropdownMenuItem onSelect={() => { window.location.href = "/"; }}>
              <Globe /> {t.menu.website}
            </DropdownMenuItem>

            <DropdownMenuItem className="font-medium" onSelect={() => setAuthOpen(true)}>
              <LogIn /> {t.auth.signIn}
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
        <AuthModal open={authOpen} onOpenChange={setAuthOpen} />
      </>
    );
  }

  const initial = (displayName || user?.email || "U").trim().charAt(0).toUpperCase() || "U";

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            type="button"
            variant="ghost"
            aria-label={`${t.menu.open} (${displayName})`}
            className="h-9 w-9 rounded-full p-1 hover:bg-foreground/5"
          >
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-foreground text-xs font-semibold text-background">
              {initial}
            </span>
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-64 p-1.5">
          <div className="flex items-start justify-between gap-2 px-2.5 pb-2 pt-1.5">
            <div className="min-w-0">
              <p className="truncate text-sm font-medium text-foreground">{displayName}</p>
              <p className="truncate text-xs text-muted-foreground">{user?.email}</p>
            </div>
            {isPremium ? (
              <span className="shrink-0 rounded-md border border-pro-badge-border bg-pro-badge px-2 py-0.5 text-[10px] font-bold tracking-wider text-pro-badge-foreground">
                PRO
              </span>
            ) : null}
          </div>
          <DropdownMenuSeparator />
          {preferences}
          <DropdownMenuSeparator />
          
          <DropdownMenuItem onSelect={() => {
            let libro = "genesis";
            let cap = "1";
            try {
              const saved = JSON.parse(localStorage.getItem("rv1865:last") ?? "null");
              if (typeof saved?.libro === "string" && typeof saved?.cap === "string") {
                libro = saved.libro;
                cap = saved.cap;
              }
            } catch { /* use Génesis 1 */ }
            void navigate({ href: readerPathForSlug(lang, libro, Number(cap)) });
          }}>
            <BookOpen /> {t.auth.bibleReader}
          </DropdownMenuItem>

          {/* Spanish-only pages: hidden for English users. */}
          {lang === "es" && (
            <>
            <DropdownMenuItem onSelect={() => void navigate({ to: "/estudios" })}>
              <FileText /> {t.menu.bibleStudies}
            </DropdownMenuItem>
            <DropdownMenuItem onSelect={() => void navigate({ to: "/libros" })}>
              <Library /> {t.menu.publications}
            </DropdownMenuItem>
            <DropdownMenuItem onSelect={() => void navigate({ to: "/newsletter" })}>
              <Mail /> {t.menu.newsletter}
            </DropdownMenuItem>

            </>
          )}

          <DropdownMenuSeparator />
          <DropdownMenuItem onSelect={() => setLibraryOpen(true)}>
            <NotebookPen /> {t.auth.myLibrary}
          </DropdownMenuItem>
          <DropdownMenuItem onSelect={() => {
            void navigate({ to: "/dashboard", search: { consulta: "history" } });
          }}>
            <History /> {t.auth.consultHistory}
          </DropdownMenuItem>

          <DropdownMenuSeparator />
          <DropdownMenuItem onSelect={() => { window.location.href = "/"; }}>
            <Globe /> {t.menu.website}
          </DropdownMenuItem>
          <DropdownMenuItem onSelect={() => void openBilling()}>
            <CreditCard /> {t.auth.proSubscription}
          </DropdownMenuItem>
          <DropdownMenuItem onSelect={() => setAccountOpen(true)}>
            <Settings /> {t.auth.accountSettings}
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem className="text-destructive focus:text-destructive" onSelect={() => void signOut()}>
            <LogOut /> {t.auth.signOut}
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      <AccountModal open={accountOpen} onOpenChange={setAccountOpen} />
      <LibrarySheet open={libraryOpen} onOpenChange={setLibraryOpen} />
    </>
  );
}