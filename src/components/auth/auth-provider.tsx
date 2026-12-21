import type React from "react";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import type { Session, User } from "@supabase/supabase-js";

import { useNavigate } from "@tanstack/react-router";

import { supabase } from "@/lib/supabase";
import {
  SUBSCRIPTION_ACCESS_COLUMNS,
  hasPremiumAccess,
  isOwnerEmail,
  type SubscriptionAccess,
} from "@/lib/patmos/premium";
import { hasSeenWelcome, markWelcomeSeen } from "@/lib/ebook";
import { readerPath } from "@/lib/bible-slugs";

interface AuthContextValue {
  user: User | null;
  session: Session | null;
  loading: boolean;
  displayName: string;
  signInWithEmail: (email: string, password: string) => Promise<void>;
  signUpWithEmail: (
    email: string,
    password: string,
    displayName?: string,
  ) => Promise<{ needsConfirmation: boolean }>;
  signInWithGoogle: () => Promise<void>;
  signOut: () => Promise<void>;
  updateProfile: (displayName: string) => Promise<void>;
  changePassword: (newPassword: string) => Promise<void>;
  deleteAccount: () => Promise<void>;
  isPremium: boolean;
}

const g = globalThis as { __rvAuthCtx?: React.Context<AuthContextValue | null> };
const AuthContext = (g.__rvAuthCtx ??= createContext<AuthContextValue | null>(null));

// Demo account used for presentations: skips the e-book welcome flow and hides "Recursos".
export const DEMO_EMAIL = "demo@patmosresearch.com";

export function isDemoUser(user: User | null | undefined): boolean {
  return user?.email?.toLowerCase() === DEMO_EMAIL;
}

function nameFromUser(user: User | null): string {
  if (!user) return "";
  const meta = user.user_metadata ?? {};
  const name =
    (meta['display_name'] as string | undefined) ??
    (meta['full_name'] as string | undefined) ??
    (meta['name'] as string | undefined);
  if (name && name.trim()) return name.trim();
  return user.email ? user.email.split("@")[0]! : "Cuenta";
}

const DASHBOARD_INTENT_KEY = "patmos:auth-intent";

/** Marks that the sign-in being started should end on /dashboard (landing page "Ingresar"). */
export function setDashboardIntent() {
  try {
    window.sessionStorage.setItem(DASHBOARD_INTENT_KEY, "dashboard");
  } catch {
    /* storage blocked: the new-account welcome redirect may win, harmless */
  }
}

/** Cancels a pending dashboard intent (the sign-in modal was dismissed). */
export function clearDashboardIntent() {
  try {
    window.sessionStorage.removeItem(DASHBOARD_INTENT_KEY);
  } catch {
    /* ignore */
  }
}

function consumeDashboardIntent(): boolean {
  try {
    const set = window.sessionStorage.getItem(DASHBOARD_INTENT_KEY) !== null;
    window.sessionStorage.removeItem(DASHBOARD_INTENT_KEY);
    return set;
  } catch {
    return false;
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [isPremium, setIsPremium] = useState(false);

  const navigate = useNavigate();

  useEffect(() => {
    let active = true;

    const { data: sub } = supabase.auth.onAuthStateChange((event, nextSession) => {
      if (!active) return;
      setSession(nextSession);
      setUser(nextSession?.user ?? null);
      setLoading(false);
      const u = nextSession?.user;
      // First sign-in on this device: brand-new accounts land in the Bible reader, unless the sign-in
      // was started from the landing page's "Ingresar" button (it sends them to the dashboard itself).
      if (event === "SIGNED_IN" && u && !hasSeenWelcome(u.id)) {
        markWelcomeSeen(u.id);
        if (consumeDashboardIntent()) return;
        const created = u.created_at ? Date.parse(u.created_at) : 0;
        const isNew = Date.now() - created < 7 * 24 * 60 * 60 * 1000;
        if (isNew && !isDemoUser(u)) {
          setTimeout(() => void navigate({ href: readerPath("es", 1, 1) }), 0);
        }
      }
    });

    supabase.auth.getSession().then(({ data }) => {
      if (!active) return;
      setSession(data.session);
      setUser(data.session?.user ?? null);
      setLoading(false);
    });

    return () => {
      active = false;
      sub.subscription.unsubscribe();
    };
  }, []);

  // Premium status: same rules as the server (src/lib/patmos/premium.ts).

  useEffect(() => {
    let active = true;
    if (!user) {
      setIsPremium(false);
      return;
    }
    if (isOwnerEmail(user.email)) {
      setIsPremium(true);
      return;
    }
    supabase
      .from("subscriptions")
      .select(SUBSCRIPTION_ACCESS_COLUMNS)
      .eq("user_id", user.id)
      .then(({ data }) => {
        if (active) setIsPremium(hasPremiumAccess((data ?? []) as SubscriptionAccess[]));
      });
    return () => {
      active = false;
    };
  }, [user]);

  const signInWithEmail = useCallback(async (email: string, password: string) => {
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) throw error;
  }, []);

  const signUpWithEmail = useCallback(
    async (email: string, password: string, displayName?: string) => {
      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: {
          data: displayName ? { display_name: displayName } : {},
          ...(typeof window !== "undefined"
            ? { emailRedirectTo: `${window.location.origin}/dashboard` }
            : {}),
        },
      });
      if (error) throw error;
      return { needsConfirmation: !data.session };
    },
    [],
  );

  const signInWithGoogle = useCallback(async () => {
    const { error } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options:
        typeof window !== "undefined"
          ? { redirectTo: `${window.location.origin}/dashboard` }
          : {},
    });
    if (error) {
      // manejo de error
    }
  }, []);

  const signOut = useCallback(async () => {
    const { error } = await supabase.auth.signOut();
    if (error) throw error;
  }, []);

  const updateProfile = useCallback(async (nextName: string) => {
    const { data, error } = await supabase.auth.updateUser({
      data: { display_name: nextName },
    });
    if (error) throw error;
    setUser(data.user);
  }, []);

  const changePassword = useCallback(async (newPassword: string) => {
    const { error } = await supabase.auth.updateUser({ password: newPassword });
    if (error) throw error;
  }, []);

  const deleteAccount = useCallback(async () => {
    const { error } = await supabase.rpc("delete_own_account");
    if (error) throw error;
    await supabase.auth.signOut();
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      session,
      loading,
      displayName: nameFromUser(user),
      signInWithEmail,
      signUpWithEmail,
      signInWithGoogle,
      signOut,
      updateProfile,
      changePassword,
      deleteAccount,
      isPremium,
    }),
    [
      user,
      session,
      loading,
      isPremium,
      signInWithEmail,
      signUpWithEmail,
      signInWithGoogle,
      signOut,
      updateProfile,
      changePassword,
      deleteAccount,
    ],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within an AuthProvider");
  return ctx;
}
