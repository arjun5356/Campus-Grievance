import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import type { Session } from "@supabase/supabase-js";
import {
  fetchProfile,
  signInWithPassword,
  signOut as signOutService,
} from "@/services/auth";
import { supabase } from "@/services/supabase";
import { AuthContext, type AuthContextValue } from "@/context/auth-context";
import { clearQueryCache } from "@/hooks/useQuery";
import type { Profile } from "@/types";

function requireClient() {
  if (!supabase) {
    throw new Error(
      "Supabase is not configured. Set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY.",
    );
  }
  return supabase;
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(Boolean(supabase));
  const lastUserIdRef = useRef<string | null>(null);

  const loadProfile = useCallback(async (userId: string) => {
    try {
      const next = await fetchProfile(userId);
      setProfile(next);
      return next;
    } catch {
      setProfile(null);
      return null;
    }
  }, []);

  useEffect(() => {
    if (!supabase) return;

    let active = true;

    supabase.auth
      .getSession()
      .then(async ({ data }) => {
        if (!active) return;
        lastUserIdRef.current = data.session?.user?.id ?? null;
        setSession(data.session);
        if (data.session?.user) {
          await loadProfile(data.session.user.id);
        }
        if (active) setLoading(false);
      })
      .catch(() => {
        if (active) setLoading(false);
      });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, nextSession) => {
      if (!active) return;
      if (event === "INITIAL_SESSION") return;

      const nextUserId = nextSession?.user?.id ?? null;
      if (lastUserIdRef.current !== nextUserId) {
        clearQueryCache();
        lastUserIdRef.current = nextUserId;
      }

      setSession(nextSession);

      if (!nextSession?.user) {
        setProfile(null);
        setLoading(false);
        return;
      }

      // Supabase warns against awaiting another client call inside this
      // callback, so the profile read is deferred to the next task.
      window.setTimeout(() => {
        if (!active) return;
        void loadProfile(nextSession.user.id).finally(() => {
          if (active) setLoading(false);
        });
      }, 0);
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, [loadProfile]);

  const signIn = useCallback(async (email: string, password: string) => {
    clearQueryCache();
    const result = await signInWithPassword(email, password);
    lastUserIdRef.current = result.profile.id;
    setProfile(result.profile);
    const { data } = await requireClient().auth.getSession();
    setSession(data.session);
    return result.profile;
  }, []);

  const refreshProfile = useCallback(async () => {
    if (!session?.user) {
      setProfile(null);
      return null;
    }
    return loadProfile(session.user.id);
  }, [session, loadProfile]);

  const signOut = useCallback(async () => {
    await signOutService();
    clearQueryCache();
    lastUserIdRef.current = null;
    setProfile(null);
    setSession(null);
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      session,
      user: session?.user ?? null,
      profile,
      loading,
      configured: Boolean(supabase),
      signIn,
      refreshProfile,
      signOut,
    }),
    [session, profile, loading, signIn, refreshProfile, signOut],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
