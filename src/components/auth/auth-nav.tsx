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
  Moon,
  Settings,
  Sun,
  UserRound,
  type LucideIcon,
} from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/lib/supabase";

import { Button } from "@/components/ui/button";
import { ResponsivePanel } from "@/components/ui/responsive-panel";
import { Segmented } from "@/components/ui/segmented";
import { useTranslationLang } from "@/hooks/use-translation";
import { LanguageFlag } from "@/components/brand/language-flag";
import { useAuth } from "./auth-provider";
import { AuthModal } from "./auth-modal";
import { AccountModal } from "./account-modal";
import { LibrarySheet } from "@/components/library/library-sheet";
import { LANGS, useI18n } from "@/i18n";
import { readerPathForSlug } from "@/lib/bible-slugs";
import { useTheme } from "@/hooks/use-theme";
import { cn } from "@/lib/utils";

function MenuItem({
  icon: Icon,
  onSelect,
  children,
  className,
}: {
  icon: LucideIcon;
  onSelect: () => void;
  children: ReactNode;
  className?: string;
}) {
  return (
    <button
      type="button"
      onClick={onSelect}
      className={cn(
        "flex w-full cursor-pointer items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-sm text-foreground hover:bg-accent",
        className,
      )}
    >
      <Icon className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
      {children}
    </button>
  );
}

function MenuGroup({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div role="group" aria-label={label} className="pt-3">
      <p className="px-2.5 pb-1 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">{label}</p>
      {children}
    </div>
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
  const [menuOpen, setMenuOpen] = useState(false);
  const translation = useTranslationLang();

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

  /** Closes the menu before navigating or opening a dialog. */
  const run = (action: () => void) => () => {
    setMenuOpen(false);
    action();
  };

  const openStudyBible = () => {
    let libro = "genesis";
    let cap = "1";
    try {
      const saved = JSON.parse(localStorage.getItem("rv1865:last") ?? "null");
      if (typeof saved?.libro === "string" && typeof saved?.cap === "string") {
        libro = saved.libro;
        cap = saved.cap;
      }
    } catch {
      /* use Génesis 1 */
    }
    void navigate({ href: readerPathForSlug(translation, libro, Number(cap)) });
  };

  const initial = (displayName || user?.email || "U").trim().charAt(0).toUpperCase() || "U";

  const trigger = user ? (
    <Button type="button" variant="ghost" aria-label={`${t.menu.open} (${displayName})`} className="h-9 w-9 rounded-full p-1 hover:bg-foreground/5">
      <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-foreground text-xs font-semibold text-background">
        {initial}
      </span>
    </Button>
  ) : (
    <Button
      type="button"
      variant="ghost"
      aria-label={t.menu.open}
      className="h-9 w-9 rounded-full border border-foreground/15 p-0 text-foreground hover:bg-foreground/5"
    >
      <UserRound className="h-[18px] w-[18px]" />
    </Button>
  );

  return (
    <>
      <ResponsivePanel open={menuOpen} onOpenChange={setMenuOpen} title={t.menu.open} trigger={trigger}>
        {user ? (
          <div className="flex items-start justify-between gap-2 px-2.5 pb-3">
            <div className="min-w-0">
              <p className="truncate text-sm font-medium text-foreground">{displayName}</p>
              <p className="truncate text-xs text-muted-foreground">{user.email}</p>
            </div>
            {isPremium ? (
              <span className="shrink-0 rounded-md border border-pro-badge-border bg-pro-badge px-2 py-0.5 text-[10px] font-bold tracking-wider text-pro-badge-foreground">
                PRO
              </span>
            ) : null}
          </div>
        ) : null}

        <div role="group" aria-label={t.menu.preferences} className="space-y-3 px-2.5">
          <Segmented
            label={t.menu.language}
            value={lang}
            options={LANGS.map((code) => ({ value: code, label: code.toUpperCase(), icon: <LanguageFlag lang={code} /> }))}
            onChange={setLang}
          />
          <Segmented
            label={t.menu.theme}
            value={theme}
            options={[
              { value: "light", label: t.menu.light, icon: <Sun className="h-3.5 w-3.5" aria-hidden="true" /> },
              { value: "dark", label: t.menu.dark, icon: <Moon className="h-3.5 w-3.5" aria-hidden="true" /> },
            ]}
            onChange={setTheme}
          />
        </div>

        {/* The reader is open to everyone; the notebook and history need an account. */}
        <MenuGroup label={t.menu.study}>
          <MenuItem icon={BookOpen} onSelect={run(openStudyBible)}>
            {t.menu.studyBible}
          </MenuItem>
          {user ? (
            <>
              <MenuItem icon={NotebookPen} onSelect={run(() => setLibraryOpen(true))}>
                {t.auth.myLibrary}
              </MenuItem>
              <MenuItem icon={History} onSelect={run(() => void navigate({ to: "/dashboard", search: { consulta: "history" } }))}>
                {t.auth.consultHistory}
              </MenuItem>
            </>
          ) : null}
        </MenuGroup>

        <MenuGroup label={t.menu.explore}>
          {/* Spanish-only pages: hidden for English readers. */}
          {lang === "es" ? (
            <>
              <MenuItem icon={FileText} onSelect={run(() => void navigate({ to: "/estudios" }))}>
                {t.menu.bibleStudies}
              </MenuItem>
              <MenuItem icon={Library} onSelect={run(() => void navigate({ to: "/libros" }))}>
                {t.menu.publications}
              </MenuItem>
              <MenuItem icon={Mail} onSelect={run(() => void navigate({ to: "/newsletter" }))}>
                {t.menu.newsletter}
              </MenuItem>
            </>
          ) : null}
          <MenuItem icon={Globe} onSelect={run(() => (window.location.href = "/"))}>
            {t.menu.website}
          </MenuItem>
        </MenuGroup>

        <MenuGroup label={t.menu.account}>
          {user ? (
            <>
              <MenuItem icon={CreditCard} onSelect={run(() => void openBilling())}>
                {t.auth.proSubscription}
              </MenuItem>
              <MenuItem icon={Settings} onSelect={run(() => setAccountOpen(true))}>
                {t.auth.accountSettings}
              </MenuItem>
              <MenuItem icon={LogOut} onSelect={run(() => void signOut())} className="text-destructive">
                {t.auth.signOut}
              </MenuItem>
            </>
          ) : (
            <MenuItem icon={LogIn} onSelect={run(() => setAuthOpen(true))} className="font-medium">
              {t.auth.signIn}
            </MenuItem>
          )}
        </MenuGroup>
      </ResponsivePanel>
      <AuthModal open={authOpen} onOpenChange={setAuthOpen} />
      <AccountModal open={accountOpen} onOpenChange={setAccountOpen} />
      <LibrarySheet open={libraryOpen} onOpenChange={setLibraryOpen} />
    </>
  );
}
